package main

import (
 "context"
 "strings"
 "testing"
 "time"
)
func TestEngineEnv(t *testing.T){
 env:=engineEnv([]string{"Path=x","ollama_host=0.0.0.0:11434","OLLAMA_MODELS=old","ollama_no_cloud=0"},"models")
 got:=strings.Join(env,";")
 want:="Path=x;OLLAMA_HOST=127.0.0.1:11434;OLLAMA_MODELS=models;OLLAMA_NO_CLOUD=1"
 if got!=want{t.Fatalf("env: %q",got)}
}
func TestEngineRejectRelativePaths(t *testing.T){
 if validateEngine(&engineConfig{Executable:"ollama.exe",ModelsDir:"models"})==nil{t.Fatal("relative paths accepted")}
 if validateEngine(nil)!=nil{t.Fatal("optional engine rejected")}
}
func TestEngineWaitCancellation(t *testing.T){
 ctx,cancel:=context.WithCancel(context.Background());cancel()
 if waitEngine(ctx,time.Minute){t.Fatal("cancelled wait succeeded")}
}
