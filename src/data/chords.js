  // Guitar shapes and fingering diagrams adapted from the supplied index_2.html.
  const guitarLab=(()=>{
const OPEN=[40,45,50,55,59,64], SNAMES=["E","A","D","G","B","E"];
const NOTES=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];

/* ---------- chord data: frets and fingers, low E to high E; x muted, 0 open; b = barre [fret, fromString, toString] ---------- */
const P=(s)=>s.split("").map(c=>c==="x"?"x":+c);
const CH=(n,f,g,b)=>({n,f:P(f),g:P(g),b:b||null});
const CHORDS=[
 CH("C","x32010","x32010"),CH("A","x02220","x01230"),CH("G","320003","320004"),
 CH("E","022100","023100"),CH("D","xx0232","xx0132"),
 CH("Am","x02210","x02310"),CH("Em","022000","023000"),CH("Dm","xx0231","xx0231"),
 CH("C7","x32310","x32410"),CH("A7","x02020","x02030"),CH("G7","320001","320001"),
 CH("E7","020100","020100"),CH("D7","xx0212","xx0213"),
 CH("B7","x21202","x21304"),
 CH("F","133211","134211",[1,0,5]),CH("F7","131211","131211",[1,0,5]),CH("Bm","x24432","x13421",[2,1,5])
];
const findChord=(n)=>CHORDS.find(c=>c.n.toLowerCase()===n.toLowerCase());
CHORDS.forEach(c=>{c.root=NOTES.indexOf(c.n[0]);});
const sx=(i)=>28+i*14, fy=(r)=>28+r*18;
function chordSVG(c){
  const fr=c.f.filter(v=>v!=="x"&&v>0),base=fr.length&&Math.max(...fr)>5?Math.min(...fr):1,rt=c.root,isR=(i,f)=>rt!==undefined&&(OPEN[i]+f)%12===rt;
  let s=`<svg viewBox="0 0 112 142" width="112" height="142" role="img" aria-label="${c.n} chord diagram"><g stroke="currentColor" fill="none" stroke-linecap="round">`;
  for(let r=0;r<=5;r++)s+=`<path d="M${sx(0)} ${fy(r)}H${sx(5)}" stroke-width="${r||base>1?1:3}"/>`;
  for(let i=0;i<6;i++)s+=`<path d="M${sx(i)} ${fy(0)}V${fy(5)}" stroke-width="1"/>`;
  c.f.forEach((f,i)=>{
    if(f==="x")s+=`<path d="M${sx(i)-3.5} 16.5l7 7m0-7l-7 7" stroke-width="1.2"/>`;
    else if(f===0)s+=`<circle cx="${sx(i)}" cy="20" r="3.5" stroke-width="1.2"${isR(i,0)?' stroke="var(--accent)"':""}/>`;
  });
  s+=`</g><g fill="currentColor" font-family="var(--mono)" font-size="9" text-anchor="middle">`;
  for(let r=0;r<5;r++)s+=`<text x="20" y="${fy(r)+12}" text-anchor="end">${base+r}</text>`;
  const b=c.b;
  if(b){const cy=fy(b[0]-base)+9;s+=`<rect x="${sx(b[1])-7}" y="${cy-7}" width="${sx(b[2])-sx(b[1])+14}" height="14" rx="7"/>`;}
  c.f.forEach((f,i)=>{
    if(f==="x"||f===0)return;
    const cy=fy(f-base)+9,inBarre=b&&f===b[0]&&i>=b[1]&&i<=b[2];
    if(inBarre&&i!==b[1]){if(isR(i,f))s+=`<circle cx="${sx(i)}" cy="${cy}" r="7" fill="var(--accent)"/>`;return;}
    if(!inBarre||isR(i,f))s+=`<circle cx="${sx(i)}" cy="${cy}" r="7"${isR(i,f)?' fill="var(--accent)"':""}/>`;
    s+=`<text x="${sx(i)}" y="${cy+3.2}" fill="var(--paper)" font-weight="700">${c.g[i]}</text>`;
  });
  c.f.forEach((f,i)=>{s+=`<text x="${sx(i)}" y="136" opacity="${f==="x"?.45:1}">${SNAMES[i]}</text>`;});
  return s+"</g></svg>";
}
const SR={C:0,A:9,G:7,E:4,D:2};
const S=(c,a,g,e,d)=>{const o={};[["C shape",c],["A shape",a],["G shape",g],["E shape",e],["D shape",d]].forEach(([k,v])=>{if(v)o[k]=v;});return o;};
const TYPES=[
 {id:"maj",sym:"",lbl:"major",ivs:[0,4,7],sh:S("x32010","x02220","320003","022100","xx0232")},
 {id:"min",sym:"m",lbl:"minor",ivs:[0,3,7],sh:S("x3101x","x02210","310033","022000","xx0231")},
 {id:"7",sym:"7",lbl:"dominant 7",ivs:[0,4,7,10],sh:S("x32310","x02020","320001","020100","xx0212")},
 {id:"maj7",sym:"maj7",lbl:"major 7",ivs:[0,4,7,11],sh:S("x32000","x02120","320002","021100","xx0222")},
 {id:"m7",sym:"m7",lbl:"minor 7",ivs:[0,3,7,10],sh:S("x3131x","x02010","310031","020000","xx0211")},
 {id:"dim",sym:"dim",lbl:"diminished",ivs:[0,3,6],sh:{"A string":"x0121x","D string":"xx0131"}},
 {id:"dim7",sym:"dim7",lbl:"diminished 7",ivs:[0,3,6,9],sh:{"A string":"x01212","D string":"xx0101"}},
 {id:"m7b5",sym:"m7b5",lbl:"half-diminished",ivs:[0,3,6,10],sh:{"A string":"x0101x","D string":"xx0111"}},
 {id:"aug",sym:"aug",lbl:"augmented",ivs:[0,4,8],sh:{"A string":"x03221","E string":"032110","D string":"xx0332"}},
 {id:"sus2",sym:"sus2",lbl:"sus2",ivs:[0,2,7],sh:S("x30033","x02200","300033","024400","xx0230")},
 {id:"sus4",sym:"sus4",lbl:"sus4",ivs:[0,5,7],sh:S("x33011","x02230","330013","022200","xx0233")},
 {id:"add9",sym:"add9",lbl:"add9",ivs:[0,2,4,7],sh:S("x32030","x02420","320203","024100")},
 {id:"6",sym:"6",lbl:"6",ivs:[0,4,7,9],sh:S("x32210","x02222","320000","022120","xx0202")},
 {id:"m6",sym:"m6",lbl:"minor 6",ivs:[0,3,7,9],sh:S("x31213","x02212","310030","022020","xx0201")}
];
const DEG={0:"root",2:"2nd",3:"minor 3rd",4:"3rd",5:"4th",6:"flat 5th",7:"5th",8:"sharp 5th",9:"6th",10:"flat 7th",11:"7th"};
const ALTS=[
 [[2,3,4,5],0,"Root position, high register","Root on the D string. Use it for comping and chord-melody when the bass already holds the root."],
 [[2,3,4,5],1,"Inversion: {d} in bass","Top four strings. Use it to join chords over a stepwise bass line or to soften a root-position sound."],
 [[1,2,3,4],2,"Inversion: {d} in bass, middle strings","Middle four strings. Use it for warm mid-register rhythm and fingerstyle accompaniment."]
];
/* fingers and barre are derived from the fret pattern: a barre is 2+ strings on the lowest fret with no open strings */
function mk(n,f,root,x){
  const g=f.map(v=>v==="x"?"x":0),pl=[];
  f.forEach((v,i)=>{if(v!=="x"&&v>0)pl.push([v,i]);});
  let b=null,rest=pl;
  if(pl.length){
    const mn=Math.min(...pl.map(p=>p[0])),at=pl.filter(p=>p[0]===mn).map(p=>p[1]),lo=at[0],hi=at[at.length-1];
    if(!f.includes(0)&&at.length>=2&&!f.slice(lo,hi+1).includes("x")){b=[mn,lo,hi];at.forEach(i=>{g[i]=1;});rest=pl.filter(p=>p[0]!==mn);}
    rest=rest.slice().sort((p,q)=>p[0]-q[0]||p[1]-q[1]);
    let nf=b?2:1;
    for(let i=0;i<rest.length;){
      let j=i;while(b&&j+1<rest.length&&rest[j+1][0]===rest[i][0]&&rest[j+1][1]===rest[j][1]+1)j++;
      const sz=j-i+1,big=sz>=3;
      for(let t=i;t<=j;t++)g[rest[t][1]]=Math.min(4,big?Math.max(nf,3):nf+(t-i));
      nf=Math.min(4,(big?Math.max(nf,3)+1:nf+sz));i=j+1;
    }
  }
  return Object.assign({n,f,g,b,root},x||{});
}
function shapeFor(T,key,root){
  const k=(root-SR[key[0]]+12)%12,f=P(T.sh[key]).map(v=>v==="x"?v:v+k);
  return mk(NOTES[root]+T.sym,f,root,{k,key});
}
function altVoicing(root,ivs,strs,bd){
  const pcs=ivs.map(i=>(root+i)%12);
  for(let lo=0;lo<=9;lo++){
    const cands=strs.map((s,j)=>{const a=[];for(let f=lo;f<=lo+3;f++){const pc=(OPEN[s]+f)%12;if(j===0?pc===pcs[bd]:pcs.includes(pc))a.push(f);}return a;});
    if(cands.some(a=>!a.length))continue;
    const pick=[];let hit=null;
    const rec=(j)=>{
      if(hit)return;
      if(j===strs.length){
        const ps=pick.map((f,t)=>(OPEN[strs[t]]+f)%12);
        if(pcs.every(p=>ps.includes(p))&&pick.every((f,t)=>t===0||OPEN[strs[t]]+f>OPEN[strs[0]]+pick[0]))hit=pick.slice();
        return;
      }
      for(const f of cands[j]){pick[j]=f;rec(j+1);}
    };
    rec(0);
    if(hit){const f=["x","x","x","x","x","x"];strs.forEach((s,t)=>{f[s]=hit[t];});return mk(NOTES[root],f,root);}
  }
  return null;
}
const shapeTitle=(c)=>c.key.endsWith("shape")?c.key:c.key+" root";
const shapesFor=(T,root)=>Object.keys(T.sh).map(k=>shapeFor(T,k,root)).sort((a,b)=>a.k-b.k);
return {TYPES,CHORDS,shapesFor,shapeTitle,altVoicing,chordSVG,ALTS,DEG,OPEN,NOTES}
})()

  const labTypes=guitarLab.TYPES
  const chordTitle=t=>t.id==='6'?'Major 6':t.lbl[0].toUpperCase()+t.lbl.slice(1)
  const labState={key:0,minor:false,root:0,type:0,scale:0,scaleRoot:0,instrument:0}
  // Relative harmonic strengths, decay and pick noise for each instrument.
  const toneProfiles = {
    Guitar: {partials:[1,.76,.51,.14,.35,.29,.09,.18,.15,.07,.09,.06], decay:1.05, strum:.027},
    'Electric guitar': {partials:[1,.27,.5,.08,.17,.05,.09,.02,.06], decay:1.65, strum:.021},
    Bass: {bass:true, partials:[1,.76,.52,.39,.28,.19,.14,.09,.06], decay:1.05, strum:.055},
    '5-string bass': {bass:true, partials:[1,.95,.92,.64,.43,.38,.15,.23,.12,.14,.09], decay:1.34, strum:.045},
    Ukulele: {partials:[1,.54,.26,.35,.09,.16,.10,.06], decay:.42, strum:.019},
    'Low G ukulele': {partials:[1,.7,.38,.21,.07,.08,.05], decay:.61, strum:.022},
    'Baritone ukulele': {partials:[1,.46,.22,.05,.13,.04,.03], decay:.82, strum:.025},
    Piano: {partials:[1,.51,.32,.21,.1,.035,.07,.046,.02,.03], decay:1.48, strum:0}
  }
  const tunerTones = {electric:'Electric guitar',five:'5-string bass',bass:'Bass',ukulele:'Ukulele',lowg:'Low G ukulele',baritone:'Baritone ukulele',chromatic:'Piano'}
