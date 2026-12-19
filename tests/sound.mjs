import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
const module = await WebAssembly.compile(
  readFileSync("public/sound/aura-v1.wasm"),
);
assert.equal(WebAssembly.Module.imports(module).length, 0);
const frequencies = [31.25, 62.5, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
for (const rate of [44100, 48000, 96000]) {
  let Processor, trim;
  runInNewContext(readFileSync("public/sound/aura-v1.js", "utf8"), {
    AudioWorkletProcessor: class {
      port = { postMessage: (m) => (trim = m.trim) };
    },
    sampleRate: rate,
    registerProcessor: (_, ctor) => (Processor = ctor),
  });
  const node = new Processor({ processorOptions: { module } });
  const set = (i, gain, on = true) =>
    node.port.onmessage({
      data: {
        on,
        values: Array.from({ length: 11 }, (_, j) => (j === i ? gain : 0)),
      },
    });
  const left = new Float32Array(128),
    zero = new Float32Array(128),
    out = new Float32Array(128),
    right = new Float32Array(128);
  const run = () => node.process([[left, zero]], [[out, right]]);
  left.fill(0.296);
  run();
  assert.deepEqual(left, out);
  function delta(f) {
    let a = 0,
      b = 0;
    for (let k = 0; k < Math.ceil((rate * 0.32) / 128); k++) {
      for (let j = 0; j < 128; j++)
        left[j] = 0.13 * Math.sin((2 * Math.PI * f * (k * 128 + j)) / rate);
      run();
      if (k * 128 > rate * 0.17)
        for (let j = 0; j < 128; j++) {
          a += left[j] ** 2;
          b += out[j] ** 2;
          assert.equal(right[j], 0);
        }
    }
    return 10 * Math.log10(b / a) + trim;
  }
  for (const [i, f] of frequencies.entries()) {
    set(i, 6);
    assert.ok(Math.abs(delta(f) - 6) < 0.1, "boost " + f);
    set(i, -6);
    assert.ok(Math.abs(delta(f) + 6) < 0.1, "cut " + f);
  }
  set(10, 6);
  assert.ok(delta(30) > 5.7);
  assert.ok(Math.abs(delta(2500)) < 0.1);
  for (let i = 0; i < 240; i++) {
    node.port.onmessage({
      data: {
        values: Array.from({ length: 11 }, (_, j) => 9 * Math.sin(i + j)),
        on: true,
      },
    });
    run();
    assert.ok(out.every((x) => Number.isFinite(x) && Math.abs(x) <= 1));
  }
  set(0, 0, false);
  for (let i = 0; i < 25; i++) run();
  assert.deepEqual(left, out);
  console.log(
    "PASS",
    rate,
    "Hz • 10 bands ±6 dB, shelf, channel separation, fast changes and bypass",
  );
}
