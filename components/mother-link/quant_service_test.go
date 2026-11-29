package main

import (
 "crypto/sha256"
 "crypto/tls"
 "crypto/x509"
 "net/http"
 "net/http/httptest"
 "testing"
)

func TestQuantRoleBoundary(t *testing.T) {
 leaf:=&x509.Certificate{Raw:[]byte("quant-test")}
 q:=&quantService{identity:sha256.Sum256(leaf.Raw)}
 a:=&agent{quant:q}
 for _,tc:=range []struct{method,path string;cert *x509.Certificate;verified bool;want int}{
  {"GET","/v1/services",leaf,true,200},
  {"GET","/v1/services",leaf,false,401},
  {"GET","/v1/services",&x509.Certificate{Raw:[]byte("other")},true,403},
  {"POST","/v1/quant/ping",leaf,true,405},
  {"GET","/v1/quant/ping?url=http://example.org",leaf,true,400},
  {"GET","/api/tags",leaf,true,403},
  {"POST","/api/chat",leaf,true,405},
  {"GET","/v1/quant/balance",leaf,true,401},
  {"GET","/v1/quant/forceenter",leaf,true,403},
 }{
  r:=httptest.NewRequest(tc.method,tc.path,nil)
  r.TLS=&tls.ConnectionState{PeerCertificates:[]*x509.Certificate{tc.cert}}
  if tc.verified{r.TLS.VerifiedChains=[][]*x509.Certificate{{tc.cert}}}
  w:=httptest.NewRecorder();a.ServeHTTP(w,r)
  if w.Code!=tc.want{t.Errorf("%s %s: got %d want %d",tc.method,tc.path,w.Code,tc.want)}
 }
}

func TestQuantDisabled(t *testing.T){
 a:=&agent{}
 r:=httptest.NewRequest(http.MethodGet,"/v1/services",nil)
 r.TLS=&tls.ConnectionState{VerifiedChains:[][]*x509.Certificate{{}}}
 w:=httptest.NewRecorder();a.ServeHTTP(w,r)
 if w.Code!=403{t.Fatalf("got %d",w.Code)}
}
