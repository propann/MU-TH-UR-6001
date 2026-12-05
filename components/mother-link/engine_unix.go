//go:build !windows
package main
import("errors";"os/exec";"syscall")
func connectionRefused(e error)bool{return errors.Is(e,syscall.ECONNREFUSED)}
func configureEngineProcess(cmd *exec.Cmd){}
func engineSupported()bool{return false}
