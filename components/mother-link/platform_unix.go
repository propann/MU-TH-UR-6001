//go:build !windows

package main

import (
 "context"
 "flag"
 "os"
 "os/signal"
 "syscall"
)

func platformMain()error{
 path:=flag.String("config","","Fichier JSON local")
 flag.Parse()
 ctx,stop:=signal.NotifyContext(context.Background(),os.Interrupt,syscall.SIGTERM)
 defer stop()
 return serve(ctx,*path)
}
