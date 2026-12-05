// Coordinateur Mother Cloud — point d'entrée serveur (déploiement IONOS futur).
// Sert UNIQUEMENT le Handler() du coordinateur, en mTLS obligatoire, sur
// MOTHER_COORD_LISTEN (0.0.0.0:8444 dans le conteneur, jamais publié côté hôte).
// État persistant optionnel (MOTHER_COORD_STATE) : tâches, nonces, révocations.
package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"

	cloud "mother-cloud"
)

func main() {
	// Sonde de vivacité TCP locale uniquement, compatible avec distroless.
	// La recette mTLS authentifiée reste obligatoire pour qualifier le service.
	if len(os.Args) == 2 && os.Args[1] == "--healthcheck" {
		_, port, err := net.SplitHostPort(env("MOTHER_COORD_LISTEN", "127.0.0.1:8444"))
		if err != nil { log.Fatal("adresse coordinateur invalide") }
		conn, err := net.DialTimeout("tcp", net.JoinHostPort("127.0.0.1", port), 2*time.Second)
		if err != nil { log.Fatal("coordinateur non joignable") }
		_ = conn.Close()
		return
	}
	listen := env("MOTHER_COORD_LISTEN", "127.0.0.1:8444")
	caPath := env("MOTHER_COORD_CA", "")
	srvCert := env("MOTHER_COORD_CERT", "")
	srvKey := env("MOTHER_COORD_KEY", "")
	if caPath == "" || srvCert == "" || srvKey == "" {
		log.Fatal("MOTHER_COORD_CA/CERT/KEY requis (mTLS obligatoire)")
	}
	rate := envFloat("MOTHER_COORD_RATE_RPS", 20)
	burst := envFloat("MOTHER_COORD_RATE_BURST", 40)
	c := cloud.NewCoordinator(30, rate, burst, os.Getenv("MOTHER_COORD_ADMIN_TOKEN"))
	// Persistance minimale : les révocations et la file survivent à un redémarrage.
	if stateDir := os.Getenv("MOTHER_COORD_STATE"); stateDir != "" {
		c.EnableStatePersistence(stateDir)
	}
	caPEM, err := os.ReadFile(caPath)
	if err != nil { log.Fatal(err) }
	pool := x509.NewCertPool()
	if !pool.AppendCertsFromPEM(caPEM) { log.Fatal("CA invalide") }
	cert, err := tls.LoadX509KeyPair(srvCert, srvKey)
	if err != nil { log.Fatal(err) }
	srv := cloud.NewCoordinatorServer(c, cert, pool)
	lis, err := net.Listen("tcp", listen)
	if err != nil { log.Fatal(err) }
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	go func() {
		<-ctx.Done()
		shutdownCtx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(shutdownCtx)
	}()
	// Appairage : empreintes des certificats nœuds enregistrées au démarrage.
	if nodes := os.Getenv("MOTHER_COORD_NODES"); nodes != "" {
		for _, pair := range strings.Split(nodes, ",") {
			kv := strings.SplitN(pair, "=", 2)
			if len(kv) != 2 { continue }
			pemBytes, err := os.ReadFile(kv[1])
			if err != nil { log.Printf("nœud %s: %v", kv[0], err); continue }
			blk, _ := pem.Decode(pemBytes)
			if blk == nil { log.Printf("nœud %s: pem invalide", kv[0]); continue }
			cert, err := x509.ParseCertificate(blk.Bytes)
			if err != nil { log.Printf("nœud %s: %v", kv[0], err); continue }
			caps := strings.Split(os.Getenv("MOTHER_COORD_CAPS_"+strings.ToUpper(kv[0])), ",")
			c.Register(kv[0], cert, caps)
			log.Printf("nœud appairé: %s (empreinte %x)", kv[0], sha256.Sum256(cert.Raw))
		}
	}
	log.Printf("mother-cloud coordinator: écoute mTLS sur %s", listen)
	if err := srv.ServeTLS(lis, "", ""); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}

func env(k, def string) string { if v := os.Getenv(k); v != "" { return v }; return def }
func envFloat(k string, def float64) float64 {
	if v := os.Getenv(k); v != "" { var f float64; if _, err := fmt.Sscanf(v, "%g", &f); err == nil { return f } }
	return def
}
