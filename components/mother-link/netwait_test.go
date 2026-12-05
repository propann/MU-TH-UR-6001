package main

// Tests du LOT 1B : robustesse réseau de Mother Link (attente d'adresse, perte,
// réapparition, port occupé, arrêts, fuites, mTLS). Aucune écoute générale :
// l'adresse explicite reste toujours requise.

import (
 "context"
 "crypto/ecdsa"
 "crypto/elliptic"
 "crypto/rand"
 "crypto/tls"
 "crypto/x509"
 "crypto/x509/pkix"
 "encoding/json"
 "encoding/pem"
 "fmt"
 "math/big"
 "net"
 "net/http"
 "os"
 "path/filepath"
 "runtime"
 "strings"
 "strconv"
 "sync"
 "testing"
 "time"
)

// fakeAddrs : source d'adresses d'interfaces simulée et sans data race.
type fakeAddrs struct{ mu sync.Mutex; addrs []net.Addr }
func (f *fakeAddrs) get()([]net.Addr,error){f.mu.Lock();defer f.mu.Unlock();return append([]net.Addr(nil),f.addrs...),nil}
func (f *fakeAddrs) set(a ...net.Addr){f.mu.Lock();defer f.mu.Unlock();f.addrs=a}
func ipAddr(ip string)*net.IPAddr{return &net.IPAddr{IP:net.ParseIP(ip)}}

func useFakeAddrs(t *testing.T)*fakeAddrs{
 t.Helper()
 f:=&fakeAddrs{}
 old:=currentInterfaceAddrs();interfaceAddrs.Store(f.get)
 t.Cleanup(func(){interfaceAddrs.Store(old)})
 return f
}
func setNetWaitTimings(t *testing.T){
 t.Helper()
 oldPoll,oldMax:=addrPollNs.Load(),addrMaxNs.Load()
 addrPollNs.Store(int64(50*time.Millisecond));addrMaxNs.Store(int64(200*time.Millisecond))
 t.Cleanup(func(){addrPollNs.Store(oldPoll);addrMaxNs.Store(oldMax)})
}
func freePort(t *testing.T)int{
 t.Helper()
 l,e:=net.Listen("tcp","127.0.0.1:0");if e!=nil{t.Fatal(e)}
 defer l.Close()
 return l.Addr().(*net.TCPAddr).Port
}
func waitBound(t *testing.T,port int,want bool){
 t.Helper()
 deadline:=time.Now().Add(3*time.Second)
 for time.Now().Before(deadline){
  c,e:=net.DialTimeout("tcp","127.0.0.1:"+strconv.Itoa(port),100*time.Millisecond)
  bound:=e==nil
  if c!=nil{c.Close()}
  if bound==want{return}
  time.Sleep(50*time.Millisecond)
 }
 t.Fatalf("port %d : état bound=%v non atteint (attendu %v)",port,!want,want)
}

func mkCA(t *testing.T,cn string)(certPEM,keyPEM []byte,cert *x509.Certificate,key *ecdsa.PrivateKey){
 t.Helper()
 key,err:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if err!=nil{t.Fatal(err)}
 tmpl:=&x509.Certificate{SerialNumber:big.NewInt(1),Subject:pkix.Name{CommonName:cn},NotBefore:time.Now().Add(-time.Hour),NotAfter:time.Now().Add(24*time.Hour),IsCA:true,KeyUsage:x509.KeyUsageCertSign|x509.KeyUsageDigitalSignature,BasicConstraintsValid:true}
 der,err:=x509.CreateCertificate(rand.Reader,tmpl,tmpl,&key.PublicKey,key);if err!=nil{t.Fatal(err)}
 cert,err=x509.ParseCertificate(der);if err!=nil{t.Fatal(err)}
 certPEM=pem.EncodeToMemory(&pem.Block{Type:"CERTIFICATE",Bytes:der})
 kb,err:=x509.MarshalECPrivateKey(key);if err!=nil{t.Fatal(err)}
 keyPEM=pem.EncodeToMemory(&pem.Block{Type:"EC PRIVATE KEY",Bytes:kb})
 return
}
func mkLeaf(t *testing.T,ca *x509.Certificate,caKey *ecdsa.PrivateKey,cn string,ips []net.IP,notAfter time.Time)(certPEM,keyPEM []byte){
 t.Helper()
 key,err:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if err!=nil{t.Fatal(err)}
 tmpl:=&x509.Certificate{SerialNumber:big.NewInt(time.Now().UnixNano()),Subject:pkix.Name{CommonName:cn},NotBefore:time.Now().Add(-time.Hour),NotAfter:notAfter,KeyUsage:x509.KeyUsageDigitalSignature,ExtKeyUsage:[]x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth,x509.ExtKeyUsageClientAuth},IPAddresses:ips,BasicConstraintsValid:true}
 der,err:=x509.CreateCertificate(rand.Reader,tmpl,ca,&key.PublicKey,caKey);if err!=nil{t.Fatal(err)}
 certPEM=pem.EncodeToMemory(&pem.Block{Type:"CERTIFICATE",Bytes:der})
 kb,_:=x509.MarshalECPrivateKey(key)
 keyPEM=pem.EncodeToMemory(&pem.Block{Type:"EC PRIVATE KEY",Bytes:kb})
 return
}

type testPKI struct{ dir,caPath,srvCert,srvKey,cliCert,cliKey,foreignCert,foreignKey,expiredCert string }
func genPKI(t *testing.T)testPKI{
 t.Helper()
 dir:=t.TempDir()
 caPEM,_,ca,caKey:=mkCA(t,"test-ca")
 _,_,foreignCA,foreignCAKey:=mkCA(t,"foreign-ca")
 srvCert,srvKey:=mkLeaf(t,ca,caKey,"ml-test",[]net.IP{net.ParseIP("127.0.0.1")},time.Now().Add(24*time.Hour))
 cliCert,cliKey:=mkLeaf(t,ca,caKey,"ml-client",nil,time.Now().Add(24*time.Hour))
 foreignCert,foreignKey:=mkLeaf(t,foreignCA,foreignCAKey,"foreign-client",nil,time.Now().Add(24*time.Hour))
 expiredCert,_:=mkLeaf(t,ca,caKey,"expired-client",nil,time.Now().Add(-time.Hour))
 write:=func(name string,b []byte)string{p:=filepath.Join(dir,name);if err:=os.WriteFile(p,b,0600);err!=nil{t.Fatal(err)};return p}
 return testPKI{dir:dir,caPath:write("ca.crt",caPEM),srvCert:write("srv.crt",srvCert),srvKey:write("srv.key",srvKey),cliCert:write("cli.crt",cliCert),cliKey:write("cli.key",cliKey),foreignCert:write("foreign.crt",foreignCert),foreignKey:write("foreign.key",foreignKey),expiredCert:write("expired.crt",expiredCert)}
}
func (p testPKI) writeConfig(t *testing.T,listen string)string{
 t.Helper()
 cfg:=map[string]any{"NodeID":"test-alpha","Listen":listen,"Cert":p.srvCert,"Key":p.srvKey,"ClientCA":p.caPath,"Models":map[string]string{"qwen3:8b":"sha256:"+digest}}
 raw,_:=json.Marshal(cfg)
 path:=filepath.Join(p.dir,"node.json")
 if err:=os.WriteFile(path,raw,0600);err!=nil{t.Fatal(err)}
 return path
}

// 1+6+8. Adresse absente au démarrage : blocage waiting-network, arrêt propre pendant le backoff.
func TestServeReadyWaitsWhenAddressMissing(t *testing.T){
 p:=genPKI(t);useFakeAddrs(t);setNetWaitTimings(t) // aucune adresse simulée
 port:=freePort(t)
 ctx,cancel:=context.WithCancel(context.Background())
 done:=make(chan error,1)
 go func(){done<-serveReady(ctx,p.writeConfig(t,"127.0.0.1:"+strconv.Itoa(port)),func(){},func(){})}()
 select{
 case e:=<-done:t.Fatalf("serveReady revenu trop tôt (crash-loop): %v",e)
 case <-time.After(300*time.Millisecond):
 }
 cancel()
 select{
 case e:=<-done:if e!=nil{t.Fatalf("arrêt pendant backoff doit rendre nil, reçu %v",e)}
 case <-time.After(2*time.Second):t.Fatal("serveReady n'a pas répondu à l'annulation")
 }
}

// 2+3+4+5. L'adresse apparaît après le démarrage, disparaît en cours de route, réapparaît.
func TestServeReadyAddressAppearLossReappear(t *testing.T){
 p:=genPKI(t);f:=useFakeAddrs(t);setNetWaitTimings(t)
 port:=freePort(t);addr:="127.0.0.1:"+strconv.Itoa(port)
 ctx,cancel:=context.WithCancel(context.Background())
 defer cancel()
 done:=make(chan error,1)
 go func(){done<-serveReady(ctx,p.writeConfig(t,addr),func(){},func(){})}()
 time.Sleep(150*time.Millisecond)
 f.set(ipAddr("127.0.0.1")) // l'adresse arrive après le démarrage
 waitBound(t,port,true)
 f.set() // perte effective de l'adresse (changement d'interface / DHCP)
 waitBound(t,port,false)
 f.set(ipAddr("127.0.0.1")) // réapparition
 waitBound(t,port,true)
 cancel()
 if e:=<-done;e!=nil{t.Fatalf("exit: %v",e)}
 waitBound(t,port,false) // pas de listener résiduel
}

// 7. Port déjà occupé : pas de retour immédiat, temporisation bornée, arrêt propre.
func TestServeReadyPortOccupied(t *testing.T){
 p:=genPKI(t);f:=useFakeAddrs(t);f.set(ipAddr("127.0.0.1"));setNetWaitTimings(t)
 port:=freePort(t)
 blocker,e:=net.Listen("tcp","127.0.0.1:"+strconv.Itoa(port));if e!=nil{t.Fatal(e)}
 defer blocker.Close()
 ctx,cancel:=context.WithCancel(context.Background())
 done:=make(chan error,1)
 go func(){done<-serveReady(ctx,p.writeConfig(t,"127.0.0.1:"+strconv.Itoa(port)),func(){},func(){})}()
 select{
 case e:=<-done:t.Fatalf("port occupé: retour prématuré %v",e)
 case <-time.After(300*time.Millisecond):
 }
 cancel()
 if e:=<-done;e!=nil{t.Fatalf("arrêt: %v",e)}
}

// Erreur permanente de configuration : retour immédiat avec erreur (distinct de l'attente réseau).
func TestServeReadyPermanentConfigError(t *testing.T){
 p:=genPKI(t)
 if e:=serveReady(context.Background(),p.writeConfig(t,"0.0.0.0:18999"),func(){},func(){});e==nil{
  t.Fatal("0.0.0.0 doit être rejeté immédiatement (jamais d'écoute générale)")
 }
 if e:=serveReady(context.Background(),p.writeConfig(t,"pas-une-adresse"),func(){},func(){});e==nil{
  t.Fatal("Listen invalide doit être rejeté immédiatement")
 }
}

// 9. Arrêt pendant une requête en cours (simule une inférence longue).
func TestServeListenerShutdownDuringRequest(t *testing.T){
 p:=genPKI(t);setNetWaitTimings(t)
 lis,e:=net.Listen("tcp","127.0.0.1:0");if e!=nil{t.Fatal(e)}
 port:=lis.Addr().(*net.TCPAddr).Port
 cert,e:=tls.LoadX509KeyPair(p.srvCert,p.srvKey);if e!=nil{t.Fatal(e)}
 srv:=&http.Server{Handler:http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){<-r.Context().Done()}),TLSConfig:&tls.Config{Certificates:[]tls.Certificate{cert}}}
 ctx,cancel:=context.WithCancel(context.Background())
 done:=make(chan error,1)
 go func(){done<-serveListener(ctx,srv,config{},lis,net.ParseIP("127.0.0.1"),50*time.Millisecond,func(){},func(){})}()
 c,e:=net.Dial("tcp","127.0.0.1:"+strconv.Itoa(port));if e!=nil{t.Fatal(e)}
 c.Write([]byte("GET /v1/node HTTP/1.1\r\nHost: x\r\n\r\n"))
 time.Sleep(200*time.Millisecond)
 cancel()
 select{
 case e:=<-done:if e!=nil{t.Fatalf("shutdown pendant requête: %v",e)}
 case <-time.After(8*time.Second):t.Fatal("serveListener bloqué à l'arrêt pendant une requête")
 }
 c.Close()
}

// 10. Absence de fuite de goroutines après un cycle complet.
func TestServeReadyNoGoroutineLeak(t *testing.T){
 p:=genPKI(t);f:=useFakeAddrs(t);f.set(ipAddr("127.0.0.1"));setNetWaitTimings(t)
 port:=freePort(t)
 runtime.GC();time.Sleep(100*time.Millisecond)
 before:=runtime.NumGoroutine()
 ctx,cancel:=context.WithCancel(context.Background())
 done:=make(chan error,1)
 go func(){done<-serveReady(ctx,p.writeConfig(t,"127.0.0.1:"+strconv.Itoa(port)),func(){},func(){})}()
 waitBound(t,port,true)
 cancel()
 if e:=<-done;e!=nil{t.Fatalf("exit: %v",e)}
 time.Sleep(300*time.Millisecond);runtime.GC();time.Sleep(100*time.Millisecond)
 if after:=runtime.NumGoroutine();after>before+2{t.Fatalf("fuite de goroutines: avant=%d après=%d",before,after)}
}

// 11+12. mTLS : refus des certificats inconnus, expirés et absents ; 401 sans TLS.
func TestServeListenerMTLS(t *testing.T){
 p:=genPKI(t);setNetWaitTimings(t)
 lis,e:=net.Listen("tcp","127.0.0.1:0");if e!=nil{t.Fatal(e)}
 port:=lis.Addr().(*net.TCPAddr).Port
 s,c,e:=buildServer(p.writeConfig(t,"127.0.0.1:"+strconv.Itoa(port)));if e!=nil{t.Fatal(e)}
 cert,e:=tls.LoadX509KeyPair(c.Cert,c.Key);if e!=nil{t.Fatal(e)}
 s.TLSConfig.Certificates=[]tls.Certificate{cert}
 ctx,cancel:=context.WithCancel(context.Background());defer cancel()
 done:=make(chan error,1)
 go func(){done<-serveListener(ctx,s,c,lis,net.ParseIP("127.0.0.1"),50*time.Millisecond,func(){},func(){})}()
 waitBound(t,port,true)
 caPEM,_:=os.ReadFile(p.caPath)
 roots:=x509.NewCertPool();roots.AppendCertsFromPEM(caPEM)
 dial:=func(certFile,keyFile string)(int,error){
  var certs []tls.Certificate
  if certFile!=""{
   cc,e:=tls.LoadX509KeyPair(certFile,keyFile);if e!=nil{return 0,e}
   certs=[]tls.Certificate{cc}
  }
  conn,e:=tls.Dial("tcp","127.0.0.1:"+strconv.Itoa(port),&tls.Config{RootCAs:roots,Certificates:certs,MinVersion:tls.VersionTLS13})
  if e!=nil{return 0,e}
  defer conn.Close()
  conn.SetDeadline(time.Now().Add(3*time.Second))
  if _,e:=conn.Write([]byte("GET /healthz HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n"));e!=nil{return 0,e}
  buf:=make([]byte,512);n,_:=conn.Read(buf)
  s:=string(buf[:n])
  i:=strings.IndexByte(s,' ');if i<0{return 0,fmt.Errorf("réponse HTTP illisible: %q",s)}
  var code int
  if _,e:=fmt.Sscanf(s[i+1:],"%d",&code);e!=nil{return 0,e}
  return code,nil
 }
 if _,e:=dial("","");e==nil{t.Fatal("client sans certificat: la négociation TLS doit échouer")}
 if _,e:=dial(p.foreignCert,p.foreignKey);e==nil{t.Fatal("certificat d CA inconnue: doit être refusé")}
 if _,e:=dial(p.expiredCert,p.cliKey);e==nil{t.Fatal("certificat expiré: doit être refusé")}
 code,e:=dial(p.cliCert,p.cliKey);if e!=nil{t.Fatalf("client valide refusé: %v",e)}
 if code!=503{t.Fatalf("attendu 503 (Ollama arrêté, route atteinte), reçu %d",code)}
 cancel();<-done
}

// 401 explicite quand la requête n'est pas TLS (r.TLS==nil).
func TestNoCert401(t *testing.T){
 calls:=[]string{}
 w:=perform(fakeAgent(&calls),"GET","/v1/node","",false)
 if w.Code!=401{t.Fatalf("attendu 401, reçu %d",w.Code)}
}
