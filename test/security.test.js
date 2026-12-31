const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const {documentPolicy, protectResponse} = require('../security');
const page = fs.readFileSync(require.resolve('../index.html'),'utf8');

test('policy covers the final app scripts and pinned Community library', () => {
  const policy = documentPolicy(page);
  assert.match(policy,/frame-ancestors 'none'/);
  assert.match(policy,/base-uri 'none'/);
  assert.match(policy,/object-src 'none'/);
  assert.match(policy,/worker-src 'self'/);
  assert.doesNotMatch(policy,/unsafe-inline|unsafe-eval|\{scripts\}/);
  const library = page.match(/script\.src='(https:\/\/cdn\.jsdelivr\.net[^']+)'/)[1];
  assert.ok(policy.includes(library));
  assert.equal(policy.match(/'sha256-/g).length, page.match(/<script>/g).length);
  assert.equal(documentPolicy(page.replaceAll('\n','\r\n')),policy);
  assert.notEqual(documentPolicy(page.replace('const BC_CONFIG=null;', 'const BC_CONFIG={};')),policy);
});

test('responses restrict framing and referrers while retaining local media permissions',()=>{
  const h=new Headers();
  protectResponse({setHeader:(name,value)=>h.set(name,value)});
  assert.equal(h.get('x-content-type-options'),'nosniff');
  assert.equal(h.get('x-frame-options'),'DENY');
  assert.equal(h.get('referrer-policy'),'no-referrer');
  assert.match(h.get('permissions-policy'),/camera=\(self\), microphone=\(self\), geolocation=\(\)/);
});
