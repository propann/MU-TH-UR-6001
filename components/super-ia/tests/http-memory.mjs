import http from 'node:http';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {syncBuiltinESMExports} from 'node:module';

// Même gestionnaire HTTP et flux de réponse, sans ouvrir de socket de la machine.
export function memoryHttp() {
  const original=http.createServer, servers=new Map();let nextPort=42000;
  http.createServer=handler=>{
    const server=new EventEmitter();let bound;
    server.listen=(port,host,ready)=>{
      bound=port || nextPort++;
      if(servers.has(bound)){queueMicrotask(()=>server.emit('error',new Error('EADDRINUSE')));return;}
      servers.set(bound,handler);ready();
    };
    server.address=()=>({port:bound});
    server.close=done=>{servers.delete(bound);done?.();};
    return server;
  };
  syncBuiltinESMExports();
  return {
    request(input,init={}) {
      const url=new URL(input),handler=servers.get(Number(url.port));
      if(!handler)throw new Error('Port non ouvert dans le transport de test : '+url.port);
      return new Promise(resolve=>{
        const headers=Object.fromEntries(new Headers(init.headers));headers.host ||= url.host;
        const request=Readable.from(init.body===undefined?[]:[String(init.body)]);
        Object.assign(request,{url:url.pathname+url.search,method:init.method || 'GET',headers});
        let controller,started=false;const events=new EventEmitter();
        const stream=new ReadableStream({start(value){controller=value;},cancel(){response.destroyed=true;events.emit('close');}});
        const response={statusCode:200,headersSent:false,writableEnded:false,destroyed:false,once:events.once.bind(events),off:events.off.bind(events),headers:new Headers(),setHeader(name,value){this.headers.set(name,value);},
          write(chunk){if(this.destroyed)return false;start();if(chunk)controller.enqueue(new TextEncoder().encode(String(chunk)));return true;},
          end(chunk){if(this.destroyed || this.writableEnded)return;if(chunk)this.write(chunk);else start();this.writableEnded=true;controller.close();events.emit('close');},
        };
        function start(){if(started)return;started=true;response.headersSent=true;resolve(new Response(stream,{status:response.statusCode,headers:response.headers}));}
        handler(request,response);
      });
    },
    restore(){http.createServer=original;syncBuiltinESMExports();},
  };
}
