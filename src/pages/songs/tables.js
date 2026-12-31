  function tableScan(data){
    const lines=(data.blocks||[]).flatMap(b=>b.paragraphs.flatMap(p=>p.lines)).sort((a,b)=>a.bbox.y0-b.bbox.y0)
    const start=lines.findIndex(l=>/\bsection\b/i.test(l.text)&&!/per section|by.section/i.test(l.text))
    if(start<0)return
    const head=lines.slice(Math.max(0,start-2),start+3).flatMap(l=>l.words)
    const x=w=>w.bbox.x0
    const left=head.find(w=>/^section$/i.test(w.text))
    if(!left)return
    const h=left.bbox.y1-left.bbox.y0
    const cols=head.filter(w=>/^bars?$/i.test(w.text)&&x(w)>x(left)+3*h&&Math.abs(w.bbox.y0-left.bbox.y0)<3*h).sort((a,b)=>x(a)-x(b))
    if(!cols.length||cols.length>2)return
    const columns=cols.map((w,j)=>{
      const right=cols[j+1]?x(cols[j+1])-h:x(w)+5*h
      const header=head.filter(a=>x(a)>=x(w)-h&&x(a)<right).map(a=>a.text).join(' ')
      const bpm=Number(header.match(/(\d{2,3})\s*BPM/i)?.[1])
      const rows=[]
      for(const l of lines.slice(start+1)){
        const label=l.words.filter(a=>x(a)<x(cols[0])-h).map(a=>a.text).join(' ').trim()
        const cell=l.words.filter(a=>x(a)>=x(w)-h&&x(a)<right).map(a=>a.text).join(' ')
        const bars=cell.match(/^~?\d{1,3}(?:\s*[-–—]\s*\d{1,3}|\+)?(?=\s|$)/)?.[0]
        if(bars&&label)rows.push({label,bars})
        else if(rows.length&&/^(?:chorus\b|[\d(/&]|outro|solo|breakdown|interlude|adlib|refrain|instrumental|transition)/i.test(label))rows.at(-1).label+=' '+label
      }
      const counts=T.scanFacts('Section Bars\n'+rows.map(a=>a.label.replace(/- /g,'-')+' '+a.bars+' bars').join('\n')).counts
      return {bpm,counts}
    })
    if(columns.length===2&&!columns.every(c=>c.bpm>=20&&c.bpm<=400&&c.counts.length===columns[0].counts.length))return
    return {counts:columns[0].counts,table:true,...(columns.length===2?{paired:true,columns,primaryTempo:columns[0].bpm,tempos:columns.map(c=>c.bpm)}:{})}
  }
  function mergeScans(pages){
    const first=pages[0]
    if(pages.length===1)return first
    const counts=[]
    for(const p of pages){
      let n=Math.min(counts.length,p.counts.length)
      while(n>=2&&JSON.stringify(counts.slice(-n))!==JSON.stringify(p.counts.slice(0,n)))n--
      counts.push(...p.counts.slice(n>=2?n:0))
    }
    const unique=k=>[...new Set(pages.flatMap(p=>p[k]))]
    return {...first,columns:null,counts,tempos:unique('tempos'),meters:unique('meters'),
      warning:pages.length+' screenshots combined in selection order. Check overlaps, tempo and section counts before saving.'}
  }

  renderSongSelect(); setPlayingUI(false); setStatus(); showReady();
  // Shared RC5 controls
