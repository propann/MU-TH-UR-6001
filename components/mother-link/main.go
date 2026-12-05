// Mother Link : transport local authentifié, sans shell ni gestion de modèles.
package main

import (
 "bytes"
 "context"
 "crypto/tls"
 "crypto/sha256"
 "encoding/pem"
 "crypto/x509"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "log"
 "net"
 "net/http"
 "os"
 "regexp"
 "runtime"
 "strings"
 "sync"
 "sync/atomic"
 "time"
)

const upstream = "http://127.0.0.1:11434"
const maxBody = 16 << 20

type config struct {
 NodeID string
 Listen string
 Cert string
 Key string
 ClientCA string
 TelemetryCA string
 QuantClientCert string // RC5 opt-in, dedicated identity
 Models map[string]string
 Engine *engineConfig
}
type model struct {
 Name string `json:"name"`
 Model string `json:"model"`
 Digest string `json:"digest"`
 RemoteHost string `json:"remote_host"`
 RemoteModel string `json:"remote_model"`
}
type agent struct {
 nodeID string
 allowed map[string]string
 client *http.Client
 slot chan struct{}
 telemetryOnly map[[32]byte]bool
 quant *quantService
}
var digestPattern = regexp.MustCompile("^(sha256:)?[a-fA-F0-9]{64}$")
var namePattern = regexp.MustCompile("^[a-zA-Z0-9._:/-]{1,180}$")

var nodeIDPattern=regexp.MustCompile("^[a-z0-9][a-z0-9-]{0,62}$")
func validConfig(c config) error {
 if c.NodeID!=""&&!nodeIDPattern.MatchString(c.NodeID){return errors.New("NodeID invalide")}
 if c.Engine!=nil{if !engineSupported(){return errors.New("Supervision Ollama réservée à Windows")};if e:=validateEngine(c.Engine);e!=nil{return e}}
 host,port,err:=net.SplitHostPort(c.Listen)
 if err!=nil || net.ParseIP(host)==nil || net.ParseIP(host).IsUnspecified() || port=="" {return errors.New("Listen : adresse IP explicite requise")}
 if c.Cert=="" || c.Key=="" || c.ClientCA=="" || len(c.Models)<1 || len(c.Models)>32 {return errors.New("Certificats et catalogue requis")}
 for n,d:=range c.Models {
  if !namePattern.MatchString(n)|| strings.Contains(strings.ToLower(n),"cloud")||!digestPattern.MatchString(d){return errors.New("Modèle ou digest invalide")}
 }
 return nil
}
func (a *agent) request(ctx context.Context,method,path string,body []byte)(*http.Response,error){
 r,e:=http.NewRequestWithContext(ctx,method,upstream+path,bytes.NewReader(body));if e!=nil{return nil,e}
 if body!=nil {r.Header.Set("Content-Type","application/json")}
 return a.client.Do(r)
}
func (a *agent) inventory(ctx context.Context,path string)([]json.RawMessage,error){
 r,e:=a.request(ctx,"GET",path,nil);if e!=nil{return nil,e};defer r.Body.Close()
 if r.StatusCode!=200{return nil,errors.New("moteur indisponible")}
 var data struct{Models []json.RawMessage}
 if e=json.NewDecoder(io.LimitReader(r.Body,2<<20)).Decode(&data);e!=nil{return nil,e}
 if data.Models==nil{return nil,errors.New("inventaire invalide")}
 out:=make([]json.RawMessage,0)
 for _,raw:=range data.Models{
  var m model
  if json.Unmarshal(raw,&m)!=nil{continue}
  n:=m.Name;if n==""{n=m.Model}
  d,ok:=a.allowed[n]
  if ok && strings.EqualFold(strings.TrimPrefix(d,"sha256:"),strings.TrimPrefix(m.Digest,"sha256:")) && m.RemoteHost=="" && m.RemoteModel==""{out=append(out,raw)}
 }
 return out,nil
}
func (a *agent) verified(ctx context.Context,name string)bool{
 rows,e:=a.inventory(ctx,"/api/tags");if e!=nil{return false}
 for _,raw:=range rows{var m model;if json.Unmarshal(raw,&m)==nil&&(m.Name==name||(m.Name==""&&m.Model==name)){return true}}
 return false
}
func fail(w http.ResponseWriter,status int,msg string){w.Header().Set("Content-Type","application/json");w.WriteHeader(status);_ = json.NewEncoder(w).Encode(map[string]string{"error":msg})}
func (a *agent) ServeHTTP(w http.ResponseWriter,r *http.Request){
 // Sans certificat client valide, la négociation TLS échoue en amont (pas de réponse HTTP) ;
 // ce 401 ne couvre que le cas r.TLS==nil (requête non TLS).
 if r.TLS==nil || len(r.TLS.VerifiedChains)==0{fail(w,401,"certificat client requis");return}
 if a.quant!=nil && len(r.TLS.PeerCertificates)>0 && sha256.Sum256(r.TLS.PeerCertificates[0].Raw)==a.quant.identity {a.quant.serve(w,r);return}
 if strings.HasPrefix(r.URL.Path,"/v1/quant/")||r.URL.Path=="/v1/services"{fail(w,403,"identité Quant dédiée requise");return}
 if len(r.TLS.PeerCertificates)>0 && a.telemetryOnly[sha256.Sum256(r.TLS.PeerCertificates[0].Raw)] && r.URL.Path!="/v1/gpu" && r.URL.Path!="/v1/inventory"{fail(w,403,"identité télémétrie uniquement");return}
 if r.URL.RawQuery!=""{fail(w,400,"query non autorisée");return}
 ctx,cancel:=context.WithTimeout(r.Context(),4*time.Minute);defer cancel()
 switch r.URL.Path {
 case "/v1/node":
  if r.Method!="GET"{fail(w,405,"méthode refusée");return}
  probe,stop:=context.WithTimeout(ctx,5*time.Second);defer stop()
  rows,e:=a.inventory(probe,"/api/tags")
  state:="online";if e!=nil{state="degraded";rows=nil}else if len(a.slot)>0{state="busy"}
  w.Header().Set("Content-Type","application/json")
  _=json.NewEncoder(w).Encode(map[string]any{"protocol":1,"nodeId":a.nodeID,"os":runtime.GOOS,"arch":runtime.GOARCH,"logicalCPU":runtime.NumCPU(),"state":state,"models":rows,"capacity":1,"active":len(a.slot)})
 case "/v1/inventory":
  if r.Method!="GET"{fail(w,405,"méthode refusée");return}
  probe,stop:=context.WithTimeout(ctx,5*time.Second);defer stop()
  snapshot:=a.readInventory(probe)
  w.Header().Set("Content-Type","application/json")
  _=json.NewEncoder(w).Encode(snapshot)
 case "/v1/gpu":
  if r.Method!="GET"{fail(w,405,"méthode refusée");return}
  w.Header().Set("Content-Type","application/json")
  rows:=readGPU(ctx);state:="available";if len(rows)==0{state="unavailable"}
  _=json.NewEncoder(w).Encode(map[string]any{"nodeId":a.nodeID,"state":state,"gpus":rows,"observedAt":time.Now().UTC()})
 case "/healthz","/api/tags","/api/ps":
  if r.Method!="GET"{fail(w,405,"méthode refusée");return}
  path:=r.URL.Path;if path=="/healthz"{path="/api/tags"}
  probe,stop:=context.WithTimeout(ctx,5*time.Second);defer stop()
  rows,e:=a.inventory(probe,path);if e!=nil{fail(w,503,"Ollama indisponible");return}
  w.Header().Set("Content-Type","application/json")
  if r.URL.Path=="/healthz"{_ = json.NewEncoder(w).Encode(map[string]any{"online":true,"authorizedModels":len(rows)});return}
  _ = json.NewEncoder(w).Encode(map[string]any{"models":rows})
 case "/api/show","/api/chat","/api/generate":
  if r.Method!="POST"{fail(w,405,"méthode refusée");return}
  raw,e:=io.ReadAll(http.MaxBytesReader(w,r.Body,maxBody));if e!=nil{fail(w,413,"corps trop grand ou illisible");return}
  var body map[string]json.RawMessage
  if json.Unmarshal(raw,&body)!=nil||body==nil{fail(w,400,"JSON invalide");return}
  var name string
  if json.Unmarshal(body["model"],&name)!=nil||a.allowed[name]==""{fail(w,403,"modèle non autorisé");return}
  // Pas d'URL, de modèle distant ni d'option d'amont arbitraire.
  keys:=map[string]bool{"model":true}
  if r.URL.Path=="/api/show"{keys["verbose"]=true}else{
   for _,k:=range []string{"messages","prompt","system","template","context","stream","think","format","options","keep_alive","tools","images","suffix","raw"}{keys[k]=true}
  }
  for k:=range body{if !keys[k]{fail(w,400,"champ non autorisé");return}}
  if r.URL.Path!="/api/show"{
   select{case a.slot<-struct{}{}:defer func(){<-a.slot}();default:fail(w,429,"nœud occupé");return}
  }
  probe,stop:=context.WithTimeout(ctx,5*time.Second)
  verified:=a.verified(probe,name);stop()
  if !verified{fail(w,503,"empreinte modèle non confirmée");return}
  // Canonicalisation JSON : pas de clés dupliquées interprétées différemment en amont.
  raw,e=json.Marshal(body);if e!=nil{fail(w,400,"JSON invalide");return}
  response,e:=a.request(ctx,"POST",r.URL.Path,raw);if e!=nil{fail(w,502,"moteur indisponible");return};defer response.Body.Close()
  w.Header().Set("Content-Type",response.Header.Get("Content-Type"));w.WriteHeader(response.StatusCode)
  buf:=make([]byte,16<<10)
  for{n,e:=response.Body.Read(buf);if n>0{if _,we:=w.Write(buf[:n]);we!=nil{return};if f,ok:=w.(http.Flusher);ok{f.Flush()}};if e!=nil{return}}
 default:fail(w,404,"route refusée")
 }
}
func buildServer(path string)(*http.Server,config,error){
 var c config
 if path==""{return nil,c,errors.New("-config requis")}
 raw,e:=os.ReadFile(path);if e!=nil{return nil,c,e}
 dec:=json.NewDecoder(bytes.NewReader(raw));dec.DisallowUnknownFields()
 if e=dec.Decode(&c);e!=nil{return nil,c,e};if e=validConfig(c);e!=nil{return nil,c,e}
 ca,e:=os.ReadFile(c.ClientCA);if e!=nil{return nil,c,e}
 roots:=x509.NewCertPool();if !roots.AppendCertsFromPEM(ca){return nil,c,errors.New("CA client invalide")}
 restricted:=map[[32]byte]bool{}
 if c.TelemetryCA!=""{
  raw,e:=os.ReadFile(c.TelemetryCA);if e!=nil{return nil,c,e}
  block,rest:=pem.Decode(raw)
  if block==nil||block.Type!="CERTIFICATE"||len(bytes.TrimSpace(rest))!=0{return nil,c,errors.New("Certificat télémétrie unique requis")}
  leaf,e:=x509.ParseCertificate(block.Bytes);if e!=nil{return nil,c,e}
  if leaf.IsCA||!roots.AppendCertsFromPEM(raw){return nil,c,errors.New("Certificat télémétrie invalide")}
  restricted[sha256.Sum256(leaf.Raw)]=true
 }
 var quant *quantService
 if c.QuantClientCert!=""{
  quant,e=loadQuantService(c.QuantClientCert,roots);if e!=nil{return nil,c,e}
  if restricted[quant.identity]{return nil,c,errors.New("identités Quant et télémétrie doivent être distinctes")}
  // Reject any certificate already trusted as an inference identity.
  leaf:=quant.leaf
  inferenceRoots:=x509.NewCertPool();inferenceRoots.AppendCertsFromPEM(ca)
  if _,err:=leaf.Verify(x509.VerifyOptions{Roots:inferenceRoots,KeyUsages:[]x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}});err==nil{return nil,c,errors.New("identité Quant déjà autorisée pour inférence")}
 }
 a:=&agent{quant:quant,telemetryOnly:restricted,nodeID:c.NodeID,allowed:c.Models,slot:make(chan struct{},1),client:&http.Client{Transport:&http.Transport{Proxy:nil,DialContext:(&net.Dialer{Timeout:3*time.Second}).DialContext,ResponseHeaderTimeout:4*time.Minute},CheckRedirect:func(*http.Request,[]*http.Request)error{return http.ErrUseLastResponse}}}
 s:=&http.Server{Addr:c.Listen,Handler:a,ReadHeaderTimeout:5*time.Second,ReadTimeout:20*time.Second,IdleTimeout:30*time.Second,MaxHeaderBytes:16<<10,TLSConfig:&tls.Config{MinVersion:tls.VersionTLS13,ClientAuth:tls.RequireAndVerifyClientCert,ClientCAs:roots}}
 return s,c,nil
}
func serve(ctx context.Context,path string)error{
 return serveReady(ctx,path,func(){},func(){})
}

// errAddressLost signale que l'adresse d'écoute a disparu en cours de route (changement DHCP, câble retiré).
var errAddressLost=errors.New("adresse d'écoute retirée")
var addrPollInterval=2*time.Second
var addrMaxBackoff=30*time.Second

// Indirections atomiques : les tests les remplacent pendant que des goroutines
// de surveillance (watcher d'adresse) peuvent encore lire -> aucune data race.
var interfaceAddrs atomic.Value // stocke func() ([]net.Addr, error)
var addrPollNs, addrMaxNs atomic.Int64

func init() {
 addrPollNs.Store(int64(addrPollInterval))
 addrMaxNs.Store(int64(addrMaxBackoff))
}

func currentInterfaceAddrs() func() ([]net.Addr, error) {
 if fn, ok := interfaceAddrs.Load().(func() ([]net.Addr, error)); ok && fn != nil {
  return fn
 }
 return net.InterfaceAddrs
}
func pollInterval() time.Duration { return time.Duration(addrPollNs.Load()) }
func maxBackoff() time.Duration   { return time.Duration(addrMaxNs.Load()) }

func localHasAddress(ip net.IP)bool{
 if ip==nil{return false}
 addrs,e:=currentInterfaceAddrs()();if e!=nil{return false}
 for _,a:=range addrs{
  switch v:=a.(type){
  case *net.IPNet:if v.IP.Equal(ip){return true}
  case *net.IPAddr:if v.IP.Equal(ip){return true}
  }
 }
 return false
}
func sleepCtx(ctx context.Context,d time.Duration)error{
 t:=time.NewTimer(d);defer t.Stop()
 select{case <-ctx.Done():return ctx.Err();case <-t.C:return nil}
}
func nextBackoff(cur,max time.Duration)time.Duration{
 cur*=2;if cur>max{cur=max};return cur
}

// waitForAddress bloque jusqu'à ce que l'adresse d'écoute soit présente sur une interface locale.
// Jamais de repli sur une écoute générale : l'adresse explicite reste requise.
// poll et max sont lus une seule fois par l'appelant (pas de lecture concurrente des globales).
func waitForAddress(ctx context.Context,ip net.IP,poll,max time.Duration)error{
 if localHasAddress(ip){return nil}
 log.Printf("Mother Link : adresse %s absente, état waiting-network",ip)
 backoff:=poll
 for{
  if e:=sleepCtx(ctx,backoff);e!=nil{return e}
  if localHasAddress(ip){log.Printf("Mother Link : adresse %s disponible, reprise du bind",ip);return nil}
  log.Printf("Mother Link : waiting-network pour %s, prochaine vérification dans %s",ip,backoff)
  backoff=nextBackoff(backoff,max)
 }
}
func serveReady(ctx context.Context,path string,ready,stopping func())error{
 s,c,e:=buildServer(path);if e!=nil{return e}
 cert,e:=tls.LoadX509KeyPair(c.Cert,c.Key);if e!=nil{return e}
 s.TLSConfig.Certificates=[]tls.Certificate{cert}
 host,_,_:=net.SplitHostPort(s.Addr);ip:=net.ParseIP(host)
 poll,max:=pollInterval(),maxBackoff()
 for{
  if ctx.Err()!=nil{return nil}
  // Arrêt demandé pendant l'attente réseau : sortie propre (exit 0), aucun crash-loop systemd.
  if e:=waitForAddress(ctx,ip,poll,max);e!=nil{return nil}
  listener,e:=net.Listen("tcp",s.Addr)
  if e!=nil{
   if ctx.Err()!=nil{return nil}
   // Erreur temporaire (adresse pas encore là, port occupé) : temporisation bornée, jamais de boucle tight.
   // Les erreurs permanentes de configuration sont déjà rejetées par validConfig avant cette boucle.
   log.Printf("Mother Link : bind %s impossible (%v), temporisation %s avant nouvelle tentative",s.Addr,e,max)
   if e:=sleepCtx(ctx,max);e!=nil{return nil}
   continue
  }
  e=serveListener(ctx,s,c,listener,ip,poll,ready,stopping)
  _=listener.Close()
  if errors.Is(e,errAddressLost){
   log.Printf("Mother Link : adresse %s perdue (changement réseau), retour en waiting-network",host)
   continue
  }
  return e
 }
}
func serveListener(ctx context.Context,s *http.Server,c config,listener net.Listener,ip net.IP,poll time.Duration,ready,stopping func())error{
 s.BaseContext=func(net.Listener)context.Context{return ctx}
 done:=make(chan struct{});defer close(done)
 stopped:=make(chan struct{})
 engineCtx,engineCancel:=context.WithCancel(ctx);defer engineCancel()
 engineDone:=make(chan struct{})
 if c.Engine!=nil{go func(){defer close(engineDone);superviseEngine(engineCtx,*c.Engine)}()}else{close(engineDone)}
 defer func(){engineCancel();<-engineDone}()
 // Surveillance de la perte de l'adresse : on ferme le listener uniquement, jamais d'écoute générale.
 addressLost:=make(chan struct{});var lostOnce sync.Once
 go func(){
  t:=time.NewTicker(poll);defer t.Stop()
  for{
   select{
   case <-done:return
   case <-ctx.Done():return
   case <-t.C:if !localHasAddress(ip){lostOnce.Do(func(){close(addressLost);_ = listener.Close()})}
   }
  }
 }()
 ready()
 go func(){defer close(stopped);select{case <-ctx.Done(): stopping();stop,cancel:=context.WithTimeout(context.Background(),5*time.Second);defer cancel();if s.Shutdown(stop)!=nil{_ = s.Close()};case <-done:}}()
 log.Print("Mother Link écoute sur ",s.Addr)
 e:=s.ServeTLS(listener,"","")
 select{case <-addressLost:return errAddressLost;default:}
 if errors.Is(e,http.ErrServerClosed){if ctx.Err()!=nil{<-stopped};return nil};return e
}
func main(){handled,e:=commandMain(os.Args[1:]);if !handled{e=platformMain()};if e!=nil{fmt.Fprintln(os.Stderr,e);os.Exit(1)}}
