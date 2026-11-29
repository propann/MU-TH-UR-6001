package main

import (
 "crypto/sha256"
 "crypto/tls"
 "crypto/x509"
 "net/http"
 "net/http/httptest"
 "testing"
 "time"
 "encoding/pem"
 "net"
 "context"
 "os"
 "path/filepath"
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

func TestQuantMutualTLS(t *testing.T){
 dir:=t.TempDir()
 write:=func(name string,b []byte)string{p:=filepath.Join(dir,name);if e:=os.WriteFile(p,b,0600);e!=nil{t.Fatal(e)};return p}
 serverCert,serverKey,_,e:=makeIdentity("server-test","server","127.0.0.1",time.Now());if e!=nil{t.Fatal(e)}
 quantCert,quantKey,_,e:=makeIdentity("quant-test","client","",time.Now());if e!=nil{t.Fatal(e)}
 coreCert,coreKey,_,e:=makeIdentity("core-test","client","",time.Now());if e!=nil{t.Fatal(e)}
 roots:=x509.NewCertPool();if !roots.AppendCertsFromPEM(coreCert){t.Fatal("core cert")}
 q,e:=loadQuantService(write("quant.crt",quantCert),roots);if e!=nil{t.Fatal(e)}
 a:=&agent{quant:q}
 pair,e:=tls.X509KeyPair(serverCert,serverKey);if e!=nil{t.Fatal(e)}
 server:=httptest.NewUnstartedServer(a)
 server.Listener.Close()
 server.Listener,e=net.Listen("tcp4","127.0.0.1:0");if e!=nil{t.Fatal(e)}
 server.TLS=&tls.Config{Certificates:[]tls.Certificate{pair},ClientAuth:tls.RequireAndVerifyClientCert,ClientCAs:roots,MinVersion:tls.VersionTLS13}
 server.StartTLS();defer server.Close()
 ca:=write("server.crt",serverCert)
 for _,tc:=range []struct{name string;cert,key []byte;want int}{
 {"quant",quantCert,quantKey,200},{"core",coreCert,coreKey,403},
 }{
 c,e:=nodeClient(enrolledNode{ID:"server-test",URL:server.URL,ServerCA:ca,ClientCert:write(tc.name+"-client.crt",tc.cert),ClientKey:write(tc.name+"-client.key",tc.key)});if e!=nil{t.Fatal(e)}
 req,e:=http.NewRequestWithContext(context.Background(),"GET",server.URL+"/v1/services",nil);if e!=nil{t.Fatal(e)}
 res,e:=c.Do(req);if e!=nil{t.Fatal(e)};res.Body.Close();c.CloseIdleConnections()
 if res.StatusCode!=tc.want{t.Fatalf("%s: %d != %d",tc.name,res.StatusCode,tc.want)}
 }
 pool:=x509.NewCertPool();block,_:=pem.Decode(serverCert);leaf,e:=x509.ParseCertificate(block.Bytes);if e!=nil{t.Fatal(e)};pool.AddCert(leaf)
 c:=&http.Client{Timeout:3*time.Second,Transport:&http.Transport{TLSClientConfig:&tls.Config{RootCAs:pool,MinVersion:tls.VersionTLS13}}}
 if res,e:=c.Get(server.URL+"/v1/services");e==nil{res.Body.Close();t.Fatal("client sans certificat accepté")}
}
