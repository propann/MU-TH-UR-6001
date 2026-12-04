package main
import (
 "context"
 "crypto/tls"
 "crypto/x509"
 "errors"
 "io"
 "net"
 "net/http"
 "net/http/httptest"
 "strings"
 "testing"
 "time"
)
type transport func(*http.Request)(*http.Response,error)
func (f transport) RoundTrip(r *http.Request)(*http.Response,error){return f(r)}
const digest="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
func fakeAgent(calls *[]string)*agent{
 return &agent{allowed:map[string]string{"test:8b":digest},slot:make(chan struct{},1),client:&http.Client{Transport:transport(func(r *http.Request)(*http.Response,error){
 *calls=append(*calls,r.URL.Path)
 body:="{\"message\":{\"content\":\"ok\"}}\n"
 if r.URL.Path=="/api/tags"{body="{\"models\":[{\"name\":\"test:8b\",\"digest\":\""+digest+"\"},{\"name\":\"other:8b\",\"digest\":\""+digest+"\"}]}"}
 return &http.Response{StatusCode:200,Header:http.Header{"Content-Type":[]string{"application/json"}},Body:io.NopCloser(strings.NewReader(body))},nil
 })}}
}
func perform(a *agent,method,path,body string,auth bool)*httptest.ResponseRecorder{
 r:=httptest.NewRequest(method,"https://localhost"+path,strings.NewReader(body))
 if auth{r.TLS=&tls.ConnectionState{VerifiedChains:[][]*x509.Certificate{{&x509.Certificate{}}}}}else{r.TLS=nil}
 w:=httptest.NewRecorder();a.ServeHTTP(w,r);return w
}
func TestGuard(t *testing.T){
 var calls []string;a:=fakeAgent(&calls)
 for _,x:=range []struct{method,path,body string;auth bool;status int}{
 {"GET","/healthz","",false,401},
 {"POST","/api/delete","{}",true,404},
 {"POST","/api/pull","{}",true,404},
 {"GET","/api/chat","",true,405},
 {"POST","/api/chat","{\"model\":\"other:8b\"}",true,403},
 {"POST","/api/chat","{\"model\":\"test:8b\",\"remote_host\":\"http://example.org\"}",true,400},
 {"GET","/api/tags?x=1","",true,400},
 }{if w:=perform(a,x.method,x.path,x.body,x.auth);w.Code!=x.status{t.Fatalf("%s: %d != %d",x.path,w.Code,x.status)}}
 if len(calls)!=0{t.Fatal("un refus a atteint Ollama")}
}
func TestInventoryAndChat(t *testing.T){
 var calls []string;a:=fakeAgent(&calls)
 w:=perform(a,"GET","/api/tags","",true)
 if w.Code!=200||strings.Contains(w.Body.String(),"other:8b"){t.Fatal(w.Body.String())}
 w=perform(a,"POST","/api/chat","{\"model\":\"test:8b\",\"messages\":[]}",true)
 if w.Code!=200||!strings.Contains(w.Body.String(),"ok"){t.Fatal(w.Body.String())}
 if strings.Join(calls,",")!="/api/tags,/api/tags,/api/chat"{t.Fatal(calls)}
 a.allowed["test:8b"]=strings.Repeat("b",64)
 if w=perform(a,"POST","/api/chat","{\"model\":\"test:8b\"}",true);w.Code!=503{t.Fatal(w.Code)}
}
func TestBusy(t *testing.T){
 var calls []string;a:=fakeAgent(&calls);a.slot<-struct{}{}
 if w:=perform(a,"POST","/api/generate","{\"model\":\"test:8b\"}",true);w.Code!=429{t.Fatal(w.Code)}
 if len(calls)!=0{t.Fatal(calls)}
}
func TestConfig(t *testing.T){
 c:=config{Listen:"192.168.2.128:8766",Cert:"cert",Key:"key",ClientCA:"ca",Models:map[string]string{"test:8b":digest}}
 if e:=validConfig(c);e!=nil{t.Fatal(e)}
 c.Listen="0.0.0.0:8766";if validConfig(c)==nil{t.Fatal("wildcard accepté")}
}

func TestLocalHasAddress(t *testing.T){
 if !localHasAddress(net.ParseIP("127.0.0.1")){t.Fatal("127.0.0.1 doit être une adresse locale")}
 if localHasAddress(net.ParseIP("203.0.113.1")){t.Fatal("203.0.113.1 ne doit pas être locale")}
 if localHasAddress(nil){t.Fatal("nil ne doit pas être local")}
}
func TestNextBackoff(t *testing.T){
 oldPoll,oldMax:=addrPollInterval,addrMaxBackoff
 addrPollInterval=time.Second;addrMaxBackoff=8*time.Second
 defer func(){addrPollInterval,addrMaxBackoff=oldPoll,oldMax}()
 cur:=time.Second
 for _,want:=range []time.Duration{2*time.Second,4*time.Second,8*time.Second,8*time.Second}{
  cur=nextBackoff(cur)
  if cur!=want{t.Fatalf("backoff: attendu %s, reçu %s",want,cur)}
 }
}
func TestWaitForAddressImmediate(t *testing.T){
 if e:=waitForAddress(context.Background(),net.ParseIP("127.0.0.1"));e!=nil{t.Fatalf("adresse locale: %v",e)}
}
func TestWaitForAddressCancel(t *testing.T){
 old:=addrPollInterval;addrPollInterval=10*time.Millisecond;defer func(){addrPollInterval=old}()
 ctx,cancel:=context.WithCancel(context.Background())
 go func(){time.Sleep(50*time.Millisecond);cancel()}()
 if e:=waitForAddress(ctx,net.ParseIP("203.0.113.1"));!errors.Is(e,context.Canceled){
  t.Fatalf("attendu context.Canceled, reçu %v",e)
 }
}
