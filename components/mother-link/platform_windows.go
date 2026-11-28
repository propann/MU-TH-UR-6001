//go:build windows

package main

import (
 "context"
 "flag"
 "fmt"
 "os"
 "os/signal"
 "syscall"
 "unsafe"
)

const serviceName="MotherLink"
const (
 serviceWin32OwnProcess=0x10
 serviceStopped=1
 serviceStartPending=2
 serviceStopPending=3
 serviceRunning=4
 serviceAcceptStop=1
 serviceAcceptShutdown=4
 serviceControlStop=1
 serviceControlInterrogate=4
 serviceControlShutdown=5
)
type serviceStatus struct{
 ServiceType,CurrentState,ControlsAccepted,Win32ExitCode,ServiceSpecificExitCode,CheckPoint,WaitHint uint32
}
type serviceEntry struct{Name *uint16; Main uintptr}
var advapi=syscall.NewLazyDLL("advapi32.dll")
var startDispatcher=advapi.NewProc("StartServiceCtrlDispatcherW")
var registerHandler=advapi.NewProc("RegisterServiceCtrlHandlerExW")
var setStatus=advapi.NewProc("SetServiceStatus")
var servicePath string
var serviceResult error

func report(handle uintptr,state,code uint32){
 s:=serviceStatus{ServiceType:serviceWin32OwnProcess,CurrentState:state,Win32ExitCode:code}
 switch state{
 case serviceRunning:s.ControlsAccepted=serviceAcceptStop|serviceAcceptShutdown
 case serviceStartPending,serviceStopPending:s.CheckPoint=1;s.WaitHint=15000
 }
 setStatus.Call(handle,uintptr(unsafe.Pointer(&s)))
}
func serviceMain(argc,argv uintptr)uintptr{
 ctx,cancel:=context.WithCancel(context.Background());defer cancel()
 name,_:=syscall.UTF16PtrFromString(serviceName)
 // The callback only signals cancellation; shutdown occurs in the service goroutine.
 handler:=syscall.NewCallback(func(control,eventType,eventData,context uintptr)uintptr{
  switch control{
  case serviceControlStop,serviceControlShutdown:cancel()
  case serviceControlInterrogate:
  default:return 120
  }
  return 0
 })
 h,_,err:=registerHandler.Call(uintptr(unsafe.Pointer(name)),handler,0)
 if h==0{serviceResult=fmt.Errorf("RegisterServiceCtrlHandlerExW: %w",err);return 0}
 report(h,serviceStartPending,0)
 // The service reports running only once the listener and credentials are ready.
 serviceResult=serveReady(ctx,servicePath,func(){report(h,serviceRunning,0)},func(){report(h,serviceStopPending,0)})
 code:=uint32(0);if serviceResult!=nil{code=1064}
 report(h,serviceStopped,code)
 return 0
}
func platformMain()error{
 path:=flag.String("config","","Fichier JSON local")
 service:=flag.Bool("service",false,"Exécution sous le gestionnaire de services Windows")
 flag.Parse()
 if !*service{
  ctx,stop:=signal.NotifyContext(context.Background(),os.Interrupt);defer stop()
  return serve(ctx,*path)
 }
 servicePath=*path
 name,_:=syscall.UTF16PtrFromString(serviceName)
 table:=[2]serviceEntry{{Name:name,Main:syscall.NewCallback(serviceMain)},{}}
 ok,_,err:=startDispatcher.Call(uintptr(unsafe.Pointer(&table[0])))
 if ok==0{return fmt.Errorf("StartServiceCtrlDispatcherW: %w",err)}
 return serviceResult
}
