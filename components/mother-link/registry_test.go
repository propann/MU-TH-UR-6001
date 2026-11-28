package main
import("context";"net/http";"net/http/httptest";"testing";"crypto/tls";"crypto/x509";"encoding/json";"strings")
func TestNodeIdentityAndHealth(t *testing.T){
 var calls []string;a:=fakeAgent(&calls);a.nodeID="node-002"
 r:=httptest.NewRequest("GET","https://localhost/v1/node",nil)
 r.TLS=&tls.ConnectionState{VerifiedChains:[][]*x509.Certificate{{{}}}}
 w:=httptest.NewRecorder();a.ServeHTTP(w,r)
 var s nodeStatus
 if w.Code!=200||json.Unmarshal(w.Body.Bytes(),&s)!=nil||s.NodeID!="node-002"||s.State!="online"||s.Protocol!=1||len(s.Models)!=1{t.Fatal(w.Code,w.Body.String())}
 a.slot<-struct{}{};w=httptest.NewRecorder();a.ServeHTTP(w,r)
 if !strings.Contains(w.Body.String(),"\"state\":\"busy\""){t.Fatal(w.Body.String())}
}
func TestProbeRejectsWrongIdentity(t *testing.T){
 srv:=httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter,r *http.Request){w.Write([]byte("{\"protocol\":1,\"nodeId\":\"wrong\",\"state\":\"online\",\"capacity\":1}"))}));defer srv.Close()
 s,e:=probeNode(context.Background(),enrolledNode{ID:"node-002",URL:srv.URL},srv.Client())
 if e==nil||s.State!="offline"{t.Fatal(s,e)}
}
func TestRegistryRejectsDuplicates(t *testing.T){
 _,e:=scanNodes(context.Background(),[]enrolledNode{{ID:"a"},{ID:"a"}});if e==nil{t.Fatal("duplicate accepted")}
}
func TestRegistryRejectsPlainHTTP(t *testing.T){
 _,e:=nodeClient(enrolledNode{ID:"a",URL:"http://127.0.0.1:8766"});if e==nil{t.Fatal("plaintext accepted")}
}
