export function encodeWav(chunks, rate) {
  const frames = chunks.reduce((sum, [left]) => sum + left.length, 0);
  const buffer = new ArrayBuffer(44 + frames * 4),
    view = new DataView(buffer);
  const tag = (offset, s) =>
    [...s].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
  tag(0, "RIFF");
  view.setUint32(4, 36 + frames * 4, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  tag(36, "data");
  view.setUint32(40, frames * 4, true);
  let pos = 44,
    peak = 0,
    leftPeak = 0,
    rightPeak = 0;
  for (const [left, right] of chunks)
    for (let i = 0; i < left.length; i++) {
      leftPeak = Math.max(leftPeak, Math.abs(left[i]));
      rightPeak = Math.max(rightPeak, Math.abs(right[i]));
      for (const value of [left[i], right[i]]) {
        peak = Math.max(peak, Math.abs(value));
        view.setInt16(
          pos,
          Math.round(
            Math.min(1, Math.max(-1, value)) * (value < 0 ? 32768 : 32767),
          ),
          true,
        );
        pos += 2;
      }
    }
  const warning =
    peak < 0.001
      ? "Silent recording"
      : Math.min(leftPeak, rightPeak) < 0.001
        ? "Check stereo input"
        : peak >= 0.999
          ? "Check clipping"
          : "";
  return {
    blob: new Blob([buffer], { type: "audio/wav" }),
    warning,
    rate,
    frames,
  };
}
export const phrase = [
  [0, 64, 450],
  [750, 104, 450],
  [1500, 90, 2000],
];
export async function recordPhrase(
  output,
  channel,
  deviceId,
  signal,
  onMeters = () => {},
) {
  const context = new AudioContext();
  let stream, node, timer, workletUrl;
  const chunks = [];
  try {
    await context.resume();
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: deviceId ? { exact: deviceId } : undefined,
        channelCount: { exact: 2 },
        echoCancellation: false,
        autoGainControl: false,
        noiseSuppression: false,
      },
    });
    const code =
      'class Stereo extends AudioWorkletProcessor { process(inputs) {const c=inputs[0]; if(c.length) this.port.postMessage(c.length===2?[c[0],c[1]]:null);return true} } registerProcessor("stereo-input",Stereo)';
    workletUrl = URL.createObjectURL(
      new Blob([code], { type: "text/javascript" }),
    );
    await context.audioWorklet.addModule(workletUrl);
    signal.throwIfAborted();
    node = new AudioWorkletNode(context, "stereo-input");
    const mute = context.createGain();
    mute.gain.value = 0;
    context
      .createMediaStreamSource(stream)
      .connect(node)
      .connect(mute)
      .connect(context.destination);
    await new Promise((resolve, reject) => {
      signal.addEventListener(
        "abort",
        () => reject(new Error("Recording stopped.")),
        { once: true },
      );
      let nextMeter = 0;
      node.port.onmessage = (event) => {
        if (!event.data) {
          reject(new Error("Select a stereo interface input."));
          return;
        }
        chunks.push(event.data);
        if (performance.now() >= nextMeter) {
          onMeters(
            event.data.map((values) =>
              values.reduce((peak, v) => Math.max(peak, Math.abs(v)), 0),
            ),
          );
          nextMeter = performance.now() + 90;
        }
      };
      const start = performance.now() + 250;
      for (const [at, velocity, length] of phrase) {
        output.send([0x90 + channel, 60, velocity], start + at);
        output.send([0x80 + channel, 60, 0], start + at + length);
      }
      timer = setTimeout(resolve, 6800);
    });
    if (!chunks.length) throw new Error("No audio reached the recorder.");
    return encodeWav(chunks, context.sampleRate);
  } finally {
    clearTimeout(timer);
    stream?.getTracks().forEach((t) => t.stop());
    node?.disconnect();
    if (workletUrl) URL.revokeObjectURL(workletUrl);
    await context.close();
    if (output.state === "connected") {
      output.clear();
      output.send([0x80 + channel, 60, 0]);
    }
  }
}
