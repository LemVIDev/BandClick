const assert = require('node:assert/strict')
const WebSocket = require('ws')
const {once} = require('node:events')
const base = process.argv[2] || 'http://127.0.0.1:8791'

async function connect(path) {
  const socket = new WebSocket(base.replace(/^http/,'ws') + '/session/' + path,{origin:base})
  const messages = []
  socket.on('message',data=>messages.push(JSON.parse(data)))
  await once(socket,'open')
  const send = msg=>socket.send(JSON.stringify(msg))
  async function next(type){
    for(let i=0;i<100;i++){
      const index=messages.findIndex(m=>m.t===type)
      if(index>=0)return messages.splice(index,1)[0]
      await new Promise(r=>setTimeout(r,30))
    }
    throw Error('Timeout waiting for '+type)
  }
  send({t:'ping',c:123})
  const pong = await next('pong')
  assert.equal(pong.c,123)
  assert(Math.abs(pong.s-Date.now())<3000)
  return {send,next,socket}
}

async function check(){
  const page = await fetch(base)
  assert.match(page.headers.get('content-security-policy'),/frame-ancestors 'none'/)
  assert.equal((await fetch(base+'/health')).status,200)
  const search=body=>fetch(base+'/api/song-finder',{method:'POST',body,headers:{
    Origin:'https://bandclick-rwdl.onrender.com','Content-Type':'application/json'}})
  assert.equal((await search('{}')).status,400)
  assert.equal((await search(' '.repeat(3000))).status,413)
  const host = await connect('new')
  host.send({t:'create'})
  const {code}=await host.next('created')
  const member=await connect('join/'+code)
  member.send({t:'join',code})
  assert.equal((await member.next('joined')).n,2)
  assert.equal((await host.next('members')).n,2)
  member.send({t:'cmd',payload:{cmd:'stop'}})
  host.send({t:'cmd',payload:{cmd:'play',startAt:123}})
  assert.equal((await member.next('cmd')).cmd,'play')
  const offer={id:'sample',iv:'0123456789abcdef',kind:'offer',size:3}
  host.send({t:'band2',data:offer})
  assert.deepEqual((await member.next('band2')).data,offer)
  member.send({t:'band2',data:{...offer,kind:'pull',seq:0}})
  const {id}=await host.next('band2')
  host.send({t:'band2',id,data:{kind:'bytes',iv:offer.iv,seq:0,bytes:'AQID'}})
  assert.equal((await member.next('band2')).data.bytes,'AQID')
  host.send({t:'cmd',payload:{cmd:'stop'}})
  assert.equal((await member.next('cmd')).cmd,'stop')
  host.socket.close()
  await member.next('closed')
  member.socket.close()
  console.log('Worker headers, Finder validation, clock, join, transport, audio relay and shutdown passed')
}
check().catch(err=>{console.error(err);process.exit(1)})
