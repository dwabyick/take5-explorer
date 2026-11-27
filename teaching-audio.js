import { encodeWav, phrase } from "./capture.js";
// Comparative lesson sketches rendered in the browser. Hardware takes are kept separately.
export async function renderStudy(patch) {
  const rate = 24000,
    ctx = new OfflineAudioContext(2, rate * 6, rate),
    v = patch.values;
  for (const [offset, velocity, length] of phrase) {
    const start = 0.12 + offset / 1000,
      off = start + length / 1000,
      release = 0.03 + v.Release / 70;
    const env = ctx.createGain(),
      filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    const cutoff = 180 * 2 ** (v.Cutoff / 18);
    filter.frequency.setValueAtTime(cutoff, start);
    if (patch.id === "pressure-study")
      filter.frequency.linearRampToValueAtTime(
        cutoff * (1 + velocity / 80),
        off,
      );
    if (patch.id === "dark-pluck")
      filter.frequency.exponentialRampToValueAtTime(cutoff * 0.35, off);
    filter.Q.value = 0.7 + v.Resonance / 25;
    filter.connect(env).connect(ctx.destination);
    const level = (velocity / 127) * 0.22,
      attack = 0.006 + v.Attack / 300,
      decay = 0.015 + v.Decay / 200;
    env.gain.setValueAtTime(0.0001, start);
    env.gain.linearRampToValueAtTime(level, start + attack);
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.001, (level * v.Sustain) / 100),
      start + attack + decay,
    );
    env.gain.setValueAtTime(Math.max(0.001, (level * v.Sustain) / 100), off);
    env.gain.exponentialRampToValueAtTime(0.0001, off + release);
    for (const [mix, detune, octave] of [
      [v["Osc 1"], 0, 1],
      [v["Osc 2"], 6, 1],
      [v.Sub, 0, 0.5],
    ]) {
      if (!mix) continue;
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.type = octave === 1 ? "sawtooth" : "sine";
      osc.frequency.value = 261.626 * octave;
      osc.detune.value = detune;
      gain.gain.value = mix / 180;
      osc.connect(gain).connect(filter);
      osc.start(start);
      osc.stop(off + release);
      if (patch.id === "wheel-study" && length > 1000) {
        const lfo = ctx.createOscillator(),
          depth = ctx.createGain();
        lfo.type = "triangle";
        lfo.frequency.value = 5.2;
        depth.gain.setValueAtTime(0, start);
        depth.gain.linearRampToValueAtTime(38, off);
        lfo.connect(depth).connect(osc.detune);
        lfo.start(start);
        lfo.stop(off + release);
      }
    }
  }
  const audio = await ctx.startRendering();
  return encodeWav([[audio.getChannelData(0), audio.getChannelData(1)]], rate)
    .blob;
}
