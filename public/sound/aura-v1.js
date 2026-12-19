// An instance owns its two planar PCM buffers. No heap allocation in the
// normal rendering loop. A worklet may receive variable length blocks.
class AuraProcessor extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const core = new WebAssembly.Instance(options.processorOptions.module)
      .exports;
    const cap = core.capacity();
    this.core = core;
    this.left = new Float32Array(core.memory.buffer, core.samples(), cap);
    this.right = new Float32Array(
      core.memory.buffer,
      core.samples() + cap * 4,
      cap,
    );
    const gains = new Float32Array(core.memory.buffer, core.levels(), 11);
    this.port.onmessage = ({ data }) => {
      gains.set(data.values);
      const trim = core.configure(sampleRate, data.on ? 1 : 0);
      this.port.postMessage({ trim });
    };
  }
  process(inputs, outputs) {
    const src = inputs[0],
      dst = outputs[0];
    if (!src.length || !dst.length) return true;
    const count = dst[0].length;
    if (count > this.left.length) {
      for (let i = 0; i < dst.length; ++i) dst[i].set(src[i] || src[0]);
      return true;
    }
    this.left.set(src[0]);
    this.right.set(src[1] || src[0]);
    this.core.process(count);
    for (let i = 0; i < count; ++i) {
      dst[0][i] = this.left[i];
      if (dst[1]) dst[1][i] = this.right[i];
    }
    return true;
  }
}
registerProcessor("aura-stereo-v1", AuraProcessor);
