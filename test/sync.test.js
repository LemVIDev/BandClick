const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Exercise the same inline timeline used by the browser and offline app.
const page = fs.readFileSync(require.resolve('../index.html'), 'utf8');
const source = page.split('// Pure click-timeline logic:')[1].split('\n').slice(1).join('\n').split('</script>')[0];
const sandbox = { module: { exports: {} } };
vm.runInNewContext(source, sandbox);
const T = sandbox.module.exports;

test('fastest five filter congested paths without reordering the sample window', () => {
  const samples = [100, 2, 5, 4, 3, 1, 50].map(rtt => ({rtt, offset: rtt > 5 ? 500 : rtt}));
  assert.equal(T.bestOffset([]), null);
  assert.equal(T.bestOffset(samples.slice(1, 3)), 3.5);
  assert.equal(T.bestOffset(samples), 3);
  assert.equal(samples[0].rtt, 100);
});

test('stale, unsupported and uninitialized output clocks use bounded latency estimates', () => {
  for (const stamp of [null, {contextTime:0, performanceTime:0}, {contextTime:8.98, performanceTime:1000}]) {
    const ctx = { baseLatency:0.01, outputLatency:0.03, getOutputTimestamp: () => stamp };
    assert.equal(T.speakerDelay(ctx, 10, 2000), 0.04);
  }
  assert.equal(T.speakerDelay({getOutputTimestamp(){ throw Error(); }}, 10, 2000), 0);
  assert.equal(T.speakerDelay({baseLatency:NaN, outputLatency:-1}, 0, 0), 0);
});

test('phones with different local clocks and output paths target the same audible time', () => {
  function phone(origin, clockOffset, speakerMs, trim = 0) {
    const serverStart = 101200, render = 5;
    const perf = 100000 - clockOffset - origin;
    const audio = {baseLatency:0.02, outputLatency:0.03, getOutputTimestamp() {
      return {contextTime:render - (speakerMs + 13) / 1000, performanceTime:perf - 13};
    }};
    const start = render + (T.toLocalTime(serverStart, clockOffset) - origin - perf) / 1000
      - T.speakerDelay(audio, render, perf) - trim / 1000;
    return 100000 + (start - render) * 1000 + speakerMs;
  }
  assert.equal(phone(70000, 100, 12), 101200);
  assert.equal(phone(90000, -400, 78), 101200);
  assert.equal(phone(90000, -400, 78, 5), 101195);
});

test('bounded drift correction, then a fresh anchor after a suspended audio clock', () => {
  let anchor = 0;
  for (let i = 1; i <= 600; i++) {
    const before = anchor;
    anchor = T.followClock(before, 0.025 + i * 0.00001, 0.1);
    assert.ok(Math.abs(anchor - before) <= 0.000201);
  }
  assert.ok(Math.abs(anchor - 0.031) < 1e-6);
  assert.equal(T.followClock(1, 0.5, 0.2), 0.5);
  assert.equal(T.followClock(1, 0.99, 0.5), 0.999);
});
