package cloud

// Tests NOVPN : PoC complet (coordinateur simulé + workers ALPHA/GAMMA simulés,
// NAT implicite — aucune connexion entrante), sécurité mTLS/anti-rejeu/révocation/
// rate-limit/capability, inférence Ollama réelle (serveur simulé en loopback),
// streaming, annulation, reconnexion.

import (
	"context"
	"crypto/ecdsa"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/json"
	"encoding/pem"
	"fmt"
	"math/big"
	"net"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

// --- PKI de test ---

func mkCA(t *testing.T, cn string) ([]byte, *x509.Certificate, *ecdsa.PrivateKey) {
	t.Helper()
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(1), Subject: pkix.Name{CommonName: cn}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(24 * time.Hour), IsCA: true, KeyUsage: x509.KeyUsageCertSign, BasicConstraintsValid: true}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, tmpl, &key.PublicKey, key)
	if err != nil { t.Fatal(err) }
	cert, _ := x509.ParseCertificate(der)
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), cert, key
}

func mkLeaf(t *testing.T, ca *x509.Certificate, caKey *ecdsa.PrivateKey, cn string, server bool) (certPEM, keyPEM []byte, cert *x509.Certificate) {
	t.Helper()
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	eku := []x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}
	ips := []net.IP{}
	if server { eku = []x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth}; ips = []net.IP{net.ParseIP("127.0.0.1")} }
	tmpl := &x509.Certificate{SerialNumber: big.NewInt(time.Now().UnixNano()), Subject: pkix.Name{CommonName: cn}, NotBefore: time.Now().Add(-time.Hour), NotAfter: time.Now().Add(24 * time.Hour), KeyUsage: x509.KeyUsageDigitalSignature, ExtKeyUsage: eku, IPAddresses: ips, BasicConstraintsValid: true}
	der, err := x509.CreateCertificate(rand.Reader, tmpl, ca, &key.PublicKey, caKey)
	if err != nil { t.Fatal(err) }
	cert, _ = x509.ParseCertificate(der)
	kb, _ := x509.MarshalECPrivateKey(key)
	return pem.EncodeToMemory(&pem.Block{Type: "CERTIFICATE", Bytes: der}), pem.EncodeToMemory(&pem.Block{Type: "EC PRIVATE KEY", Bytes: kb}), cert
}

type pki struct {
	dir                                  string
	caPath, srvCert, srvKey              string
	alphaCert, alphaKey, gammaCert, gammaKey, foreignCert, foreignKey string
	caPool                               *x509.CertPool
	caKey                                *ecdsa.PrivateKey
	alphaLeaf, gammaLeaf, foreignLeaf    *x509.Certificate
}

func genPKI(t *testing.T) pki {
	t.Helper()
	dir := t.TempDir()
	caPEM, ca, caKey := mkCA(t, "mc-test-ca")
	foreignCAPEM, foreignCA, foreignCAKey := mkCA(t, "foreign-ca"); _ = foreignCAPEM
	srvCert, srvKey, _ := mkLeaf(t, ca, caKey, "coordinator", true)
	alphaCert, alphaKey, alphaLeaf := mkLeaf(t, ca, caKey, "alpha", false)
	gammaCert, gammaKey, gammaLeaf := mkLeaf(t, ca, caKey, "gamma", false)
	foreignCert, foreignKey, foreignLeaf := mkLeaf(t, foreignCA, foreignCAKey, "intrus", false)
	w := func(name string, b []byte) string { p := filepath.Join(dir, name); if err := os.WriteFile(p, b, 0600); err != nil { t.Fatal(err) }; return p }
	pool := x509.NewCertPool(); pool.AppendCertsFromPEM(caPEM)
	return pki{dir: dir, caPath: w("ca.crt", caPEM), caKey: caKey, srvCert: w("srv.crt", srvCert), srvKey: w("srv.key", srvKey),
		alphaCert: w("alpha.crt", alphaCert), alphaKey: w("alpha.key", alphaKey),
		gammaCert: w("gamma.crt", gammaCert), gammaKey: w("gamma.key", gammaKey),
		foreignCert: w("foreign.crt", foreignCert), foreignKey: w("foreign.key", foreignKey),
		caPool: pool, alphaLeaf: alphaLeaf, gammaLeaf: gammaLeaf, foreignLeaf: foreignLeaf}
}

func (p pki) workerCfg(t *testing.T, nodeID, certFile, keyFile, coordURL, ollamaURL string, caps []string) WorkerConfig {
	t.Helper()
	return WorkerConfig{NodeID: nodeID, CoordinatorURL: coordURL, Cert: certFile, Key: keyFile, CA: p.caPath, OllamaURL: ollamaURL, Capabilities: caps, PollTimeoutMs: 200, HTTPTimeoutSec: 5}
}

// startCoordinator : serveur mTLS réel sur port fixe (pour test de reconnexion).
func startCoordinator(t *testing.T, c *Coordinator, p pki, lis net.Listener) *http.Server {
	t.Helper()
	cert, err := tls.LoadX509KeyPair(p.srvCert, p.srvKey)
	if err != nil { t.Fatal(err) }
	srv := NewCoordinatorServer(c, cert, p.caPool)
	go srv.ServeTLS(lis, "", "")
	return srv
}

func waitResult(t *testing.T, c *Coordinator, id string, timeout time.Duration) []ResultChunk {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		if chunks, done := c.Result(id); done { return chunks }
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("tâche %s non terminée après %s", id, timeout)
	return nil
}

// fakeOllama : Ollama simulé en loopback, streaming NDJSON.
func fakeOllama(t *testing.T, chunks []string, delay time.Duration) *httptest.Server {
	t.Helper()
	s := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/api/chat" { http.NotFound(w, r); return }
		w.Header().Set("Content-Type", "application/x-ndjson")
		for _, c := range chunks {
			if delay > 0 { time.Sleep(delay) }
			fmt.Fprintf(w, "{\"message\":{\"content\":%q},\"done\":false}\n", c)
			w.(http.Flusher).Flush()
		}
		fmt.Fprint(w, "{\"message\":{\"content\":\"\"},\"done\":true}\n")
	}))
	t.Cleanup(s.Close)
	return s
}

func setup(t *testing.T) (*Coordinator, pki, net.Listener, string) {
	t.Helper()
	p := genPKI(t)
	c := NewCoordinator(30, 100, 200)
	c.Register("alpha", p.alphaLeaf, []string{TaskPing, TaskOllamaChat})
	c.Register("gamma", p.gammaLeaf, []string{TaskPing}) // gamma n'a PAS la capability ollama
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil { t.Fatal(err) }
	startCoordinator(t, c, p, lis)
	return c, p, lis, "https://" + lis.Addr().String()
}

// 1. Authentification : cert valide OK, cert inconnu 401, nodeId faux 401, rejeu 409, rate-limit 429.
func TestCoordinatorAuth(t *testing.T) {
	p := genPKI(t)
	c := NewCoordinator(30, 5, 10) // limite basse pour tester le rate limit
	c.Register("alpha", p.alphaLeaf, []string{TaskPing})
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil { t.Fatal(err) }
	defer lis.Close()
	startCoordinator(t, c, p, lis)
	coordURL := "https://" + lis.Addr().String()
	mk := func(certFile, keyFile, nodeID, nonce string) (*http.Response, error) {
		cfg := p.workerCfg(t, nodeID, certFile, keyFile, coordURL, "", []string{TaskPing})
		w, err := NewWorker(cfg)
		if err != nil { t.Fatal(err) }
		return w.post(context.Background(), "/v1/hello", HelloRequest{NodeID: nodeID, Nonce: nonce, Timestamp: time.Now().UnixMilli(), Capabilities: []string{TaskPing}})
	}
	// valide
	r, err := mk(p.alphaCert, p.alphaKey, "alpha", newNonce())
	if err != nil { t.Fatal(err) }
	if r.StatusCode != 200 { t.Fatalf("alpha valide: attendu 200, reçu %d", r.StatusCode) }
	r.Body.Close()
	// certificat d'une CA inconnue : la négociation TLS elle-même échoue (pas de réponse HTTP)
	r, err = mk(p.foreignCert, p.foreignKey, "intrus", newNonce())
	if err == nil {
		r.Body.Close()
		if r.StatusCode != 401 { t.Fatalf("CA inconnue: attendu 401, reçu %d", r.StatusCode) }
	} // sinon: handshake TLS refusé, ce qui est encore plus fort qu'un 401
	// nodeId ne correspondant pas au certificat
	r, err = mk(p.alphaCert, p.alphaKey, "gamma", newNonce())
	if err != nil { t.Fatal(err) }
	if r.StatusCode != 401 { t.Fatalf("nodeId faux: attendu 401, reçu %d", r.StatusCode) }
	r.Body.Close()
	// rejeu : même nonce deux fois
	nonce := newNonce()
	r, err = mk(p.alphaCert, p.alphaKey, "alpha", nonce)
	if err != nil { t.Fatal(err) }
	r.Body.Close()
	if r.StatusCode != 200 { t.Fatalf("premier hello: %d", r.StatusCode) }
	r, err = mk(p.alphaCert, p.alphaKey, "alpha", nonce)
	if err != nil { t.Fatal(err) }
	if r.StatusCode != 409 { t.Fatalf("rejeu: attendu 409, reçu %d", r.StatusCode) }
	r.Body.Close()
	// rate limit : rafale de 60 requêtes avec nonces distincts
	limited := false
	for i := 0; i < 40; i++ {
		r, err = mk(p.alphaCert, p.alphaKey, "alpha", newNonce())
		if err != nil { continue }
		if r.StatusCode == 429 { limited = true }
		r.Body.Close()
	}
	if !limited { t.Fatal("rate limit: aucune 429 observée sur une rafale de 40 requêtes") }
}

// 2. Flux ping de bout en bout : coordinateur -> worker sortant -> résultat.
func TestPingFlow(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, nil, 0)
	w, err := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskPing, TaskOllamaChat}))
	if err != nil { t.Fatal(err) }
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	if err := c.Enqueue(Task{ID: "t-ping-1", Type: TaskPing, Payload: json.RawMessage(`{"text":"hi"}`), Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, "t-ping-1", 5*time.Second)
	if len(chunks) != 1 || chunks[0].Data != "pong:hi" || !chunks[0].Final { t.Fatalf("résultat ping inattendu: %+v", chunks) }
}

// 3. Inférence Ollama RÉELLE (simulée en loopback) streamée par chunks ordonnés.
func TestOllamaChatReal(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, []string{"Bonjour", " le", " monde"}, 10*time.Millisecond)
	w, err := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskPing, TaskOllamaChat}))
	if err != nil { t.Fatal(err) }
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	payload, _ := json.Marshal(OllamaChatPayload{Model: "qwen3:8b", Prompt: "salut"})
	if err := c.Enqueue(Task{ID: "t-llm-1", Type: TaskOllamaChat, Payload: payload, Deadline: time.Now().Add(15 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, "t-llm-1", 8*time.Second)
	var sb strings.Builder
	finalSeen := false
	for i, ch := range chunks {
		if ch.Seq != i { t.Fatalf("seq désordonnée: %d à l'index %d", ch.Seq, i) }
		sb.WriteString(ch.Data)
		if ch.Final { finalSeen = true }
	}
	if sb.String() != "Bonjour le monde" { t.Fatalf("contenu streamé: %q", sb.String()) }
	if !finalSeen { t.Fatal("chunk final manquant") }
}

// 4. Révocation : un nœud révoqué obtient 401 et cesse d'être servi.
func TestRevocation(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	c.Revoke("alpha")
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, "", []string{TaskPing}))
	resp, err := w.post(context.Background(), "/v1/hello", HelloRequest{NodeID: "alpha", Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), Capabilities: []string{TaskPing}})
	if err != nil { t.Fatal(err) }
	defer resp.Body.Close()
	if resp.StatusCode != 401 { t.Fatalf("révoqué: attendu 401, reçu %d", resp.StatusCode) }
}

// 5. Autorisation par capacité : gamma (ping seul) ne prend jamais une tâche ollama.chat.
func TestCapabilityEnforced(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, []string{"x"}, 0)
	wg, _ := NewWorker(p.workerCfg(t, "gamma", p.gammaCert, p.gammaKey, coordURL, ollama.URL, []string{TaskPing}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go wg.Run(ctx)
	payload, _ := json.Marshal(OllamaChatPayload{Model: "qwen3:8b", Prompt: "test"})
	if err := c.Enqueue(Task{ID: "t-cap-1", Type: TaskOllamaChat, Payload: payload, Deadline: time.Now().Add(5 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	time.Sleep(600 * time.Millisecond)
	c.mu.Lock(); n := len(c.queue); c.mu.Unlock()
	if n != 1 { t.Fatalf("gamma a dû laisser la tâche ollama.chat en file (capability), file=%d", n) }
	if _, done := c.Result("t-cap-1"); done { t.Fatal("la tâche ollama.chat ne doit pas être exécutée par gamma") }
	// type de tâche non autorisé du tout : refusé à l'enqueue
	if err := c.Enqueue(Task{ID: "t-shell", Type: "shell.exec", Payload: json.RawMessage(`{"cmd":"id"}`), Nonce: newNonce()}); err == nil {
		t.Fatal("un type 'shell.exec' ne doit jamais être accepté (pas de shell distant)")
	}
}

// 6. Annulation d'une tâche en cours.
func TestCancelTask(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, []string{"a", "b", "c", "d"}, 300*time.Millisecond) // lent
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskOllamaChat}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	payload, _ := json.Marshal(OllamaChatPayload{Model: "qwen3:8b", Prompt: "long"})
	id := "t-cancel-1"
	if err := c.Enqueue(Task{ID: id, Type: TaskOllamaChat, Payload: payload, Deadline: time.Now().Add(30 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	time.Sleep(400 * time.Millisecond) // laisse la tâche démarrer
	if !w.CancelTask(id) { t.Fatal("CancelTask doit trouver la tâche en cours") }
	chunks := waitResult(t, c, id, 5*time.Second)
	last := chunks[len(chunks)-1]
	if !last.Final || !strings.Contains(last.Error, "cancel") { t.Fatalf("annulation: attendu chunk final avec erreur context canceled, reçu %+v", last) }
}

// 7. Reconnexion : coordinateur indisponible puis revenu — le worker sortant se reconnecte.
func TestReconnect(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	addr := lis.Addr().String()
	ollama := fakeOllama(t, nil, 0)
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskPing}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	// tue le coordinateur
	lis.Close()
	time.Sleep(500 * time.Millisecond)
	// le rallume sur la même adresse (simule une indisponibilité temporaire)
	lis2, err := net.Listen("tcp", addr)
	if err != nil { t.Fatal(err) }
	defer lis2.Close()
	startCoordinator(t, c, p, lis2)
	// la tâche doit finir par être exécutée après reconnexion
	if err := c.Enqueue(Task{ID: "t-reco-1", Type: TaskPing, Payload: json.RawMessage(`{}`), Deadline: time.Now().Add(30 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, "t-reco-1", 15*time.Second)
	if chunks[0].Data != "pong" { t.Fatalf("résultat après reconnexion: %+v", chunks[0]) }
}

// 8. Anti-rejeu des chunks : même seq deux fois -> 409.
func TestChunkReplay(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	if err := c.Enqueue(Task{ID: "t-rp", Type: TaskPing, Payload: json.RawMessage(`{}`), Nonce: "n1"}); err != nil { t.Fatal(err) }
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, "", []string{TaskPing}))
	chunk := ResultChunk{TaskID: "t-rp", Seq: 0, Data: "x", Final: true}
	r1, err := w.post(context.Background(), "/v1/tasks/result", chunk)
	if err != nil { t.Fatal(err) }
	r1.Body.Close()
	if r1.StatusCode != 200 { t.Fatalf("premier chunk: %d", r1.StatusCode) }
	r2, err := w.post(context.Background(), "/v1/tasks/result", chunk)
	if err != nil { t.Fatal(err) }
	r2.Body.Close()
	if r2.StatusCode != 409 { t.Fatalf("chunk rejoué: attendu 409, reçu %d", r2.StatusCode) }
}

// 9. Validation de configuration : https obligatoire, Ollama loopback obligatoire, capability whitelist.
func TestWorkerConfigValidation(t *testing.T) {
	p := genPKI(t)
	base := WorkerConfig{NodeID: "alpha", CoordinatorURL: "https://127.0.0.1:9443", Cert: p.alphaCert, Key: p.alphaKey, CA: p.caPath, Capabilities: []string{TaskPing}}
	if _, err := NewWorker(base); err != nil { t.Fatalf("config valide rejetée: %v", err) }
	bad := base; bad.CoordinatorURL = "http://127.0.0.1:9443"
	if _, err := NewWorker(bad); err == nil { t.Fatal("http doit être refusé") }
	bad = base; bad.OllamaURL = "http://203.0.113.10:11434"
	if _, err := NewWorker(bad); err == nil { t.Fatal("Ollama non-loopback doit être refusé (jamais exposé)") }
	bad = base; bad.Capabilities = []string{"shell.exec"}
	if _, err := NewWorker(bad); err == nil { t.Fatal("capability shell.exec doit être refusée") }
	bad = base; bad.NodeID = "Bad ID"
	if _, err := NewWorker(bad); err == nil { t.Fatal("nodeId invalide doit être refusé") }
}

// 10. Mesure de performance : débit de tâches ping de bout en bout (enqueue -> résultat final).
func TestPerfPingThroughput(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, nil, 0)
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskPing}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	const n = 50
	start := time.Now()
	for i := 0; i < n; i++ {
		if err := c.Enqueue(Task{ID: fmt.Sprintf("perf-%d", i), Type: TaskPing, Payload: json.RawMessage(`{}`), Deadline: time.Now().Add(30 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	}
	for i := 0; i < n; i++ { waitResult(t, c, fmt.Sprintf("perf-%d", i), 20*time.Second) }
	elapsed := time.Since(start)
	t.Logf("PERF: %d tâches ping de bout en bout en %s => %.1f tâches/s, latence moyenne %.1f ms", n, elapsed, float64(n)/elapsed.Seconds(), float64(elapsed.Milliseconds())/float64(n))
}

// === LOT 2 NET-04 — sécurité NOVPN ===

// Rotation de certificat : même nodeId, nouveau certificat -> l'ancien est révoqué (401), le nouveau OK.
// L'identité est liée au certificat, jamais à l'IP (indépendance DHCP/Tailscale).
func TestCertRotation(t *testing.T) {
	p := genPKI(t)
	c := NewCoordinator(30, 100, 200)
	c.Register("alpha", p.alphaLeaf, []string{TaskPing})
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil { t.Fatal(err) }
	defer lis.Close()
	startCoordinator(t, c, p, lis)
	coordURL := "https://" + lis.Addr().String()
	// ancien certificat accepté
	wOld, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, "", []string{TaskPing}))
	r, err := wOld.post(context.Background(), "/v1/hello", HelloRequest{NodeID: "alpha", Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), Capabilities: []string{TaskPing}})
	if err != nil { t.Fatal(err) }
	r.Body.Close()
	if r.StatusCode != 200 { t.Fatalf("avant rotation: %d", r.StatusCode) }
	// rotation : nouveau certificat pour le même nodeId, signé par la même CA
	newCertPEM, newKeyPEM, newLeaf := mkLeaf(t, mustParseCA(t, p), p.caKey, "alpha-v2", false)
	newCert := filepath.Join(p.dir, "alpha-v2.crt"); newKey := filepath.Join(p.dir, "alpha-v2.key")
	os.WriteFile(newCert, newCertPEM, 0600); os.WriteFile(newKey, newKeyPEM, 0600)
	c.Register("alpha", newLeaf, []string{TaskPing}) // réenregistrement = rotation (révoque l'ancien cert)
	// ancien cert -> 401
	r, err = wOld.post(context.Background(), "/v1/hello", HelloRequest{NodeID: "alpha", Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), Capabilities: []string{TaskPing}})
	if err != nil { t.Fatal(err) }
	r.Body.Close()
	if r.StatusCode != 401 { t.Fatalf("après rotation, ancien cert: attendu 401, reçu %d", r.StatusCode) }
	// nouveau cert -> 200
	wNew, _ := NewWorker(p.workerCfg(t, "alpha", newCert, newKey, coordURL, "", []string{TaskPing}))
	r, err = wNew.post(context.Background(), "/v1/hello", HelloRequest{NodeID: "alpha", Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), Capabilities: []string{TaskPing}})
	if err != nil { t.Fatal(err) }
	r.Body.Close()
	if r.StatusCode != 200 { t.Fatalf("après rotation, nouveau cert: attendu 200, reçu %d", r.StatusCode) }
}

// Retry sans double exécution : un chunk renvoyé (retry après 429) est dédupliqué (409),
// la tâche n'est exécutée qu'une fois et le résultat ne contient qu'un exemplaire.
func TestRetryNoDoubleExecution(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, []string{"un", "deux"}, 0)
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskOllamaChat}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	payload, _ := json.Marshal(OllamaChatPayload{Model: "qwen3:8b", Prompt: "test"})
	id := "t-dedup-1"
	if err := c.Enqueue(Task{ID: id, Type: TaskOllamaChat, Payload: payload, Deadline: time.Now().Add(15 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, id, 8*time.Second)
	data := ""
	for _, ch := range chunks { if !ch.Final { data += ch.Data } }
	if data != "undeux" { t.Fatalf("contenu: %q", data) }
	// doublon de tâche (même id) refusé à l'enqueue
	if err := c.Enqueue(Task{ID: id, Type: TaskPing, Payload: json.RawMessage(`{}`), Nonce: newNonce()}); err == nil {
		t.Fatal("une tâche dupliquée ne doit jamais être ré-exécutée")
	}
	// seq dupliqué refusé, résultat inchangé
	dup := ResultChunk{TaskID: id, Seq: 0, Data: "pirate", Final: false}
	r, err := w.post(context.Background(), "/v1/tasks/result", dup)
	if err != nil { t.Fatal(err) }
	r.Body.Close()
	if r.StatusCode == 200 { t.Fatal("un seq rejoué ne doit pas être accepté") }
	chunks2, _ := c.Result(id)
	for _, ch := range chunks2 { if ch.Data == "pirate" { t.Fatal("chunk pirate ingéré") } }
}

// Persistance/reprise : une tâche non terminée reste en file après déconnexion du worker
// et est reprise par le prochain cycle (pas de perte, pas de double exécution).
func TestTaskSurvivesReconnect(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	ollama := fakeOllama(t, []string{"ok"}, 0)
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskPing, TaskOllamaChat}))
	ctx, cancel := context.WithCancel(context.Background())
	go w.Run(ctx)
	if err := c.Enqueue(Task{ID: "t-persist", Type: TaskPing, Payload: json.RawMessage(`{}`), Deadline: time.Now().Add(20 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	cancel() // déconnexion immédiate du worker
	time.Sleep(300 * time.Millisecond)
	ctx2, cancel2 := context.WithCancel(context.Background()); defer cancel2()
	go w.Run(ctx2) // reconnexion
	chunks := waitResult(t, c, "t-persist", 8*time.Second)
	if chunks[len(chunks)-1].Data != "pong" { t.Fatalf("reprise: %+v", chunks) }
}

// Inférence Ollama RÉELLE (pas un simulateur) — exécutée seulement si MOTHER_CLOUD_REAL_OLLAMA=1.
// Le test démarre un coordinateur local, un worker réel, et stream une vraie réponse de qwen3:8b.
func TestLiveRealOllamaInference(t *testing.T) {
	if os.Getenv("MOTHER_CLOUD_REAL_OLLAMA") != "1" {
		t.Skip("simulateur uniquement en CI ; lancer avec MOTHER_CLOUD_REAL_OLLAMA=1 et Ollama actif pour l'inférence réelle")
	}
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, "http://127.0.0.1:11434", []string{TaskOllamaChat}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	payload, _ := json.Marshal(OllamaChatPayload{Model: "qwen3:8b", Prompt: "Réponds exactement: OK", System: "Tu es un test. Un seul mot."})
	if err := c.Enqueue(Task{ID: "t-real-1", Type: TaskOllamaChat, Payload: payload, Deadline: time.Now().Add(60 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, "t-real-1", 60*time.Second)
	var sb strings.Builder
	for _, ch := range chunks { sb.WriteString(ch.Data) }
	t.Logf("INférence réelle qwen3:8b -> %q", sb.String())
	if !strings.Contains(sb.String(), "OK") { t.Fatalf("réponse inattendue: %q", sb.String()) }
}

func mustParseCA(t *testing.T, p pki) *x509.Certificate {
	t.Helper()
	b, err := os.ReadFile(p.caPath); if err != nil { t.Fatal(err) }
	blk, _ := pem.Decode(b); if blk == nil { t.Fatal("ca pem") }
	cert, err := x509.ParseCertificate(blk.Bytes); if err != nil { t.Fatal(err) }
	return cert
}

// LOT 5 NET-05 : routes admin (enqueue/consultation) protégées par jeton dédié,
// jamais par un certificat nœud ni un en-tête client non vérifié.
func TestAdminRoutes(t *testing.T) {
	p := genPKI(t)
	c := NewCoordinator(30, 100, 200, "admin-secret")
	c.Register("alpha", p.alphaLeaf, []string{TaskPing})
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil { t.Fatal(err) }
	defer lis.Close()
	startCoordinator(t, c, p, lis)
	base := "https://" + lis.Addr().String()
	// mTLS toujours exigé (même sur /v1/admin/*) + jeton admin en plus.
	clientCert, err := tls.LoadX509KeyPair(p.alphaCert, p.alphaKey)
	if err != nil { t.Fatal(err) }
	adminClient := &http.Client{Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true, Certificates: []tls.Certificate{clientCert}}}}
	body := `{"id":"adm-1","type":"ping","payload":{},"deadline":` + strconv.FormatInt(time.Now().Add(10*time.Second).UnixMilli(), 10) + `,"nonce":"n-adm-1"}`
	for _, tok := range []string{"", "mauvais"} {
		req, _ := http.NewRequest("POST", base+"/v1/admin/enqueue", strings.NewReader(body))
		if tok != "" { req.Header.Set("Authorization", "Bearer "+tok) }
		resp, err := adminClient.Do(req)
		if err != nil { t.Fatal(err) }
		resp.Body.Close()
		if resp.StatusCode != 401 { t.Fatalf("token %q: attendu 401, reçu %d", tok, resp.StatusCode) }
	}
	req, _ := http.NewRequest("POST", base+"/v1/admin/enqueue", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer admin-secret")
	resp, err := adminClient.Do(req)
	if err != nil { t.Fatal(err) }
	resp.Body.Close()
	if resp.StatusCode != 200 { t.Fatalf("bon token: attendu 200, reçu %d", resp.StatusCode) }
	// consultation du résultat
	req, _ = http.NewRequest("GET", base+"/v1/admin/task?id=adm-1", nil)
	req.Header.Set("Authorization", "Bearer admin-secret")
	resp, err = adminClient.Do(req)
	if err != nil { t.Fatal(err) }
	defer resp.Body.Close()
	if resp.StatusCode != 200 { t.Fatalf("task: %d", resp.StatusCode) }
}

// LOT 5 NET-06 : contrat générique ai.chat — même protocole réseau, moteur remplaçable.
func TestAIChatGenericContract(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	c.Register("alpha", p.alphaLeaf, []string{TaskPing, TaskOllamaChat, TaskAIChat}) // capability ai.chat ajoutée
	ollama := fakeOllama(t, []string{"OK"}, 0)
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, ollama.URL, []string{TaskAIChat}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	// engine=ollama -> exécuté localement
	payload, _ := json.Marshal(AIChatPayload{Engine: "ollama", Model: "qwen3:8b", Prompt: "dis OK"})
	id := "t-aichat-1"
	if err := c.Enqueue(Task{ID: id, Type: TaskAIChat, Payload: payload, Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, id, 8*time.Second)
	data := ""
	for _, ch := range chunks { if !ch.Final { data += ch.Data } }
	if data != "OK" { t.Fatalf("ai.chat ollama: %q", data) }
	// engine inconnu -> refusé explicitement, jamais de substitution externe
	payload2, _ := json.Marshal(AIChatPayload{Engine: "openai", Model: "gpt-x", Prompt: "x"})
	id2 := "t-aichat-2"
	if err := c.Enqueue(Task{ID: id2, Type: TaskAIChat, Payload: payload2, Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks2 := waitResult(t, c, id2, 8*time.Second)
	last := chunks2[len(chunks2)-1]
	if !last.Final || !strings.Contains(last.Error, "non supporté") { t.Fatalf("engine externe doit être refusé: %+v", last) }
}

// NET-08 : routage par cible — une tâche target=gamma n'est prise que par gamma.
func TestTaskTargetRouting(t *testing.T) {
	p := genPKI(t)
	c := NewCoordinator(30, 100, 200)
	c.Register("alpha", p.alphaLeaf, []string{TaskPing, TaskAIChat, TaskFileTransfer})
	c.Register("gamma", p.gammaLeaf, []string{TaskPing, TaskAIChat, TaskFileTransfer})
	lis, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil { t.Fatal(err) }
	defer lis.Close()
	startCoordinator(t, c, p, lis)
	coordURL := "https://" + lis.Addr().String()
	// seul le worker gamma tourne
	wg, _ := NewWorker(p.workerCfg(t, "gamma", p.gammaCert, p.gammaKey, coordURL, "", []string{TaskPing, TaskAIChat, TaskFileTransfer}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go wg.Run(ctx)
	// tâche ciblant alpha -> gamma ne doit PAS la prendre
	if err := c.Enqueue(Task{ID: "t-target-alpha", Type: TaskPing, Target: "alpha", Payload: json.RawMessage(`{}`), Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	time.Sleep(500 * time.Millisecond)
	c.mu.Lock(); n := len(c.queue); c.mu.Unlock()
	if n != 1 { t.Fatalf("tâche ciblant alpha doit rester en file pour gamma, file=%d", n) }
	// tâche ciblant gamma -> exécutée
	if err := c.Enqueue(Task{ID: "t-target-gamma", Type: TaskPing, Target: "gamma", Payload: json.RawMessage(`{}`), Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, "t-target-gamma", 8*time.Second)
	if chunks[len(chunks)-1].Data != "pong" { t.Fatalf("routage gamma: %+v", chunks) }
}

// NET-08 : transfert de fichier sécurisé — sha256 vérifié, quarantaine 0600, nom sans chemin.
func TestFileTransferSecure(t *testing.T) {
	c, p, lis, coordURL := setup(t)
	defer lis.Close()
	c.Register("alpha", p.alphaLeaf, []string{TaskPing, TaskFileTransfer})
	w, _ := NewWorker(p.workerCfg(t, "alpha", p.alphaCert, p.alphaKey, coordURL, "", []string{TaskFileTransfer}))
	ctx, cancel := context.WithCancel(context.Background()); defer cancel()
	go w.Run(ctx)
	content := []byte("contenu secret de test\n")
	sum := sha256.Sum256(content)
	payload, _ := json.Marshal(map[string]any{
		"name": "rapport.txt", "sha256": hex.EncodeToString(sum[:]), "size": len(content),
		"encoding": "base64", "content": base64.StdEncoding.EncodeToString(content),
	})
	id := "t-file-1"
	if err := c.Enqueue(Task{ID: id, Type: TaskFileTransfer, Payload: payload, Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks := waitResult(t, c, id, 8*time.Second)
	dst := chunks[len(chunks)-1].Data
	got, err := os.ReadFile(dst)
	if err != nil { t.Fatal(err) }
	if string(got) != string(content) { t.Fatalf("contenu reçu: %q", got) }
	fi, _ := os.Stat(dst)
	if fi.Mode().Perm() != 0600 { t.Fatalf("permissions: %v", fi.Mode().Perm()) }
	// nom avec chemin -> refusé
	bad, _ := json.Marshal(map[string]any{"name": "../evil.txt", "sha256": "aa", "size": 1, "encoding": "base64", "content": "aGk="})
	if err := c.Enqueue(Task{ID: "t-file-bad", Type: TaskFileTransfer, Payload: bad, Deadline: time.Now().Add(10 * time.Second).UnixMilli(), Nonce: newNonce()}); err != nil { t.Fatal(err) }
	chunks2 := waitResult(t, c, "t-file-bad", 8*time.Second)
	if !strings.Contains(chunks2[len(chunks2)-1].Error, "invalide") { t.Fatalf("chemin refusé attendu: %+v", chunks2[len(chunks2)-1]) }
}

func TestAdminListAndCancel(t *testing.T) {
	c := NewCoordinator(30, 100, 100, "tok")
	// deux tâches : une annulée avant dequeue, une conservée
	if err := c.Enqueue(Task{ID: "t-a", Type: TaskPing, Nonce: "n-a", Payload: json.RawMessage(`{}`)}); err != nil { t.Fatal(err) }
	if err := c.Enqueue(Task{ID: "t-b", Type: TaskPing, Nonce: "n-b", Payload: json.RawMessage(`{}`)}); err != nil { t.Fatal(err) }
	if !c.CancelTask("t-a") { t.Fatal("CancelTask doit réussir sur une tâche en file") }
	if c.CancelTask("t-a") { t.Fatal("double annulation refusée") }
	if c.CancelTask("inconnue") { t.Fatal("tâche inconnue") }
	st := c.ListTasks()
	if len(st) != 2 { t.Fatalf("ListTasks: 2 attendues, %d reçues", len(st)) }
	var a, b *TaskStatus
	for i := range st { if st[i].Task.ID == "t-a" { a = &st[i] } else { b = &st[i] } }
	if a == nil || b == nil || !a.Cancelled || !a.Queued || b.Cancelled { t.Fatalf("états invalides: %+v / %+v", a, b) }
	// dequeue : la tâche annulée ne doit jamais être servie
	p := genPKI(t)
	c.Register("n1", p.alphaLeaf, []string{TaskPing})
	rec := c.nodes["n1"]
	got := c.dequeue(rec)
	if got == nil || got.ID != "t-b" { t.Fatalf("dequeue doit servir t-b, reçu %+v", got) }
	if got2 := c.dequeue(rec); got2 != nil { t.Fatalf("aucune tâche restante attendue (t-a annulée), reçu %+v", got2) }
}
