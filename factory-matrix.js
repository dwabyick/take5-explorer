// Offsets and enum order come from the Take 5 Ctrlr SysEx editor's setupSynthData.
// https://github.com/synthmutt/CtrlrPanelSequential/blob/main/Take5/Take5_SysEx_EdLib.panel
// Display names follow Sequential's User's Guide, Appendices A and B.
// https://sequential.com/wp-content/uploads/2026/01/Take-5-Users-Guide-v2_3.pdf
const sources = [
  "No Source", "Osc 2", "Noise", "LFO 1", "LFO 2", "Env 1", "Env 2",
  "Voice Spread", "Pitch Bend", "Mod Wheel", "Pressure", "Breath", "Foot Pedal",
  "Expression Pedal", "Velocity", "Note Number", "Filter Out", "Random", "DC",
  "Audio Out",
];

export const destinations = [
  "No Destination", "Osc 1 Octave", "Osc 2 Octave", "Osc 1 Fine Freq",
  "Osc 2 Fine Freq", "Osc All Fine Freq", "Osc 1 Shape", "Osc 2 Shape",
  "Osc All Shape", "Osc 1 Level", "Osc 2 Level", "Osc FM Level", "Sub Level",
  "Noise", "Drive", "Cutoff", "Resonance", "Overdrive", "Panning", "FX Mix",
  "FX Time", "FX Misc", "Reverb Mix", "Reverb Size", "Reverb PreDelay",
  "Reverb Decay", "Reverb Tone", "LFO 1 Freq", "LFO 2 Freq", "LFO 1 Amount",
  "LFO 2 Amount", "Env 1 Amount", "Env 2 Amount", "Env 1 Attack", "Env 2 Attack",
  "Env 1 Decay", "Env 2 Decay", "Env 1 Release", "Env 2 Release",
  ...Array.from({ length: 16 }, (_, index) => `Mod ${index + 1} Amount`),
  "Vintage Amount",
];

const slotCount = 16;
const sourceOffset = 109;
const amountOffset = 125;
const destinationOffset = 157;
const amountCenter = 127;

export function decodeFactoryMatrix(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < destinationOffset + slotCount)
    return null;

  const routes = [];
  for (let index = 0; index < slotCount; index++) {
    const sourceId = bytes[sourceOffset + index];
    const destinationId = bytes[destinationOffset + index];
    const amount = bytes[amountOffset + index] - amountCenter;
    if (sourceId >= sources.length || destinationId >= destinations.length || amount > amountCenter)
      return null;
    if (sourceId && destinationId && amount) {
      routes.push({
        slot: index + 1,
        source: sources[sourceId],
        amount,
        destination: destinations[destinationId],
      });
    }
  }
  return routes;
}
