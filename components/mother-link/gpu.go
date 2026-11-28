package main

import (
 "context"
 "os"
 "os/exec"
 "path/filepath"
 "runtime"
 "strings"
 "strconv"
 "time"
)

// Only fixed driver paths; no shell, PATH lookup or network-controlled arguments.
type gpuStatus struct {
 Name string `json:"name"`
 UsedMiB int64 `json:"usedMiB"`
 TotalMiB int64 `json:"totalMiB"`
 Utilization *float64 `json:"utilization,omitempty"`
 Temperature *float64 `json:"temperature,omitempty"`
 PowerW *float64 `json:"powerW,omitempty"`
}
func gpuNumber(s string)*float64{
 v,e:=strconv.ParseFloat(strings.TrimSpace(s),64);if e!=nil||v<0||v!=v||v>1e9{return nil};return &v
}
func parseGPU(s string)[]gpuStatus{
 out:=make([]gpuStatus,0)
 for _,line:=range strings.Split(s,"\n"){
  c:=strings.Split(line,",");if len(c)!=6{continue}
  used,e:=strconv.ParseInt(strings.TrimSpace(c[1]),10,64);if e!=nil{continue}
  total,e:=strconv.ParseInt(strings.TrimSpace(c[2]),10,64);if e!=nil||total<=0||used<0||used>total{continue}
  name:=strings.TrimSpace(c[0]);if name==""||len(name)>160{continue}
  out=append(out,gpuStatus{name,used,total,gpuNumber(c[3]),gpuNumber(c[4]),gpuNumber(c[5])})
  if len(out)==8{break}
 }
 return out
}
func readGPU(ctx context.Context)[]gpuStatus{
 paths:=[]string{"/usr/bin/nvidia-smi"}
 if runtime.GOOS=="windows"{paths=[]string{filepath.Join(os.Getenv("SystemRoot"),"System32","nvidia-smi.exe"),filepath.Join(os.Getenv("ProgramFiles"),"NVIDIA Corporation","NVSMI","nvidia-smi.exe")}}
 for _,p:=range paths{
  if !filepath.IsAbs(p){continue};if _,e:=os.Stat(p);e!=nil{continue}
  probe,cancel:=context.WithTimeout(ctx,2*time.Second)
  b,e:=exec.CommandContext(probe,p,"--query-gpu=name,memory.used,memory.total,utilization.gpu,temperature.gpu,power.draw","--format=csv,noheader,nounits").Output();cancel()
  if e==nil&&len(b)<=65536{return parseGPU(string(b))}
 }
 return nil
}
