//go:build windows
package main
import("errors";"os/exec";"syscall")
func connectionRefused(e error)bool{return errors.Is(e,syscall.Errno(10061))}
func configureEngineProcess(cmd *exec.Cmd){cmd.SysProcAttr=&syscall.SysProcAttr{HideWindow:true,CreationFlags:0x08000000}}
func engineSupported()bool{return true}
