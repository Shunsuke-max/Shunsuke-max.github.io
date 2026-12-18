// Copy mono PCM in short blocks. The output stays silent, so the microphone
// never plays through the speakers. Limit capture on the audio thread too.
class Capture extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.remaining = processorOptions.seconds * sampleRate;
    this.block = new Float32Array(2048);
    this.used = 0;
  }

  process([input]) {
    const samples = input[0];
    if (!samples) return true;
    for (const sample of samples) {
      this.block[this.used++] = sample;
      if (!--this.remaining || this.used === this.block.length) {
        const block = this.block.subarray(0, this.used);
        this.port.postMessage(block, [block.buffer]);
        if (!this.remaining) return false;
        this.block = new Float32Array(2048);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor('voice-capture', Capture);
