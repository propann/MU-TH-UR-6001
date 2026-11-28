package main
import "testing"
func TestParseGPU(t *testing.T){
 rows:=parseGPU("NVIDIA RTX 3060 Ti, 100, 8192, 0, 48, 15.5\nNVIDIA RTX 4060 Ti, 200, 16380, N/A, 50, N/A\ninvalid, 9000, 8192, 0, 0, 0")
 if len(rows)!=2||rows[0].TotalMiB!=8192||rows[0].PowerW==nil||*rows[0].PowerW!=15.5||rows[1].Utilization!=nil||rows[1].PowerW!=nil{t.Fatalf("unexpected rows: %+v",rows)}
}
