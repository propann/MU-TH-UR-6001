// Mother Cloud — protocole de communication sortant sans VPN (NOVPN).
//
// Règles absolues :
//   - La machine (worker) initie TOUTES les connexions : HTTPS sortant uniquement.
//   - Aucune modification du DNS, des routes, de la passerelle, ni des interfaces VPN.
//   - Authentification forte par mTLS (certificat client = identité du nœud).
//   - Aucun shell distant, aucune commande système arbitraire, aucun proxy générique.
//   - Le cloud ne relaie que des opérations Mother explicitement autorisées.
//   - Aucune inférence IA sur le coordinateur (IONOS) : l'inférence reste locale.
package cloud

import (
 "encoding/json"
 "time"
)

// Types de tâches autorisés. Toute capability hors de cette liste est refusée.
const (
	TaskPing        = "ping"
	TaskOllamaChat  = "ollama.chat"  // alias historique, moteur Ollama local uniquement
	TaskAIChat      = "ai.chat"      // LOT 5 NET-06 : contrat générique, moteur remplaçable sans changer le réseau
	TaskFileTransfer = "file.transfer" // NET-08 : transfert de fichiers chiffré bout-en-bout, jamais d'exécution
)

func allowedTaskType(t string) bool {
	return t == TaskPing || t == TaskOllamaChat || t == TaskAIChat || t == TaskFileTransfer
}

// Requête d'enregistrement / heartbeat du worker vers le coordinateur.
type HelloRequest struct {
	NodeID       string   `json:"nodeId"`
	Nonce        string   `json:"nonce"` // anti-rejeu : unique par requête
	Timestamp    int64    `json:"ts"`    // anti-rejeu : fenêtre de validité
	Capabilities []string `json:"capabilities"`
}

type HelloResponse struct {
	OK           bool   `json:"ok"`
	ServerTime   int64  `json:"serverTime"`
	LeaseSeconds int    `json:"leaseSeconds"`
	Message      string `json:"message,omitempty"`
}

// Task transmise par le coordinateur au worker.
type Task struct {
	ID       string          `json:"id"`       // unique, anti-doublon
	Type     string          `json:"type"`     // voir allowedTaskType
	Target   string          `json:"target,omitempty"` // nodeId cible (ex. BETA->GAMMA) ; vide = n'importe quel nœud capable
	Payload  json.RawMessage `json:"payload"`  // contrat validé par type
	Deadline int64           `json:"deadline"` // unix ms
	Nonce    string          `json:"nonce"`    // anti-rejeu côté coordinateur
}

// FileTransferPayload : fichier transféré en chunks base64, sha256 vérifié, déposé
// dans un dossier de quarantaine en 0600 — jamais exécuté, jamais de shell.
type FileTransferPayload struct {
	Name     string `json:"name"`     // nom de fichier simple, sans chemin
	Sha256   string `json:"sha256"`   // empreinte du contenu complet
	Size     int64  `json:"size"`
	Encoding string `json:"encoding"` // "base64"
}

type NextRequest struct {
	NodeID    string `json:"nodeId"`
	Nonce     string `json:"nonce"`
	Timestamp int64  `json:"ts"`
	TimeoutMs int    `json:"timeoutMs,omitempty"` // long-poll court
}

type NextResponse struct {
	Task *Task `json:"task"` // null si rien dans la fenêtre
}

// Chunk de résultat streamé par le worker.
type ResultChunk struct {
	TaskID string `json:"taskId"`
	Seq    int    `json:"seq"`
	Data   string `json:"data"`
	Final  bool   `json:"final"`
	Error  string `json:"error,omitempty"`
}

type AckResponse struct {
	OK      bool   `json:"ok"`
	Message string `json:"message,omitempty"`
}

// Contrat des payloads.
type PingPayload struct {
	Text string `json:"text,omitempty"`
}

// AIChatPayload : contrat générique. "engine" choisit l'adaptateur local ;
// seul "ollama" est autorisé aujourd'hui (loopback) — aucun moteur distant,
// aucune substitution automatique externe.
type AIChatPayload struct {
	Engine  string `json:"engine"` // "ollama" uniquement
	Model   string `json:"model"`
	Prompt  string `json:"prompt"`
	System  string `json:"system,omitempty"`
	MaxChars int   `json:"maxChars,omitempty"`
}

type OllamaChatPayload struct {
	Model    string `json:"model"` // modèle local autorisé, jamais d'URL
	Prompt   string `json:"prompt"`
	System   string `json:"system,omitempty"`
	MaxChars int    `json:"maxChars,omitempty"`
}

// Fenêtre anti-rejeu : une requête est rejetée si |now - ts| dépasse replayWindow.
const replayWindow = 60 * time.Second
