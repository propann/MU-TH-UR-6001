package main

import (
 "context"
 "encoding/json"
 "errors"
 "flag"
 "fmt"
 "io"
 "net"
 "net/http"
 "net/url"
 "os"
 "path/filepath"
 "time"
)

type telemetrySnapshot struct {
 NodeID string `json:"nodeId"`
 State string `json:"state"`
 GPUs []gpuStatus `json:"gpus"`
 ObservedAt time.Time `json:"observedAt"`
 Inventory *inventorySnapshot `json:"inventory,omitempty"`
}

func fetchTelemetry(ctx context.Context,n enrolledNode)(telemetrySnapshot,error){
 var s telemetrySnapshot
 c,e:=nodeClient(n);if e!=nil{return s,fmt.Errorf("configuration TLS: %w",e)};defer c.CloseIdleConnections()
 req,e:=http.NewRequestWithContext(ctx,"GET",n.URL+"/v1/gpu",nil);if e!=nil{return s,e}
 r,e:=c.Do(req);if e!=nil{return s,fmt.Errorf("connexion TLS: %w",e)};defer r.Body.Close()
 if r.StatusCode!=200{return s,fmt.Errorf("télémétrie HTTP %d",r.StatusCode)}
 raw,e:=io.ReadAll(io.LimitReader(r.Body,65537));if e!=nil{return s,e};if len(raw)>65536{return s,errors.New("réponse trop grande")}
 if e=json.Unmarshal(raw,&s);e!=nil{return s,fmt.Errorf("réponse JSON: %w",e)}
 if s.NodeID!=n.ID||len(s.GPUs)>8||(s.State!="available"&&s.State!="unavailable"){return s,errors.New("identité ou télémétrie invalide")}
 age:=time.Since(s.ObservedAt);if age>30*time.Second||age< -30*time.Second{return s,errors.New("horodatage distant invalide")}
 if s.State=="available"&&len(s.GPUs)==0{return s,errors.New("GPU manquant")}
 return s,nil
}

func telemetryCommand(args []string)error{
 fs:=flag.NewFlagSet("telemetry",flag.ContinueOnError)
 dir:=fs.String("dir","","Répertoire local d'appairage")
 if e:=fs.Parse(args);e!=nil{return e}
 if fs.NArg()!=0||*dir==""||!filepath.IsAbs(*dir){return errors.New("répertoire absolu requis")}
 f,e:=os.Open(filepath.Join(*dir,"peer.json"));if e!=nil{return e};defer f.Close()
 raw,e:=io.ReadAll(io.LimitReader(f,8193));if e!=nil{return e};if len(raw)>8192{return errors.New("configuration trop grande")}
 var p struct{NodeID string `json:"nodeId"`;URL string `json:"url"`}
 if e=json.Unmarshal(raw,&p);e!=nil{return e}
 u,e:=url.Parse(p.URL);if e!=nil||net.ParseIP(u.Hostname())==nil{return errors.New("IP explicite requise")}
 n:=enrolledNode{ID:p.NodeID,URL:p.URL,ServerCA:filepath.Join(*dir,"peer.crt"),ClientCert:filepath.Join(*dir,"identity","identity.crt"),ClientKey:filepath.Join(*dir,"identity","identity.key")}
 ctx,cancel:=context.WithTimeout(context.Background(),7*time.Second);defer cancel()
 s,e:=fetchTelemetry(ctx,n);if e!=nil{return e}
 // Older peers remain usable for GPU telemetry even without inventory support.
 if inv,err:=fetchInventory(ctx,n);err==nil{s.Inventory=&inv}
 return json.NewEncoder(os.Stdout).Encode(s)
}

func fetchInventory(ctx context.Context,n enrolledNode)(inventorySnapshot,error){
 var s inventorySnapshot
 c,e:=nodeClient(n);if e!=nil{return s,e};defer c.CloseIdleConnections()
 req,e:=http.NewRequestWithContext(ctx,"GET",n.URL+"/v1/inventory",nil);if e!=nil{return s,e}
 r,e:=c.Do(req);if e!=nil{return s,e};defer r.Body.Close()
 if r.StatusCode!=200{return s,fmt.Errorf("inventory HTTP %d",r.StatusCode)}
 raw,e:=io.ReadAll(io.LimitReader(r.Body,65537));if e!=nil{return s,e};if len(raw)>65536{return s,errors.New("inventaire trop grand")}
 if e=json.Unmarshal(raw,&s);e!=nil{return s,e}
 age:=time.Since(s.ObservedAt)
 if s.NodeID!=n.ID||len(s.Models)>32||age>30*time.Second||age< -30*time.Second||(s.State!="available"&&s.State!="partial"&&s.State!="unavailable"){return s,errors.New("inventaire invalide")}
 for _,m:=range s.Models{if !namePattern.MatchString(m.Name)||m.Size<0||(m.VRAM!=nil&&*m.VRAM<0){return s,errors.New("modèle invalide")}}
 return s,nil
}
