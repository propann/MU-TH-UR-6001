// Worker Mother Cloud : boucle 100 % sortante (HTTPS) vers le coordinateur.
// Reconnexion avec backoff + jitter, annulation par tâche, streaming des résultats,
// exécution UNIQUEMENT des tâches dont la capability est déclarée. Pas de shell.
package cloud

import (
	"crypto/sha256"
	"encoding/base64"
	"path/filepath"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
 "os"
 "regexp"
	"strings"
	"sync"
	"time"
)

const defaultOllama = "http://127.0.0.1:11434"

type WorkerConfig struct {
	NodeID         string   `json:"nodeId"`
	CoordinatorURL string   `json:"coordinatorUrl"` // https://... — seule URL connue
	Cert           string   `json:"cert"`
	Key            string   `json:"key"`
	CA             string   `json:"ca"`
	OllamaURL      string   `json:"ollamaUrl,omitempty"` // défaut 127.0.0.1:11434, jamais exposé
	Capabilities   []string `json:"capabilities"`
	PollTimeoutMs  int      `json:"pollTimeoutMs,omitempty"`
	HTTPTimeoutSec int      `json:"httpTimeoutSec,omitempty"`
}

func (c WorkerConfig) ollama() string {
	if c.OllamaURL != "" { return c.OllamaURL }
	return defaultOllama
}

func ValidWorkerConfig(c WorkerConfig) error {
	if !nodeIDPattern.MatchString(c.NodeID) { return errors.New("nodeId invalide") }
	if !strings.HasPrefix(c.CoordinatorURL, "https://") { return errors.New("coordinatorUrl doit être en https") }
	if u := c.CoordinatorURL[len("https://"):]; strings.ContainsAny(u, " \t\r\n") { return errors.New("coordinatorUrl invalide") }
	for _, p := range []string{c.Cert, c.Key, c.CA} { if p == "" { return errors.New("certificats requis") } }
	if len(c.Capabilities) == 0 || len(c.Capabilities) > 16 { return errors.New("capabilities requises") }
	for _, cap := range c.Capabilities { if !allowedTaskType(cap) { return errors.New("capability non autorisée : " + cap) } }
	if u := c.ollama(); !strings.HasPrefix(u, "http://127.0.0.1") && !strings.HasPrefix(u, "http://localhost") {
		return errors.New("ollamaUrl doit rester en loopback (jamais exposé)")
	}
	return nil
}

var nodeIDPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,62}$`)

type Worker struct {
	cfg    WorkerConfig
	client *http.Client
	// annulation par tâche
	mu      sync.Mutex
	cancels map[string]context.CancelFunc
}

func NewWorker(cfg WorkerConfig) (*Worker, error) {
	if err := ValidWorkerConfig(cfg); err != nil { return nil, err }
	cert, err := tls.LoadX509KeyPair(cfg.Cert, cfg.Key)
	if err != nil { return nil, err }
	caPEM, err := os.ReadFile(cfg.CA)
	if err != nil { return nil, err }
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(caPEM) { return nil, errors.New("CA invalide") }
	timeout := time.Duration(cfg.HTTPTimeoutSec) * time.Second
	if timeout <= 0 { timeout = 30 * time.Second }
	return &Worker{
		cfg: cfg,
		client: &http.Client{
			Timeout: timeout,
			Transport: &http.Transport{
				TLSClientConfig: &tls.Config{Certificates: []tls.Certificate{cert}, RootCAs: pool, MinVersion: tls.VersionTLS13},
				// keepAlive mutualisé : réutilisation des connexions TLS sortantes
				MaxIdleConns: 4, MaxIdleConnsPerHost: 2, IdleConnTimeout: 30 * time.Second,
			},
		},
		cancels: map[string]context.CancelFunc{},
	}, nil
}

func newNonce() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// post : requête sortante signée (mTLS) avec anti-rejeu nonce+ts.
func (w *Worker) post(ctx context.Context, path string, payload any) (*http.Response, error) {
	body, err := json.Marshal(payload)
	if err != nil { return nil, err }
	req, err := http.NewRequestWithContext(ctx, "POST", w.cfg.CoordinatorURL+path, bytes.NewReader(body))
	if err != nil { return nil, err }
	req.Header.Set("Content-Type", "application/json")
	return w.client.Do(req)
}

// Run : boucle principale. Ne s'arrête que sur ctx annulé. Backoff + jitter entre les tentatives.
func (w *Worker) Run(ctx context.Context) error {
	backoff := time.Second
	const maxBackoff = 30 * time.Second
	for {
		if ctx.Err() != nil { return nil }
		err := w.cycle(ctx)
		if err == nil { backoff = time.Second; continue }
		if errors.Is(err, context.Canceled) { return nil }
		// 401/403/409 = erreurs d'authentification/autorisation/rejeu : on journalise et on ralentit fort
		var httpErr *HTTPError
		if errors.As(err, &httpErr) && (httpErr.Status == 401 || httpErr.Status == 403 || httpErr.Status == 409) {
			log.Printf("mother-cloud: %s — identité/capability rejetée (status %d), backoff long", httpErr.Message, httpErr.Status)
			backoff = maxBackoff
		} else {
			log.Printf("mother-cloud: coordinateur indisponible (%v), reconnexion dans %s", err, backoff)
			jitter := time.Duration(randInt63(int64(backoff) / 2))
			backoff = min(backoff*2, maxBackoff)
			if err := sleepCtx(ctx, backoff+jitter); err != nil { return nil }
			continue
		}
		if err := sleepCtx(ctx, backoff); err != nil { return nil }
	}
}

func (w *Worker) cycle(ctx context.Context) error {
	// 1. hello (enregistrement + capacités)
	hello := HelloRequest{NodeID: w.cfg.NodeID, Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), Capabilities: w.cfg.Capabilities}
	resp, err := w.post(ctx, "/v1/hello", hello)
	if err != nil { return err }
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		return &HTTPError{Status: resp.StatusCode, Message: strings.TrimSpace(string(b))}
	}
	var helloResp HelloResponse
	if json.NewDecoder(resp.Body).Decode(&helloResp) != nil || !helloResp.OK { return errors.New("hello refusé") }
	// 2. boucle de polling
	pollMs := w.cfg.PollTimeoutMs
	if pollMs <= 0 { pollMs = 5000 }
	for {
		if ctx.Err() != nil { return nil }
		next := NextRequest{NodeID: w.cfg.NodeID, Nonce: newNonce(), Timestamp: time.Now().UnixMilli(), TimeoutMs: pollMs}
		resp, err := w.post(ctx, "/v1/tasks/next", next)
		if err != nil { return err }
		if resp.StatusCode == 401 || resp.StatusCode == 403 || resp.StatusCode == 409 {
			b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096)); resp.Body.Close()
			return &HTTPError{Status: resp.StatusCode, Message: strings.TrimSpace(string(b))}
		}
		if resp.StatusCode != 200 { resp.Body.Close(); return fmt.Errorf("tasks/next status %d", resp.StatusCode) }
		var nr NextResponse
		err = json.NewDecoder(resp.Body).Decode(&nr)
		resp.Body.Close()
		if err != nil { return err }
		if nr.Task == nil { continue }
		w.execute(ctx, *nr.Task) // exécutée en goroutine : le polling continue
	}
}

// execute : n'exécute que les tâches dont la capability est déclarée ; jamais de shell.
func (w *Worker) execute(parent context.Context, t Task) {
	if t.Target != "" && t.Target != w.cfg.NodeID {
		log.Printf("mother-cloud: tâche %s ciblant %s ignorée par %s", t.ID, t.Target, w.cfg.NodeID)
		return
	}
	if !allowedTaskType(t.Type) || !w.hasCap(t.Type) {
		log.Printf("mother-cloud: tâche %s type %s non autorisée localement — ignorée", t.ID, t.Type)
		return
	}
	go func() {
		// Le contexte de la tâche vit dans la goroutine : cancel() ne doit PAS être
		// appelé au retour d'execute (sinon la tâche serait annulée avant de démarrer).
		ctx, cancel := context.WithCancel(parent)
		defer cancel()
		if deadline := time.Until(time.UnixMilli(t.Deadline)); deadline > 0 {
			var cancelDeadline context.CancelFunc
			ctx, cancelDeadline = context.WithTimeout(ctx, deadline)
			defer cancelDeadline()
		}
		w.mu.Lock(); w.cancels[t.ID] = cancel; w.mu.Unlock()
		defer func() { w.mu.Lock(); delete(w.cancels, t.ID); w.mu.Unlock() }()

		switch t.Type {
		case TaskPing:
			var p PingPayload
			if json.Unmarshal(t.Payload, &p) != nil { p = PingPayload{} }
			text := "pong"
			if p.Text != "" { text = "pong:" + p.Text }
			w.sendChunk(ctx, ResultChunk{TaskID: t.ID, Seq: 0, Data: text, Final: true})
		case TaskOllamaChat:
			var p OllamaChatPayload
			if json.Unmarshal(t.Payload, &p) != nil || p.Model == "" || p.Prompt == "" {
				w.sendChunk(ctx, ResultChunk{TaskID: t.ID, Seq: 0, Final: true, Error: "payload ollama.chat invalide"})
				return
			}
			w.runOllamaChat(ctx, t.ID, p)
		case TaskFileTransfer:
			var p FileTransferPayload
			if json.Unmarshal(t.Payload, &p) != nil || p.Name == "" || p.Sha256 == "" {
				w.sendChunk(ctx, ResultChunk{TaskID: t.ID, Seq: 0, Final: true, Error: "payload file.transfer invalide"})
				return
			}
			w.runFileTransfer(ctx, t.ID, p, t.Payload)
		case TaskAIChat:
			var p AIChatPayload
			if json.Unmarshal(t.Payload, &p) != nil || p.Model == "" || p.Prompt == "" {
				w.sendChunk(ctx, ResultChunk{TaskID: t.ID, Seq: 0, Final: true, Error: "payload ai.chat invalide"})
				return
			}
			w.runAIChat(ctx, t.ID, p)
		}
	}()
}

func (w *Worker) hasCap(cap string) bool {
	for _, c := range w.cfg.Capabilities { if c == cap { return true } }
	return false
}

// CancelTask : annulation d'une tâche en cours (déclenchée localement, ex. UI).
func (w *Worker) CancelTask(id string) bool {
	w.mu.Lock(); defer w.mu.Unlock()
	if cancel, ok := w.cancels[id]; ok { cancel(); return true }
	return false
}

// sendChunkSafe : envoie un chunk même si le contexte de la tâche est annulé
// (chunk final d'erreur indispensable après une annulation).
func (w *Worker) sendChunkSafe(ctx context.Context, chunk ResultChunk) {
	if ctx.Err() != nil {
		detached, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		w.sendChunk(detached, chunk)
		return
	}
	w.sendChunk(ctx, chunk)
}

func (w *Worker) sendChunk(ctx context.Context, chunk ResultChunk) {
	// Retry borné sur 429 (rate limit) et 5xx : un chunk perdu ne doit pas bloquer la tâche.
	for attempt := 0; attempt < 3; attempt++ {
		if ctx.Err() != nil { return }
		resp, err := w.post(ctx, "/v1/tasks/result", chunk)
		if err != nil { log.Printf("mother-cloud: envoi chunk seq=%d: %v", chunk.Seq, err); return }
		status := resp.StatusCode
		resp.Body.Close()
		if status == 200 { return }
		log.Printf("mother-cloud: chunk seq=%d refusé (status %d), tentative %d/3", chunk.Seq, status, attempt+1)
		if status == 429 || status >= 500 {
			if err := sleepCtx(ctx, time.Duration(300*(attempt+1))*time.Millisecond); err != nil { return }
			continue
		}
		return // 4xx définitif (ex. 409 rejoué) : on abandonne ce chunk
	}
}

// runAIChat : contrat générique ai.chat. Le moteur est choisi par payload.engine ;
// seul l'adaptateur "ollama" existe (loopback) — un moteur inconnu est refusé
// explicitement, jamais remplacé automatiquement par un service externe.
func (w *Worker) runAIChat(ctx context.Context, taskID string, p AIChatPayload) {
	switch p.Engine {
	case "ollama":
		w.runOllamaChat(ctx, taskID, OllamaChatPayload{Model: p.Model, Prompt: p.Prompt, System: p.System, MaxChars: p.MaxChars})
	default:
		w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "moteur non supporté localement: " + p.Engine + " (aucune substitution externe)"})
	}
}

// runOllamaChat : inférence RÉELLE sur Ollama local (loopback uniquement), streamée par chunks.
func (w *Worker) runOllamaChat(ctx context.Context, taskID string, p OllamaChatPayload) {
	body, _ := json.Marshal(map[string]any{
		"model": p.Model, "stream": true,
		"messages": []map[string]string{
			{"role": "system", "content": p.System},
			{"role": "user", "content": p.Prompt},
		},
	})
	req, err := http.NewRequestWithContext(ctx, "POST", w.cfg.ollama()+"/api/chat", bytes.NewReader(body))
	if err != nil { w.sendChunk(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: err.Error()}); return }
	req.Header.Set("Content-Type", "application/json")
	resp, err := w.client.Do(req) // w.client a le TLS du coordinateur ; pour Ollama en http loopback le TLSClientConfig est ignoré
	if err != nil { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "ollama indisponible: " + err.Error()}); return }
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 4096))
		w.sendChunk(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: fmt.Sprintf("ollama HTTP %d: %s", resp.StatusCode, strings.TrimSpace(string(b)))})
		return
	}
	// Streaming NDJSON d'Ollama : chaque ligne est un chunk.
	seq := 0
	buf := make([]byte, 8192)
	var pending []byte
	for {
		n, err := resp.Body.Read(buf)
		if n > 0 {
			pending = append(pending, buf[:n]...)
			for {
				i := bytes.IndexByte(pending, '\n')
				if i < 0 { break }
				line := bytes.TrimSpace(pending[:i]); pending = pending[i+1:]
				if len(line) == 0 { continue }
				var ev struct {
					Message struct{ Content string `json:"content"` } `json:"message"`
					Done    bool   `json:"done"`
					Error   string `json:"error"`
				}
				if json.Unmarshal(line, &ev) != nil { continue }
				if ev.Error != "" { w.sendChunk(ctx, ResultChunk{TaskID: taskID, Seq: seq, Final: true, Error: ev.Error}); return }
				if ev.Message.Content != "" {
					w.sendChunk(ctx, ResultChunk{TaskID: taskID, Seq: seq, Data: ev.Message.Content})
					seq++
				}
				if ev.Done { w.sendChunk(ctx, ResultChunk{TaskID: taskID, Seq: seq, Final: true}); return }
			}
		}
		if err != nil { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: seq, Final: true, Error: err.Error()}); return }
	}
}

type HTTPError struct {
	Status  int
	Message string
}

func (e *HTTPError) Error() string { return fmt.Sprintf("HTTP %d: %s", e.Status, e.Message) }

func sleepCtx(ctx context.Context, d time.Duration) error {
	t := time.NewTimer(d); defer t.Stop()
	select {
	case <-ctx.Done(): return ctx.Err()
	case <-t.C: return nil
	}
}

func randInt63(n int64) int64 {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	var v int64
	for _, c := range b { v = (v << 8) | int64(c) }
	if v < 0 { v = -v }
	return v % n
}


// runFileTransfer : dépose le fichier en quarantaine (0600), vérifie sha256, jamais d'exécution.
func (w *Worker) runFileTransfer(ctx context.Context, taskID string, p FileTransferPayload, raw json.RawMessage) {
	if p.Encoding != "base64" { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "encoding non supporté"}); return }
	if !regexp.MustCompile(`^[A-Za-z0-9._-]{1,128}$`).MatchString(p.Name) { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "nom de fichier invalide"}); return }
	if p.Size < 0 || p.Size > 64<<20 { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "taille invalide"}); return }
	dir := filepath.Join(os.TempDir(), "mother-inbox")
	if err := os.MkdirAll(dir, 0700); err != nil { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: err.Error()}); return }
	dst := filepath.Join(dir, p.Name)
	f, err := os.OpenFile(dst, os.O_CREATE|os.O_WRONLY|os.O_TRUNC, 0600)
	if err != nil { w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: err.Error()}); return }
	h := sha256.New()
	// le contenu est dans le champ "data" des chunks (base64) ; on reconstruit via les chunks reçus côté coordinateur.
	// Ici le worker reçoit le payload complet : on attend un champ content base64 dans le payload.
	var full struct{ Content string `json:"content"` }
	if json.Unmarshal(raw, &full) != nil || full.Content == "" { f.Close(); w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "contenu absent"}); return }
	data, err := base64.StdEncoding.DecodeString(full.Content)
	if err != nil || int64(len(data)) != p.Size { f.Close(); w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "contenu invalide"}); return }
	if _, err := f.Write(data); err != nil { f.Close(); w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: err.Error()}); return }
	f.Close()
	h.Write(data)
	if hex.EncodeToString(h.Sum(nil)) != strings.ToLower(strings.TrimPrefix(p.Sha256, "sha256:")) {
		os.Remove(dst)
		w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Final: true, Error: "sha256 ne correspond pas, fichier supprimé"})
		return
	}
	w.sendChunkSafe(ctx, ResultChunk{TaskID: taskID, Seq: 0, Data: dst, Final: true})
}
