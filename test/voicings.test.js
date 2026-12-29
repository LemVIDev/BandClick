const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const page=require('fs').readFileSync(require.resolve('../index.html'),'utf8')
const lab=vm.runInNewContext(page.slice(page.indexOf('const guitarLab='),page.indexOf('const labTypes='))+';guitarLab')
test('guitar variations contain the selected tones, allowing a missing fifth in seventh and sixth shapes',()=>{
  assert.equal(lab.TYPES.length,14)
  for(const type of lab.TYPES)for(let root=0;root<12;root++){
    const variants=lab.shapesFor(type,root)
    assert.ok(variants.length)
    for(const [ss,d] of lab.ALTS){
      const alt=lab.altVoicing(root,type.ivs,ss,d)
      if(alt)variants.push(alt)
    }
    for(const v of variants){
      const pcs=new Set(v.f.flatMap((f,i)=>f==='x'?[]:[(lab.OPEN[i]+f-root+12)%12]))
      for(const pc of pcs)assert.ok(type.ivs.includes(pc),type.id)
      for(const iv of type.ivs)assert.ok(pcs.has(iv)||(type.ivs.length===4&&iv===7))
    }
  }
})
