package main
import (
 "crypto/sha256"
 "crypto/tls"
 "crypto/x509"
 "encoding/json"
 "io"
 "net/http"
 "net/http/httptest"
 "strings"
 "testing"
)
type inventoryTransport func(*http.Request)(*http.Response,error)
func (f inventoryTransport) RoundTrip(r *http.Request)(*http.Response,error){return f(r)}
func TestDesktopInventoryPermission(t *testing.T){
 leaf:=&x509.Certificate{Raw:[]byte("desktop")}
 digest:=strings.Repeat("a",64)
 a:=&agent{nodeID:"node-001",allowed:map[string]string{"model:latest":digest},telemetryOnly:map[[32]byte]bool{sha256.Sum256(leaf.Raw):true},client:&http.Client{Transport:inventoryTransport(func(r *http.Request)(*http.Response,error){
 body:=`{"models":[{"name":"model:latest","digest":"`+digest+`","size":1000,"size_vram":700,"secret":"omit"},{"name":"forbidden","digest":"`+digest+`"}]}`
 return &http.Response{StatusCode:200,Body:io.NopCloser(strings.NewReader(body)),Header:make(http.Header)},nil
 })}}
 for _,path:=range []string{"/v1/node","/api/generate","/api/tags","/api/ps","/api/chat","/api/show"}{
 r:=httptest.NewRequest("GET",path,nil);r.TLS=&tls.ConnectionState{PeerCertificates:[]*x509.Certificate{leaf},VerifiedChains:[][]*x509.Certificate{{leaf}}}
 w:=httptest.NewRecorder();a.ServeHTTP(w,r);if w.Code!=403{t.Fatalf("%s: %d",path,w.Code)}
 }
 r:=httptest.NewRequest("GET","/v1/inventory",nil);r.TLS=&tls.ConnectionState{PeerCertificates:[]*x509.Certificate{leaf},VerifiedChains:[][]*x509.Certificate{{leaf}}}
 w:=httptest.NewRecorder();a.ServeHTTP(w,r)
 var s inventorySnapshot
 if w.Code!=200||json.Unmarshal(w.Body.Bytes(),&s)!=nil||len(s.Models)!=1||s.Models[0].VRAM==nil||*s.Models[0].VRAM!=700||s.Models[0].Resident==nil||!*s.Models[0].Resident||strings.Contains(w.Body.String(),"secret"){t.Fatal(w.Code,w.Body.String())}
}
