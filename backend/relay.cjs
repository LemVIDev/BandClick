module.exports = function relay(group, ws, m, send) {
  if (m.t === 'band2') {

    if (!group || !m.data) return
    // A host offers once to current members. Relay only one requested chunk
    // per recipient at a time. No audio is written to storage.
    const d=m.data
    if (d.kind==='bytes' && group.host===ws) {
      const target=[...group.members].find(w=>w.peerId===m.id)
      const offer=target?.audioOffer
      if (!offer?.pending || offer.iv!==d.iv || offer.seq!==d.seq ||
          typeof d.bytes!=='string' || d.bytes.length!==4*Math.ceil(Math.min(32768,offer.remaining)/3)) return
      offer.pending=false
      offer.seq++
      offer.remaining-=32768
      if(offer.remaining<=0)target.audioOffer=null
      send(target,{t:'band2',id:'host',data:{kind:'bytes',iv:d.iv,seq:d.seq,bytes:d.bytes}})
      return
    }
    if (JSON.stringify(d).length>1024) return
    if (group.host===ws && d.kind==='offer' && typeof d.iv==='string' && d.iv.length===16 &&
        Number.isInteger(d.size) && d.size>0 && d.size<=33554432) {
      for (const member of group.members) {
        member.audioOffer={id:d.id,iv:d.iv,remaining:d.size,seq:0,pending:false}
        send(member,{t:'band2',id:'host',data:d})
      }
      return
    }
    if(group.members.has(ws) && d.kind==='pull'){
      const offer=ws.audioOffer
      if(!offer || offer.pending || offer.id!==d.id || offer.iv!==d.iv || offer.seq!==d.seq)return
      offer.pending=true
      send(group.host,{t:'band2',id:ws.peerId,data:d})
      return
    }
    if(group.host===ws && m.data.kind==='hello')
      group.members.forEach(w=>send(w,{t:'band2',id:'host',data:{kind:'hello'}}))
    else if(group.members.has(ws) && ['status','resync'].includes(m.data.kind))
      send(group.host,{t:'band2',id:ws.peerId,data:m.data})
    return
  }
  if (m.t === 'cmd') {
    const s = group;
    if (!s || s.host !== ws || !m.payload) return;
    s.members.forEach((w) => send(w, { ...m.payload, t:'cmd' }));
  }
}
