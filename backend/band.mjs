import relay from './relay.cjs'

function send(peer,message){
  if(peer.socket.readyState === 1) peer.socket.send(JSON.stringify(message))
}
function peerFor(socket){
  return {socket,...socket.deserializeAttachment()}
}
function save({socket,...state}){
  socket.serializeAttachment(state)
}
function notify(peers){
  for(const peer of peers) send(peer,{t:'members',n:peers.length})
}

export class Band {
  constructor(ctx){this.ctx=ctx}
  peers(){
    return this.ctx.getWebSockets().filter(s=>s.readyState===1).map(peerFor)
  }
  fetch(request){
    const [,code,role]=new URL(request.url).pathname.split('/')
    const host=role==='host'
    const peers=this.peers()
    if(host && peers.length) return new Response(null,{status:409})
    if(peers.length>=64) return new Response(null,{status:429})
    const [client,socket]=Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(socket)
    save({socket,code,host,peerId:crypto.randomUUID(),active:false,last:Date.now(),messages:0,bytes:0})
    this.ctx.storage.setAlarm(Date.now()+30000)
    return new Response(null,{status:101,webSocket:client})
  }
  webSocketMessage(socket,raw){
    const peer=peerFor(socket)
    const now=Date.now()
    if(typeof raw!=='string'||raw.length>524288) return socket.close(1009,'Invalid frame')
    if(now-peer.last>=1000) Object.assign(peer,{messages:0,bytes:0,last:now})
    peer.bytes+=raw.length
    if(++peer.messages>256 || peer.bytes>8388608) return socket.close(1008,'Slow down')
    save(peer)
    let m
    try {m=JSON.parse(raw)} catch {return}
    if(!m) return
    if(m.t==='ping') return send(peer,{t:'pong',c:m.c,s:now})
    const others=this.peers().filter(p=>p.socket!==socket && p.active)
    if(!peer.active){
      if(peer.host && m.t==='create'){
        peer.active=true
        save(peer)
        return send(peer,{t:'created',code:peer.code,n:1})
      }
      if(peer.host || m.t!=='join') return
      if(m.code!==peer.code || !others.some(p=>p.host)){
        send(peer,{t:'error',error:'No session with that code.'})
        return socket.close(1000,'No session')
      }
      peer.active=true
      save(peer)
      send(peer,{t:'joined',code:peer.code,n:others.length+1})
      return notify([...others,peer])
    }
    const all=[peer,...others]
    const host=all.find(p=>p.host)
    if(!host) return
    const members=new Set(all.filter(p=>!p.host))
    relay({host,members},peer,m,send)
    if(m.t==='band2') for(const member of members) save(member)
  }
  webSocketClose(socket,code,reason){
    const peer=peerFor(socket)
    socket.close(1000)
    const others=this.peers().filter(p=>p.socket!==socket && p.active)
    if(peer.host){
      for(const member of others){
        send(member,{t:'closed'})
        member.socket.close(1000,'Session ended')
      }
    } else if(peer.active) notify(others)
  }
  webSocketError(socket){this.webSocketClose(socket)}
  async alarm(){
    const peers=this.peers()
    for(const p of peers){
      if(Date.now()-p.last>25000) p.socket.close(1001,'Idle')
    }
    if(peers.length) await this.ctx.storage.setAlarm(Date.now()+30000)
  }
}
