// Coordinateur Mother Cloud — point d'entrée serveur (déploiement IONOS futur).
// Sert UNIQUEMENT le Handler() du coordinateur, en mTLS obligatoire, sur
// MOTHER_COORD_LISTEN (0.0.0.0:8444 dans le conteneur, jamais publié côté hôte).
// État persistant optionnel (MOTHER_COORD_STATE) : tâches, nonces, révocations.
package main

import (
	"fmt"
	cloud "mother-cloud"
)

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
)

func main() {
	listen := env("MOTHER_COORD_LISTEN", "127.0.0.1:8444")
	caPath := env("MOTHER_COORD_CA", "")
	srvCert := env("MOTHER_COORD_CERT", "")
	srvKey := env("MOTHER_COORD_KEY", "")
	if caPath == "" || srvCert == "" || srvKey == "" {
		log.Fatal("MOTHER_COORD_CA/CERT/KEY requis (mTLS obligatoire)")
	}
	rate := envFloat("MOTHER_COORD_RATE_RPS", 20)
	burst := envFloat("MOTHER_COORD_RATE_BURST", 40)
	c := cloud.NewCoordinator(30, rate, burst)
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
