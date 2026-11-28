package main
import (
 "context"
 "crypto/tls"
 "crypto/x509"
 "net/http"
 "net/http/httptest"
 "os"
 "path/filepath"
 "testing"
 "time"
)
func TestTelemetryMutualTLS(t *testing.T){
 now:=time.Now()
 sc,sk,_,e:=makeIdentity("node-001","server","127.0.0.1",now);if e!=nil{t.Fatal(e)}
 cc,ck,_,e:=makeIdentity("desktop-002","client","",now);if e!=nil{t.Fatal(e)}
 pair,e:=tls.X509KeyPair(sc,sk);if e!=nil{t.Fatal(e)}
 roots:=x509.NewCertPool();if !roots.AppendCertsFromPEM(cc){t.Fatal("trust")}
 srv:=httptest.NewUnstartedServer(http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){
  if r.URL.Path!="/v1/gpu"{t.Error("wrong route");w.WriteHeader(403);return}
  if r.TLS==nil||len(r.TLS.VerifiedChains)==0{t.Error("missing verified client")}
  w.Write([]byte(`{"nodeId":"node-001","state":"available","gpus":[{"name":"test","usedMiB":1,"totalMiB":8192}],"observedAt":"`+time.Now().UTC().Format(time.RFC3339Nano)+`"}`))
 }))
 srv.TLS=&tls.Config{MinVersion:tls.VersionTLS13,Certificates:[]tls.Certificate{pair},ClientAuth:tls.RequireAndVerifyClientCert,ClientCAs:roots}
 srv.StartTLS();defer srv.Close()
 dir:=t.TempDir()
 write:=func(name string,b []byte)string{p:=filepath.Join(dir,name);if e:=os.WriteFile(p,b,0600);e!=nil{t.Fatal(e)};return p}
 n:=enrolledNode{ID:"node-001",URL:srv.URL,ServerCA:write("peer.crt",sc),ClientCert:write("client.crt",cc),ClientKey:write("client.key",ck)}
 s,e:=fetchTelemetry(context.Background(),n);if e!=nil||len(s.GPUs)!=1||s.GPUs[0].TotalMiB!=8192{t.Fatal(s,e)}
 n.ID="wrong-node";if _,e=fetchTelemetry(context.Background(),n);e==nil{t.Fatal("wrong node accepted")}
 n.ID="node-001";n.ServerCA=n.ClientCert;if _,e=fetchTelemetry(context.Background(),n);e==nil{t.Fatal("wrong server trusted")}
}
