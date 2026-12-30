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
      assert.equal(new Set(quiz.map(q=>q.answer)).size,10)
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
