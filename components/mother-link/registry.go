package main

import (
 "context"
 "crypto/tls"
 "crypto/x509"
 "encoding/json"
 "errors"
 "fmt"
 "io"
 "net/http"
 "net/url"
 "os"
 "sync"
 "time"
)

// Explicit enrollment only. Network responses cannot alter this registry.
type enrolledNode struct {
 ID string
 URL string
 ServerCA string
 ClientCert string
 ClientKey string
}
type nodeStatus struct {
 Protocol int
 NodeID string
 OS string
 Arch string
 LogicalCPU int
 State string
 Capacity int
 Active int
 Models []model
}
func nodeClient(n enrolledNode)(*http.Client,error){
 u,e:=url.Parse(n.URL)
 if e!=nil||u.Scheme!="https"||u.Hostname()==""||u.Port()==""||u.User!=nil||u.Path!=""||u.RawQuery!=""||u.ForceQuery||u.Fragment!=""||!nodeIDPattern.MatchString(n.ID){return nil,errors.New("enrollment invalide")}
 ca,e:=os.ReadFile(n.ServerCA);if e!=nil{return nil,e}
 roots:=x509.NewCertPool();if !roots.AppendCertsFromPEM(ca){return nil,errors.New("CA serveur invalide")}
 cert,e:=tls.LoadX509KeyPair(n.ClientCert,n.ClientKey);if e!=nil{return nil,e}
 return &http.Client{Transport:&http.Transport{Proxy:nil,TLSClientConfig:&tls.Config{MinVersion:tls.VersionTLS13,RootCAs:roots,Certificates:[]tls.Certificate{cert}},TLSHandshakeTimeout:3*time.Second},Timeout:8*time.Second,CheckRedirect:func(*http.Request,[]*http.Request)error{return http.ErrUseLastResponse}},nil
}
func probeNode(ctx context.Context,n enrolledNode,c *http.Client)(nodeStatus,error){
 offline:=nodeStatus{NodeID:n.ID,State:"offline"}
 req,e:=http.NewRequestWithContext(ctx,"GET",n.URL+"/v1/node",nil);if e!=nil{return offline,e}
 res,e:=c.Do(req);if e!=nil{return offline,e};defer res.Body.Close()
 if res.StatusCode!=200{return offline,fmt.Errorf("node HTTP %d",res.StatusCode)}
 var s nodeStatus
 if e=json.NewDecoder(io.LimitReader(res.Body,2<<20)).Decode(&s);e!=nil{return offline,e}
 if s.Protocol!=1||s.NodeID!=n.ID||s.Capacity!=1||s.Active<0||s.Active>s.Capacity||len(s.Models)>32{return offline,errors.New("identité ou protocole invalide")}
 switch s.State{case "online","busy","degraded":default:return offline,errors.New("état invalide")}
 for _,m:=range s.Models{if !namePattern.MatchString(m.Name)||!digestPattern.MatchString(m.Digest)||m.RemoteHost!=""||m.RemoteModel!=""{return offline,errors.New("inventaire invalide")}}
 return s,nil
}
// Parallel bounded snapshot, no stale state reused on failure.
func scanNodes(ctx context.Context,nodes []enrolledNode)([]nodeStatus,error){
 if len(nodes)==0||len(nodes)>32{return nil,errors.New("1 à 32 nœuds requis")}
 seen:=map[string]bool{}
 for _,n:=range nodes{if seen[n.ID]{return nil,errors.New("ID dupliqué")};seen[n.ID]=true}
 out:=make([]nodeStatus,len(nodes));var wg sync.WaitGroup;limit:=make(chan struct{},4)
 for i,n:=range nodes{wg.Add(1);go func(i int,n enrolledNode){defer wg.Done();out[i]=nodeStatus{NodeID:n.ID,State:"offline"};select{case limit<-struct{}{}:defer func(){<-limit}();case <-ctx.Done():return}
 c,e:=nodeClient(n);if e!=nil{return};defer c.CloseIdleConnections()
 s,e:=probeNode(ctx,n,c);if e==nil{out[i]=s}
 }(i,n)}
 wg.Wait();return out,nil
}
