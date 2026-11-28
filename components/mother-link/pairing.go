package main

import (
 "context"
 "crypto/ecdsa"
 "crypto/elliptic"
 "crypto/rand"
 "crypto/sha256"
 "crypto/x509"
 "crypto/x509/pkix"
 "encoding/hex"
 "encoding/json"
 "encoding/pem"
 "errors"
 "flag"
 "fmt"
 "io"
 "math/big"
 "net"
 "os"
 "path/filepath"
 "strings"
 "time"
)

// Each identity is a dedicated self-signed leaf, explicitly trusted by its peer.
// No private key crosses the network. Exchange certificates out of band.
func makeIdentity(id,role,host string,now time.Time)(certPEM,keyPEM []byte,fingerprint string,err error){
 if !nodeIDPattern.MatchString(id){err=errors.New("identité invalide");return}
 if role!="server"&&role!="client"{err=errors.New("rôle invalide");return}
 if role=="server"&&net.ParseIP(host)==nil{err=errors.New("adresse IP explicite requise pour le certificat serveur");return}
 if role=="client"&&host!=""{err=errors.New("host réservé au serveur");return}
 key,e:=ecdsa.GenerateKey(elliptic.P256(),rand.Reader);if e!=nil{err=e;return}
 serial,e:=rand.Int(rand.Reader,new(big.Int).Lsh(big.NewInt(1),128));if e!=nil{err=e;return}
 if serial.Sign()==0{serial.SetInt64(1)}
 t:=&x509.Certificate{SerialNumber:serial,Subject:pkix.Name{CommonName:id},NotBefore:now.Add(-5*time.Minute),NotAfter:now.AddDate(1,0,0),KeyUsage:x509.KeyUsageDigitalSignature,BasicConstraintsValid:true}
 if role=="server"{t.ExtKeyUsage=[]x509.ExtKeyUsage{x509.ExtKeyUsageServerAuth};t.IPAddresses=[]net.IP{net.ParseIP(host)}}else{t.ExtKeyUsage=[]x509.ExtKeyUsage{x509.ExtKeyUsageClientAuth}}
 der,e:=x509.CreateCertificate(rand.Reader,t,t,&key.PublicKey,key);if e!=nil{err=e;return}
 pk,e:=x509.MarshalPKCS8PrivateKey(key);if e!=nil{err=e;return}
 sum:=sha256.Sum256(der)
 return pem.EncodeToMemory(&pem.Block{Type:"CERTIFICATE",Bytes:der}),pem.EncodeToMemory(&pem.Block{Type:"PRIVATE KEY",Bytes:pk}),hex.EncodeToString(sum[:]),nil
}
func identityCommand(args []string)error{
 fs:=flag.NewFlagSet("identity",flag.ContinueOnError)
 id:=fs.String("id","","Identité stable")
 role:=fs.String("role","","server ou client")
 host:=fs.String("host","","IP du serveur")
 out:=fs.String("out","","Nouveau répertoire privé (parent existant)")
 if e:=fs.Parse(args);e!=nil{return e}
 if fs.NArg()!=0||*out==""{return errors.New("arguments invalides")}
 // Windows: parent must already have restrictive ACLs. Unix mode is not a Windows ACL.
 cert,key,fp,e:=makeIdentity(*id,*role,*host,time.Now());if e!=nil{return e}
 if e=os.Mkdir(*out,0700);e!=nil{return e}
 if e=os.WriteFile(filepath.Join(*out,"identity.key"),key,0600);e!=nil{return e}
 if e=os.WriteFile(filepath.Join(*out,"identity.crt"),cert,0644);e!=nil{return e}
 fmt.Println("SHA256 certificat:",fp)
 fmt.Println("Partager uniquement identity.crt ; conserver identity.key sur cette machine.")
 return nil
}
func scanCommand(args []string)error{
 fs:=flag.NewFlagSet("scan",flag.ContinueOnError)
 path:=fs.String("registry","","Fichier registre local")
 if e:=fs.Parse(args);e!=nil{return e}
 if fs.NArg()!=0||*path==""{return errors.New("registre requis")}
 f,e:=os.Open(*path);if e!=nil{return e};defer f.Close()
 raw,e:=io.ReadAll(io.LimitReader(f,1<<20+1));if e!=nil{return e};if len(raw)>1<<20{return errors.New("registre trop grand")}
 var nodes []enrolledNode
 d:=json.NewDecoder(strings.NewReader(string(raw)));d.DisallowUnknownFields()
 if e=d.Decode(&nodes);e!=nil{return e}
 var extra any;if d.Decode(&extra)!=io.EOF{return errors.New("registre JSON invalide")}
 ctx,cancel:=context.WithTimeout(context.Background(),30*time.Second);defer cancel()
 rows,e:=scanNodes(ctx,nodes);if e!=nil{return e}
 enc:=json.NewEncoder(os.Stdout);enc.SetIndent("","  ");if e=enc.Encode(rows);e!=nil{return e}
 for _,r:=range rows{if r.State=="offline"||r.State=="degraded"{return errors.New("un ou plusieurs nœuds indisponibles")}}
 return nil
}
func commandMain(args []string)(bool,error){
 if len(args)==0{return false,nil}
 switch args[0]{case "identity":return true,identityCommand(args[1:]);case "scan":return true,scanCommand(args[1:]);case "telemetry":return true,telemetryCommand(args[1:])}
 return false,nil
}
