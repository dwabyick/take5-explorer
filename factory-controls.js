import { destinations } from "./factory-matrix.js";

// Stored offsets and ranges from the Ctrlr Take 5 editor's setupSynthData.
export const factoryControlEvidence = "https://github.com/synthmutt/CtrlrPanelSequential/blob/main/Take5/Take5_SysEx_EdLib.panel";
const offOn = ["Off", "On"];
const shapes = ["Triangle", "Sawtooth", "Reverse Saw", "Square", "Random"];
const effects = ["Off", "Delay", "BBD", "Tape 1", "Tape 2", "Chorus", "Flanger", "Phaser", "High-pass filter", "Distortion", "Ring mod", "Rotary speaker", "Lo-Fi"];
const groups = {
  Oscillators: {
    "Osc 1 octave": [0, 4, -2], "Osc 2 octave": [1, 4, -2],
    "Osc 1 fine": [2, 1400, -700, 4], "Osc 2 fine": [3, 1400, -700, 5],
    "Osc 1 shape": [6, 254], "Osc 2 shape": [7, 254],
    "Osc 1 glide": [8, 127], "Osc 2 glide": [9, 127],
    "Osc 1 key tracking": [10, offOn], "Osc 2 key tracking": [11, offOn],
    "Osc sync": [12, offOn], "Osc FM": [177, offOn], "Osc 2 filter bypass": [182, offOn],
  },
  Mixer: { "Osc 1": [23, 127], "Osc 2": [24, 127], Sub: [25, 127], Noise: [26, 127] },
  Filter: { Cutoff: [27, 1023, 0, 28], Resonance: [29, 255], Drive: [30, 127], "Key track": [31, 127] },
  Performance: {
    "Bend up": [21, 12], "Bend down": [22, 24], "Program volume": [34, 127],
    Unison: [35, offOn], "Unison mode": [36, 5], "Unison detune": [37, 7],
    "Key priority": [38, ["Low", "High", "Last"]], "Unison retrigger": [39, offOn],
    Vintage: [43, 127], Overdrive: [44, 127], Glide: [20, offOn], "Glide mode": [19, ["Fixed Rate", "Fixed Rate A", "Fixed Time", "Fixed Time A"]],
  },
  Effects: {
    "FX enabled": [45, offOn], "FX type": [46, effects], "FX Mix": [47, 127], "FX Time": [48, 255], "FX Misc": [49, 255],
    "FX clock sync": [50, offOn], "FX sync rate": [51, 10], "Reverb enabled": [54, offOn],
    "Reverb Mix": [56, 127], "Reverb Size": [57, 255], "Reverb PreDelay": [58, 255], "Reverb Decay": [59, 255], "Reverb Tone": [60, 255],
  },
  "LFO 1": {
    Rate: [63, 255], Amount: [65, 254, -127], "LFO 1 shape": [67, shapes],
    "LFO 1 sync": [69, offOn], "LFO 1 destination": [71, destinations], "LFO 1 sync rate": [73, 15], "LFO 1 reset": [75, offOn], "LFO 1 slew": [77, 127],
  },
  "LFO 2": {
    "LFO 2 Freq": [64, 255], "LFO 2 Amount": [66, 254, -127], "LFO 2 shape": [68, shapes],
    "LFO 2 sync": [70, offOn], "LFO 2 destination": [72, destinations], "LFO 2 sync rate": [74, 15], "LFO 2 reset": [76, offOn], "LFO 2 slew": [78, 127],
  },
  "Envelope 1": {
    "Env 1 Attack": [89, 127], "Env 1 Decay": [92, 127], "Env 1 sustain": [95, 127], "Env 1 Release": [98, 127],
    "Env 1 Amount": [83, 254, -127], "Env 1 velocity": [86, offOn], "Env 1 delay": [178, 127], "Aux destination": [108, destinations],
  },
  "Envelope 2": {
    Attack: [90, 127], Decay: [93, 127], Sustain: [96, 127], Release: [99, 127],
    "Env 2 Amount": [84, 127], "Env 2 velocity": [87, offOn], "Env 2 delay": [179, 127],
    "Envelope routing": [107, ["Amp", "Filter + Amp", "Filter + Gate"]], "Envelope repeat": [181, ["Off", "Env 1", "Env 2", "Both"]],
  },
  "Arpeggiator & sequencer": {
    Tempo: [173, 250], Arpeggiator: [218, offOn], "Arp mode": [219, 14], "Arp range": [220, 2],
    "Arp repeats": [221, 3], "Clock division": [222, 7], "Arp relatch": [223, offOn],
    "Low split 1 octave": [228, offOn], "Split note": [229, 43], "Low split 2 octaves": [230, offOn], "Sequence last step": [231, 64],
  },
};

export function decodeFactoryControls(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length !== 4102) return null;
  const values = {};
  const controls = {};
  for (const [group, fields] of Object.entries(groups)) {
    for (const [name, [offset, range, shift = 0, upper]] of Object.entries(fields)) {
      const encoded = bytes[offset] + (upper == null ? 0 : bytes[upper] * 256);
      const raw = encoded + shift;
      if (Array.isArray(range)) {
        controls[name] = { group, raw, display: range[encoded] ?? ("Unknown (" + encoded + ")") };
        continue;
      }
      if (encoded <= range) {
        controls[name] = { group, raw };
        values[name] = encoded * 100 / range;
      }
    }
  }
  return { values, controls };
}
