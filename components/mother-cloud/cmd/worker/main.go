// mother-cloud : worker sortant sans VPN (voir protocol.go pour les règles).
package main

import (
	cloud "mother-cloud"
)

import (
	"context"
	"encoding/json"
	"flag"
	"fmt"
	"os"
	"os/signal"
	"syscall"
)

func main() {
	path := flag.String("config", "", "Fichier JSON de configuration du worker")
	flag.Parse()
	if *path == "" { fmt.Fprintln(os.Stderr, "-config requis"); os.Exit(2) }
	raw, err := os.ReadFile(*path)
	if err != nil { fmt.Fprintln(os.Stderr, err); os.Exit(1) }
	var cfg cloud.WorkerConfig
	if err := json.Unmarshal(raw, &cfg); err != nil { fmt.Fprintln(os.Stderr, err); os.Exit(1) }
	w, err := cloud.NewWorker(cfg)
	if err != nil { fmt.Fprintln(os.Stderr, err); os.Exit(1) }
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := w.Run(ctx); err != nil { fmt.Fprintln(os.Stderr, err); os.Exit(1) }
}
