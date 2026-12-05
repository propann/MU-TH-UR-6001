package main

// RC5: a dedicated read-only business identity, never an inference identity.
import (
 "bytes"
 "crypto/sha256"
 "crypto/x509"
 "encoding/pem"
 "encoding/json"
 "errors"
 "io"
 "net/http"
 "os"
 "time"
)

type quantService struct {
 leaf *x509.Certificate
 identity [32]byte
 client *http.Client
}
func loadQuantService(path string, roots *x509.CertPool) (*quantService,error) {
 raw,e:=os.ReadFile(path);if e!=nil{return nil,e}
 block,rest:=pem.Decode(raw)
 if block==nil||block.Type!="CERTIFICATE"||len(bytes.TrimSpace(rest))!=0{return nil,errors.New("certificat Quant unique requis")}
 leaf,e:=x509.ParseCertificate(block.Bytes)
 if e!=nil||leaf.IsCA||!roots.AppendCertsFromPEM(raw){return nil,errors.New("certificat Quant invalide")}
 return &quantService{leaf:leaf,identity:sha256.Sum256(leaf.Raw),client:&http.Client{Timeout:8*time.Second,Transport:&http.Transport{Proxy:nil},CheckRedirect:func(*http.Request,[]*http.Request)error{return http.ErrUseLastResponse}}},nil
}

func (q *quantService) serve(w http.ResponseWriter,r *http.Request){
 w.Header().Set("Cache-Control","no-store")
 login:=r.URL.Path=="/v1/quant/token/login"
 if (!login&&r.Method!="GET")||(login&&r.Method!="POST"){fail(w,405,"méthode refusée");return}
 if r.URL.RawQuery!=""||r.URL.ForceQuery||r.URL.RawPath!="" {fail(w,400,"query ou encodage refusé");return}
 var route string
 switch r.URL.Path {
 case "/v1/services":
  w.Header().Set("Content-Type","application/json")
  _=json.NewEncoder(w).Encode(map[string]any{"protocol":1,"services":[]string{"quant.ping","quant.show_config","quant.balance","quant.status","quant.count","quant.profit","quant.whitelist"}});return
 case "/v1/quant/token/login":route="token/login"
 case "/v1/quant/ping":route="ping"
 case "/v1/quant/show_config":route="show_config"
 case "/v1/quant/balance":route="balance"
 case "/v1/quant/status":route="status"
 case "/v1/quant/count":route="count"
 case "/v1/quant/profit":route="profit"
 case "/v1/quant/whitelist":route="whitelist"
 default:fail(w,403,"route Quant refusée");return
 }
 req,e:=http.NewRequestWithContext(r.Context(),r.Method,"http://127.0.0.1:8766/api/v1/"+route,nil)
 if e!=nil{fail(w,502,"requête indisponible");return}
 if login {
  token:=r.Header.Get("Authorization")
  if len(token)<7||len(token)>4096||token[:6]!="Basic "{fail(w,401,"authentification Quant requise");return}
  if r.ContentLength!=0 {fail(w,400,"corps interdit");return}
  req.Header.Set("Authorization",token)
 }else if route!="ping" {
  token:=r.Header.Get("Authorization")
  if len(token)<8||len(token)>4096||token[:7]!="Bearer "{fail(w,401,"session Quant requise");return}
  req.Header.Set("Authorization",token)
 }
 res,e:=q.client.Do(req);if e!=nil{fail(w,502,"Quant indisponible");return};defer res.Body.Close()
 if res.StatusCode!=200{switch res.StatusCode{case 401,403:fail(w,res.StatusCode,"session Quant refusée");default:fail(w,502,"Quant indisponible")};return}
 raw,e:=io.ReadAll(io.LimitReader(res.Body,(2<<20)+1))
 if e!=nil||len(raw)>2<<20||!json.Valid(raw){fail(w,502,"réponse Quant invalide");return}
 if login {var result struct{AccessToken string `json:"access_token"`};if json.Unmarshal(raw,&result)!=nil||result.AccessToken==""||len(result.AccessToken)>4096{fail(w,502,"session Quant invalide");return};w.Header().Set("Content-Type","application/json");_=json.NewEncoder(w).Encode(result);return}
 w.Header().Set("Content-Type","application/json");_,_=w.Write(raw)
}
