package main

import (
 "context"
 "crypto/tls"
 "crypto/x509"
 "net/http/httptest"
 "os"
 "path/filepath"
 "testing"
 "time"
)
func TestRealMutualTLS(t *testing.T){
 now:=time.Now()
 sc,sk,_,e:=makeIdentity("node-002","server","127.0.0.1",now);if e!=nil{t.Fatal(e)}
 cc,ck,_,e:=makeIdentity("mother-core","client","",now);if e!=nil{t.Fatal(e)}
 pair,e:=tls.X509KeyPair(sc,sk);if e!=nil{t.Fatal(e)}
 roots:=x509.NewCertPool();if !roots.AppendCertsFromPEM(cc){t.Fatal("client trust")}
 var calls []string;a:=fakeAgent(&calls);a.nodeID="node-002"
 srv:=httptest.NewUnstartedServer(a)
 srv.TLS=&tls.Config{MinVersion:tls.VersionTLS13,Certificates:[]tls.Certificate{pair},ClientAuth:tls.RequireAndVerifyClientCert,ClientCAs:roots}
 srv.StartTLS();defer srv.Close()
 dir:=t.TempDir()
 write:=func(name string,b []byte)string{p:=filepath.Join(dir,name);if e:=os.WriteFile(p,b,0600);e!=nil{t.Fatal(e)};return p}
 n:=enrolledNode{ID:"node-002",URL:srv.URL,ServerCA:write("server.crt",sc),ClientCert:write("client.crt",cc),ClientKey:write("client.key",ck)}
 c,e:=nodeClient(n);if e!=nil{t.Fatal(e)};defer c.CloseIdleConnections()
 s,e:=probeNode(context.Background(),n,c);if e!=nil||s.State!="online"{t.Fatal(s,e)}
 n.ID="node-003";if _,e=probeNode(context.Background(),n,c);e==nil{t.Fatal("wrong node accepted")}
 badCert,badKey,_,e:=makeIdentity("unapproved","client","",now);if e!=nil{t.Fatal(e)}
 n.ID="node-002";n.ClientCert=write("bad.crt",badCert);n.ClientKey=write("bad.key",badKey)
 bad,e:=nodeClient(n);if e!=nil{t.Fatal(e)};defer bad.CloseIdleConnections()
 if _,e=probeNode(context.Background(),n,bad);e==nil{t.Fatal("unapproved client accepted")}
 // The approved client must also reject the wrong server trust anchor.
 n.ServerCA=n.ClientCert;n.ClientCert=filepath.Join(dir,"client.crt");n.ClientKey=filepath.Join(dir,"client.key")
 wrong,e:=nodeClient(n);if e!=nil{t.Fatal(e)};defer wrong.CloseIdleConnections()
 if _,e=probeNode(context.Background(),n,wrong);e==nil{t.Fatal("wrong server trusted")}
}
func TestIdentityNoOverwrite(t *testing.T){
 dir:=filepath.Join(t.TempDir(),"identity")
 args:=[]string{"-id","mother-core","-role","client","-out",dir}
 if e:=identityCommand(args);e!=nil{t.Fatal(e)}
 if e:=identityCommand(args);e==nil{t.Fatal("existing directory overwritten")}
}
