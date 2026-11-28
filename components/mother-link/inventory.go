package main

import (
 "context"
 "encoding/json"
 "time"
)

type inventoryModel struct {
 Name string `json:"name"`
 Size int64 `json:"size"`
 Resident *bool `json:"resident"`
 VRAM *int64 `json:"sizeVram"`
}
type inventorySnapshot struct {
 NodeID string `json:"nodeId"`
 State string `json:"state"`
 Models []inventoryModel `json:"models"`
 ObservedAt time.Time `json:"observedAt"`
}
func (a *agent) readInventory(ctx context.Context) inventorySnapshot {
 s:=inventorySnapshot{NodeID:a.nodeID,State:"unavailable",Models:[]inventoryModel{}}
 defer func(){}()
 tags,e:=a.inventory(ctx,"/api/tags")
 if e!=nil{s.ObservedAt=time.Now().UTC();return s}
 ps,pe:=a.inventory(ctx,"/api/ps")
 s.State="available"
 if pe!=nil{s.State="partial"}
 loaded:=map[string]int64{}
 type row struct {Name string; Model string; Size int64; SizeVRAM int64 `json:"size_vram"`}
 for _,raw:=range ps {var m row;if json.Unmarshal(raw,&m)==nil{if m.Name==""{m.Name=m.Model};if m.SizeVRAM>=0{loaded[m.Name]=m.SizeVRAM}}}
 seen:=map[string]bool{}
 for _,raw:=range tags {
  var m row
  if json.Unmarshal(raw,&m)!=nil||m.Size<0{continue}
  if m.Name==""{m.Name=m.Model}
  if seen[m.Name]||len(s.Models)>=32{continue};seen[m.Name]=true
  v:=inventoryModel{Name:m.Name,Size:m.Size}
  if pe==nil{size,ok:=loaded[m.Name];v.Resident=&ok;if ok{v.VRAM=&size}}
  s.Models=append(s.Models,v)
 }
 s.ObservedAt=time.Now().UTC()
 return s
}
