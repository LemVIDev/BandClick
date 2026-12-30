const test = require('node:test')
const assert = require('node:assert/strict')
const vm = require('node:vm')
const page = require('node:fs').readFileSync(require.resolve('../index.html'),'utf8')
const types = vm.runInNewContext(page.slice(page.indexOf('const guitarLab='),page.indexOf('const labTypes='))+';guitarLab.TYPES')
const deck = vm.runInNewContext(page.slice(page.indexOf('function earDeck5'),page.indexOf('function ear5('))+';earDeck5')
for(const chords of [false,true]){
  test((chords?'Chord':'Note')+' quiz has ten distinct targets and four valid choices per question',()=>{
    for(let n=0;n<100;n++){
      const quiz=deck(chords,types)
      assert.equal(quiz.length,10)
      assert.equal(new Set(quiz.map(q=>chords?q.answer.id:q.answer)).size,10)
      for(const q of quiz){
        assert.equal(q.choices.length,4)
        assert.equal(new Set(q.choices).size,4)
        assert.ok(q.choices.includes(q.answer))
        const expected=chords?q.answer.ivs.map(v=>48+q.root+v):[60+q.answer]
        assert.deepEqual([...q.notes],[...expected])
      }
    }
  })
}
const {levels,grade}=vm.runInNewContext(page.slice(page.indexOf('const earLevels5='),page.indexOf('function earDeck5'))+';({levels:earLevels5,grade:earGrade5})')
test('difficulty limits targets and choices without repeating a root',()=>{
  for(const level of Object.values(levels)){
    const quiz=deck(true,types,level)
    assert.equal(new Set(quiz.map(q=>q.root)).size,10)
    for(const q of quiz){
      assert.equal(q.choices.length,4)
      assert.equal(new Set(q.choices).size,4)
      assert.ok(q.choices.includes(q.answer))
      if(level===levels.Beginner)assert.deepEqual(Array.from(q.choices,t=>t.id).sort(),['maj','maj','min','min'])
      assert.equal(q.answer.root,q.root)
      const roots=q.choices.map(t=>t.root)
      assert.equal(new Set(roots).size,4)
      assert.ok(roots.every(r=>Number.isInteger(r) && r>=0 && r<12))
      assert.ok(q.choices.every(t=>!level.ids || level.ids.includes(t.id)))
    }
  }
})
test('grades reflect questions answered and final thresholds',()=>{
  assert.equal(grade(2,3),'D · 67%')
  assert.deepEqual([10,9,8,7,6,5,0].map(n=>grade(n,10)[0]),['A','A','B','C','D','F','F'])
})
