package main

import (
 "context"
 "encoding/json"
 "errors"
 "io"
 "log"
 "net"
 "net/http"
 "os"
 "os/exec"
 "path/filepath"
 "strings"
 "time"
)

// Local operator configuration only; never supplied by a remote request.
type engineConfig struct {
 Executable string
 ModelsDir string
}
func validateEngine(c *engineConfig) error {
 if c==nil{return nil}
 if !filepath.IsAbs(c.Executable)||!filepath.IsAbs(c.ModelsDir){return errors.New("Ollama: chemins absolus requis")}
 if !strings.EqualFold(filepath.Base(c.Executable),"ollama.exe"){return errors.New("Ollama: exécutable attendu ollama.exe")}
 for _,p:=range []string{c.Executable,c.ModelsDir}{if strings.HasPrefix(p,"\\\\"){return errors.New("Ollama: chemins UNC refusés")}}
 f,e:=os.Stat(c.Executable);if e!=nil||!f.Mode().IsRegular(){return errors.New("Ollama: exécutable introuvable")}
 d,e:=os.Stat(c.ModelsDir);if e!=nil||!d.IsDir(){return errors.New("Ollama: répertoire modèles introuvable")}
 return nil
}

// An existing listener, even if unhealthy, is never replaced by this supervisor.
type engineState int
const (engineAbsent engineState=iota;engineReady;engineOccupied)
func probeEngine(ctx context.Context)engineState{
 probe,cancel:=context.WithTimeout(ctx,2*time.Second);defer cancel()
 conn,e:=(&net.Dialer{}).DialContext(probe,"tcp","127.0.0.1:11434")
 if e!=nil{
  if probe.Err()!=nil{return engineOccupied}
  // Only an explicit connection refusal indicates that the port is absent.
  if connectionRefused(e){return engineAbsent}
  return engineOccupied
 }
 conn.Close()
 client:=&http.Client{Transport:&http.Transport{Proxy:nil,DisableKeepAlives:true},CheckRedirect:func(*http.Request,[]*http.Request)error{return http.ErrUseLastResponse}}
 req,e:=http.NewRequestWithContext(probe,"GET",upstream+"/api/tags",nil);if e!=nil{return engineOccupied}
 res,e:=client.Do(req);if e!=nil{return engineOccupied};defer res.Body.Close()
 var data struct{Models []json.RawMessage}
 if res.StatusCode==200&&json.NewDecoder(io.LimitReader(res.Body,2<<20)).Decode(&data)==nil&&data.Models!=nil{return engineReady}
 return engineOccupied
}

func engineEnv(base []string,models string)[]string{
 out:=make([]string,0,len(base)+3)
 for _,v:=range base{
  k,_,_:=strings.Cut(v,"=")
  switch strings.ToUpper(k){case "OLLAMA_HOST","OLLAMA_MODELS","OLLAMA_NO_CLOUD":continue}
  out=append(out,v)
 }
 return append(out,"OLLAMA_HOST=127.0.0.1:11434","OLLAMA_MODELS="+models,"OLLAMA_NO_CLOUD=1")
}
func waitEngine(ctx context.Context,d time.Duration)bool{
 timer:=time.NewTimer(d);defer timer.Stop()
 select{case <-ctx.Done():return false;case <-timer.C:return true}
}
func superviseEngine(ctx context.Context,c engineConfig){
 delay:=5*time.Second
 previous:=engineState(-1)
 for ctx.Err()==nil{
  state:=probeEngine(ctx)
  if state!=previous{log.Printf("Ollama state=%d (0 absent, 1 ready, 2 occupied)",state);previous=state}
  if state!=engineAbsent{if !waitEngine(ctx,5*time.Second){return};continue}
  if ctx.Err()!=nil{return}
  cmd:=exec.CommandContext(ctx,c.Executable,"serve")
  cmd.Dir=filepath.Dir(c.Executable)
  cmd.Env=engineEnv(os.Environ(),c.ModelsDir)
  // No shell, no terminal, no inherited output containing prompts.
  cmd.Stdout=io.Discard;cmd.Stderr=io.Discard
  configureEngineProcess(cmd)
  started:=time.Now()
  if e:=cmd.Start();e!=nil{log.Print("Ollama: démarrage impossible")}else{
   log.Printf("Ollama: processus supervisé PID=%d",cmd.Process.Pid)
   _=cmd.Wait()
   log.Print("Ollama: processus supervisé terminé")
  }
  if ctx.Err()!=nil{return}
  if time.Since(started)>2*time.Minute{delay=5*time.Second}
  if !waitEngine(ctx,delay){return}
  if delay<time.Minute{delay*=2;if delay>time.Minute{delay=time.Minute}}
 }
}
