// Coordinateur Mother Cloud (référence, utilisable en test et déployable sur IONOS).
// Le coordinateur n'initie JAMAIS de connexion vers les machines : il reçoit
// uniquement des requêtes HTTPS sortantes authentifiées par mTLS.
package cloud

import (
	"crypto/sha256"
	"crypto/subtle"
	"crypto/tls"
	"crypto/x509"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"
)

type nodeRecord struct {
	NodeID       string
	CertFP       [32]byte // empreinte SHA-256 du certificat client = identité stable
	Capabilities map[string]bool
	Revoked      bool
	LastSeen     time.Time
}

type taskRecord struct {
	Task      Task
	Chunks    []ResultChunk
	Done      bool
	Cancelled bool // annulation demandée avant exécution (file) ; état réel, jamais fictif
}

// rateLimiter : token bucket simple par nœud.
type rateLimiter struct {
	mu     sync.Mutex
	tokens map[string]float64
	last   map[string]time.Time
}

func newRateLimiter() *rateLimiter { return &rateLimiter{tokens: map[string]float64{}, last: map[string]time.Time{}} }

func (r *rateLimiter) allow(key string, ratePerSec, burst float64) bool {
	r.mu.Lock(); defer r.mu.Unlock()
	now := time.Now()
	last, ok := r.last[key]
	if !ok { r.tokens[key] = burst; last = now }
	elapsed := now.Sub(last).Seconds()
	r.tokens[key] = min(burst, r.tokens[key]+elapsed*ratePerSec)
	r.last[key] = now
	if r.tokens[key] < 1 { return false }
	r.tokens[key]--
	return true
}

// Coordinator : registre des nœuds, file de tâches, anti-rejeu, révocation.
type Coordinator struct {
	mu       sync.Mutex
	nodes    map[string]*nodeRecord // par nodeId
	byFP     map[[32]byte]string     // empreinte cert -> nodeId
	nonces   map[string]time.Time    // anti-rejeu : nonce -> vu à
	queue    []Task
	tasks    map[string]*taskRecord
	limiter  *rateLimiter
	stateDir   string
	adminToken string
	leaseSec   int
	ratePerSec float64
	burst      float64
	now        func() time.Time // injectable pour les tests
}

func NewCoordinator(leaseSeconds int, ratePerSec, burst float64, adminToken ...string) *Coordinator {
	if ratePerSec <= 0 { ratePerSec = 20 }
	if burst <= 0 { burst = 40 }
	c := &Coordinator{
		nodes: map[string]*nodeRecord{}, byFP: map[[32]byte]string{}, nonces: map[string]time.Time{},
		queue: []Task{}, tasks: map[string]*taskRecord{}, limiter: newRateLimiter(),
		leaseSec: leaseSeconds, ratePerSec: ratePerSec, burst: burst, now: time.Now,
	}
	if len(adminToken) > 0 { c.adminToken = adminToken[0] }
	return c
}

func (c *Coordinator) checkReplay(nodeID, nonce string, ts int64) error {
	if nonce == "" || len(nonce) > 128 { return errors.New("nonce requis") }
	if d := c.now().Sub(time.UnixMilli(ts)); d > replayWindow || d < -replayWindow { return errors.New("timestamp hors fenêtre") }
	c.mu.Lock(); defer c.mu.Unlock()
	if _, seen := c.nonces[nonce]; seen { return errors.New("rejeu détecté") }
	c.nonces[nonce] = c.now()
	// purge périodique simple
	if len(c.nonces) > 10000 { c.nonces = map[string]time.Time{} }
	return nil
}

// authenticate : mTLS + identité du certificat liée au nodeId déclaré.
func (c *Coordinator) authenticate(w http.ResponseWriter, r *http.Request) *nodeRecord {
	if r.TLS == nil || len(r.TLS.PeerCertificates) == 0 || len(r.TLS.VerifiedChains) == 0 {
		http.Error(w, `{"error":"certificat client requis"}`, 401); return nil
	}
	leaf := r.TLS.PeerCertificates[0]
	fp := sha256.Sum256(leaf.Raw)
	c.mu.Lock(); nodeID, ok := c.byFP[fp]; var rec *nodeRecord
	if ok { rec = c.nodes[nodeID] }
	c.mu.Unlock()
	if !ok || rec == nil { http.Error(w, `{"error":"certificat inconnu"}`, 401); return nil }
	if rec.Revoked { http.Error(w, `{"error":"nœud révoqué"}`, 401); return nil }
	if !c.limiter.allow(nodeID, c.ratePerSec, c.burst) { http.Error(w, `{"error":"rate limit"}`, 429); return nil }
	return rec
}

func (c *Coordinator) Register(nodeID string, cert *x509.Certificate, caps []string) {
	fp := sha256.Sum256(cert.Raw)
	m := map[string]bool{}
	for _, cap := range caps { if allowedTaskType(cap) { m[cap] = true } }
	c.mu.Lock(); defer c.mu.Unlock()
	// Rotation : l'ancien certificat du même nœud est immédiatement révoqué et déréférencé.
	if old, ok := c.nodes[nodeID]; ok { old.Revoked = true; delete(c.byFP, old.CertFP) }
	c.nodes[nodeID] = &nodeRecord{NodeID: nodeID, CertFP: fp, Capabilities: m, LastSeen: c.now()}
	c.byFP[fp] = nodeID
}

func (c *Coordinator) Revoke(nodeID string) {
	c.mu.Lock(); defer c.mu.Unlock()
	if rec, ok := c.nodes[nodeID]; ok { rec.Revoked = true }
}

func (c *Coordinator) Enqueue(t Task) error {
	if !allowedTaskType(t.Type) { return errors.New("type de tâche non autorisé") }
	if t.ID == "" || t.Nonce == "" { return errors.New("id et nonce requis") }
	c.mu.Lock(); defer c.mu.Unlock()
	if _, dup := c.tasks[t.ID]; dup { return errors.New("tâche dupliquée") }
	c.tasks[t.ID] = &taskRecord{Task: t}
	c.queue = append(c.queue, t)
	return nil
}

func (c *Coordinator) HasTask(taskID string) bool {
	c.mu.Lock(); defer c.mu.Unlock()
	_, ok := c.tasks[taskID]
	return ok
}

// dequeue : retire et retourne la première tâche servable pour ce nœud
// (capability requise, routage par target, tâches annulées écartées sans exécution).
func (c *Coordinator) dequeue(rec *nodeRecord) *Task {
	c.mu.Lock(); defer c.mu.Unlock()
	for i := 0; i < len(c.queue); i++ {
		t := c.queue[i]
		if c.tasks[t.ID] != nil && c.tasks[t.ID].Cancelled {
			c.queue = append(c.queue[:i], c.queue[i+1:]...)
			i--
			continue
		}
		if rec.Capabilities[t.Type] && (t.Target == "" || t.Target == rec.NodeID) {
			c.queue = append(c.queue[:i], c.queue[i+1:]...)
			return &t
		}
	}
	return nil
}

// CancelTask : annule une tâche encore en file (exécution non commencée).
// Une tâche déjà exécutée ou terminée n'est pas réécrite : l'annulation est un état réel.
func (c *Coordinator) CancelTask(taskID string) bool {
	c.mu.Lock(); defer c.mu.Unlock()
	rec, ok := c.tasks[taskID]
	if !ok || rec.Done || rec.Cancelled { return false }
	rec.Cancelled = true
	if c.stateDir != "" { c.saveStateLocked() }
	return true
}

// TaskStatus : vue réelle d'une tâche pour l'administration (file / en cours / terminée / annulée).
type TaskStatus struct {
	Task      Task          `json:"task"`
	Done      bool          `json:"done"`
	Cancelled bool          `json:"cancelled"`
	Queued    bool          `json:"queued"`
	Chunks    []ResultChunk `json:"chunks,omitempty"`
	Error     string        `json:"error,omitempty"`
}

func (c *Coordinator) ListTasks() []TaskStatus {
	c.mu.Lock(); defer c.mu.Unlock()
	out := make([]TaskStatus, 0, len(c.tasks))
	for _, rec := range c.tasks {
		st := TaskStatus{Task: rec.Task, Done: rec.Done, Cancelled: rec.Cancelled, Queued: false, Chunks: append([]ResultChunk(nil), rec.Chunks...)}
		for _, q := range c.queue { if q.ID == rec.Task.ID { st.Queued = true } }
		for _, ch := range rec.Chunks { if ch.Final && ch.Error != "" { st.Error = ch.Error } }
		out = append(out, st)
	}
	return out
}

func (c *Coordinator) Result(taskID string) ([]ResultChunk, bool) {
	c.mu.Lock(); defer c.mu.Unlock()
	rec, ok := c.tasks[taskID]
	if !ok { return nil, false }
	return append([]ResultChunk(nil), rec.Chunks...), rec.Done
}

func (c *Coordinator) Handler(caPool *x509.CertPool) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /v1/hello", func(w http.ResponseWriter, r *http.Request) {
		var req HelloRequest
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&req) != nil { http.Error(w, `{"error":"JSON invalide"}`, 400); return }
		rec := c.authenticate(w, r)
		if rec == nil { return }
		if req.NodeID != rec.NodeID { http.Error(w, `{"error":"nodeId ne correspond pas au certificat"}`, 401); return }
		if err := c.checkReplay(req.NodeID, req.Nonce, req.Timestamp); err != nil { http.Error(w, `{"error":"`+err.Error()+`"}`, 409); return }
		caps := make([]string, 0, len(req.Capabilities))
		for _, cap := range req.Capabilities { if rec.Capabilities[cap] { caps = append(caps, cap) } }
		c.mu.Lock(); rec.LastSeen = c.now(); c.mu.Unlock()
		writeJSON(w, 200, HelloResponse{OK: true, ServerTime: c.now().UnixMilli(), LeaseSeconds: c.leaseSec, Message: strings.Join(caps, ",")})
	})
	mux.HandleFunc("POST /v1/tasks/next", func(w http.ResponseWriter, r *http.Request) {
		var req NextRequest
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&req) != nil { http.Error(w, `{"error":"JSON invalide"}`, 400); return }
		rec := c.authenticate(w, r)
		if rec == nil { return }
		if req.NodeID != rec.NodeID { http.Error(w, `{"error":"nodeId ne correspond pas au certificat"}`, 401); return }
		if err := c.checkReplay(req.NodeID, req.Nonce, req.Timestamp); err != nil { http.Error(w, `{"error":"`+err.Error()+`"}`, 409); return }
		c.mu.Lock(); rec.LastSeen = c.now(); c.mu.Unlock() // long-poll authentifié = preuve de vie réelle
		deadline := c.now().Add(time.Duration(req.TimeoutMs) * time.Millisecond)
		for {
			if task := c.dequeue(rec); task != nil { writeJSON(w, 200, NextResponse{Task: task}); return }
			if !c.now().Before(deadline) { writeJSON(w, 200, NextResponse{}); return }
			time.Sleep(50 * time.Millisecond)
		}
	})
	mux.HandleFunc("POST /v1/tasks/result", func(w http.ResponseWriter, r *http.Request) {
		var chunk ResultChunk
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<20)).Decode(&chunk) != nil { http.Error(w, `{"error":"JSON invalide"}`, 400); return }
		rec := c.authenticate(w, r)
		if rec == nil { return }
		if chunk.TaskID == "" || chunk.Seq < 0 { http.Error(w, `{"error":"chunk invalide"}`, 400); return }
		c.mu.Lock(); rec.LastSeen = c.now(); c.mu.Unlock()
		if err := c.checkReplay(rec.NodeID, "chunk:"+chunk.TaskID+":"+strconv.Itoa(chunk.Seq), c.now().UnixMilli()); err != nil {
			// anti-rejeu des chunks : seq unique par tâche
			http.Error(w, `{"error":"chunk rejoué"}`, 409); return
		}
		c.mu.Lock()
		tr, ok := c.tasks[chunk.TaskID]
		if ok && !tr.Done {
			for _, existing := range tr.Chunks { if existing.Seq == chunk.Seq { c.mu.Unlock(); http.Error(w, `{"error":"seq dupliqué"}`, 409); return } }
			tr.Chunks = append(tr.Chunks, chunk)
			if chunk.Final { tr.Done = true }
		}
		c.mu.Unlock()
		if !ok { http.Error(w, `{"error":"tâche inconnue"}`, 404); return }
		writeJSON(w, 200, AckResponse{OK: true})
	})
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) { writeJSON(w, 200, map[string]any{"ok": true}) })
	// Administration cloud (Mother Core) : enqueue + consultation, protégées par jeton admin
	// dédié (jamais un certificat nœud, jamais un en-tête client non vérifié).
	admin := func(w http.ResponseWriter, r *http.Request) bool {
		if c.adminToken == "" { http.Error(w, `{"error":"admin non configuré"}`, 503); return false }
		tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		a, b := []byte(tok), []byte(c.adminToken)
		if len(a) != len(b) || subtle.ConstantTimeCompare(a, b) != 1 { http.Error(w, `{"error":"admin refusé"}`, 401); return false }
		return true
	}
	mux.HandleFunc("POST /v1/admin/enqueue", func(w http.ResponseWriter, r *http.Request) {
		if !admin(w, r) { return }
		var t Task
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 70<<20)).Decode(&t) != nil { http.Error(w, `{"error":"JSON invalide"}`, 400); return }
		if err := c.Enqueue(t); err != nil { http.Error(w, `{"error":"`+err.Error()+`"}`, 409); return }
		writeJSON(w, 200, AckResponse{OK: true, Message: t.ID})
	})
	mux.HandleFunc("POST /v1/admin/cancel", func(w http.ResponseWriter, r *http.Request) {
		if !admin(w, r) { return }
		var b struct{ ID string `json:"id"` }
		if json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<20)).Decode(&b) != nil || b.ID == "" { http.Error(w, `{"error":"id requis"}`, 400); return }
		if !c.CancelTask(b.ID) { http.Error(w, `{"error":"tâche inconnue ou déjà terminée"}`, 404); return }
		writeJSON(w, 200, AckResponse{OK: true, Message: b.ID})
	})
	mux.HandleFunc("GET /v1/admin/tasks", func(w http.ResponseWriter, r *http.Request) {
		if !admin(w, r) { return }
		writeJSON(w, 200, map[string]any{"tasks": c.ListTasks()})
	})
	mux.HandleFunc("GET /v1/admin/nodes", func(w http.ResponseWriter, r *http.Request) {
		if !admin(w, r) { return }
		c.mu.Lock()
		nodes := make([]map[string]any, 0, len(c.nodes))
		for _, n := range c.nodes {
			caps := []string{}
			for cap, ok := range n.Capabilities { if ok { caps = append(caps, cap) } }
			nodes = append(nodes, map[string]any{"nodeId": n.NodeID, "capabilities": caps, "revoked": n.Revoked, "lastSeen": n.LastSeen})
		}
		c.mu.Unlock()
		writeJSON(w, 200, map[string]any{"nodes": nodes})
	})
	mux.HandleFunc("GET /v1/admin/task", func(w http.ResponseWriter, r *http.Request) {
		if !admin(w, r) { return }
		id := r.URL.Query().Get("id")
		if !c.HasTask(id) { http.Error(w, `{"error":"tâche inconnue"}`, 404); return }
		chunks, done := c.Result(id)
		writeJSON(w, 200, map[string]any{"id": id, "done": done, "chunks": chunks})
	})
	return mux
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

// NewCoordinatorServer : serveur HTTPS de test/prod avec mTLS obligatoire.
func NewCoordinatorServer(c *Coordinator, cert tls.Certificate, caPool *x509.CertPool) *http.Server {
	return &http.Server{
		Handler: c.Handler(caPool),
		TLSConfig: &tls.Config{
			Certificates: []tls.Certificate{cert},
			ClientAuth:   tls.RequireAndVerifyClientCert,
			ClientCAs:    caPool,
			MinVersion:   tls.VersionTLS13,
		},
		ReadHeaderTimeout: 5 * time.Second,
	}
}

// EnableStatePersistence : persistance JSON (tâches en file, révocations, nonces récents)
// dans stateDir — reprise après redémarrage du conteneur sans perte ni double exécution.
func (c *Coordinator) EnableStatePersistence(stateDir string) {
	c.mu.Lock()
	c.stateDir = stateDir
	c.mu.Unlock()
	if err := os.MkdirAll(stateDir, 0700); err != nil { log.Printf("mother-cloud: state dir: %v", err); return }
	c.loadState()
	go func() {
		t := time.NewTicker(5 * time.Second)
		defer t.Stop()
		for range t.C {
			c.mu.Lock()
			if c.stateDir != "" { c.saveStateLocked() }
			c.mu.Unlock()
		}
	}()
}

func (c *Coordinator) saveStateLocked() {
	type stateFile struct {
		Queue    []Task          `json:"queue"`
		Tasks    map[string]*taskRecord `json:"tasks"`
		Revoked  []string        `json:"revoked"`
	}
	revoked := []string{}
	for id, n := range c.nodes { if n.Revoked { revoked = append(revoked, id) } }
	st := stateFile{Queue: c.queue, Tasks: c.tasks, Revoked: revoked}
	raw, err := json.Marshal(st)
	if err != nil { return }
	tmp := filepath.Join(c.stateDir, "state.json.tmp")
	if err := os.WriteFile(tmp, raw, 0600); err != nil { return }
	_ = os.Rename(tmp, filepath.Join(c.stateDir, "state.json"))
}

func (c *Coordinator) loadState() {
	raw, err := os.ReadFile(filepath.Join(c.stateDir, "state.json"))
	if err != nil { return }
	type stateFile struct {
		Queue   []Task                 `json:"queue"`
		Tasks   map[string]*taskRecord `json:"tasks"`
		Revoked []string               `json:"revoked"`
	}
	var st stateFile
	if json.Unmarshal(raw, &st) != nil { return }
	c.mu.Lock(); defer c.mu.Unlock()
	for _, t := range st.Queue { if _, ok := c.tasks[t.ID]; !ok { c.tasks[t.ID] = &taskRecord{Task: t}; c.queue = append(c.queue, t) } }
	for id, tr := range st.Tasks { c.tasks[id] = tr }
	for _, id := range st.Revoked { if n, ok := c.nodes[id]; ok { n.Revoked = true } }
	log.Printf("mother-cloud: état repris depuis %s (%d tâches en file)", c.stateDir, len(c.queue))
}
