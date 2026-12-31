// Vite entry for the hosted site. Android embeds all voices for offline use.
import {app,scanner,voices} from 'virtual:bandclick-assets'
function script(src){
  return new Promise((resolve,reject)=>{
    const element=document.createElement('script')
    element.onload=resolve
    element.onerror=reject
    element.src=src
    document.head.append(element)
  })
}
window.loadScannerCode=()=>script(scanner)
const loading=new Map()
function voice(id){
  if(!loading.has(id))loading.set(id,fetch(voices[id]).then(async res=>{
    if(!res.ok)throw Error('Voice unavailable')
    const text=await res.text()
    JSON.parse(text)
    document.getElementById(id).textContent=text
  }).catch(err=>{loading.delete(id);throw err}))
  return loading.get(id)
}
window.loadVoicePack=index=>voice(({0:'voiceData',4:'voiceMale'})[index]||'voiceCalm')
let selected
try{selected=JSON.parse(localStorage.getItem('bc.mixer'))?.voiceIndex}catch{}
async function start(){
  // The app must have its voice before accepting any scheduled playback.
  await window.loadVoicePack(selected)
  await script(app)
  document.dispatchEvent(new Event('bandclick-ready'))
}
start().catch(()=>{
  document.documentElement.classList.remove('starting')
  const retry=document.createElement('button')
  retry.textContent='BandClick could not load. Tap to retry.'
  retry.onclick=()=>location.reload()
  document.body.replaceChildren(retry)
})
