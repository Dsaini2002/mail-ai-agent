// Runs on the audio thread: downsample mic audio to 16 kHz 16-bit PCM, emit ~100 ms chunks
export const WORKLET = `
class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.pos = 0;
    this.out = new Int16Array(1600);
    this.n = 0;
  }
  process(inputs) {
    const ch = inputs[0][0];
    if (!ch) return true;
    let peak = 0;
    for (; this.pos < ch.length; this.pos += this.ratio) {
      const s = Math.max(-1, Math.min(1, ch[Math.floor(this.pos)]));
      peak = Math.max(peak, Math.abs(s));
      this.out[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.n === this.out.length) {
        this.port.postMessage(this.out.buffer.slice(0));
        this.n = 0;
      }
    }
    this.pos -= ch.length;
    this.port.postMessage(peak);
    return true;
  }
}
registerProcessor("pcm-capture", PcmCapture);
`;

// Add the "pcm-capture" processor to an AudioContext
export async function loadPcmWorklet(ctx) {
  const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
}
