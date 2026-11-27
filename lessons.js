// Original teaching examples. Percentages describe normalized panel positions.
export const groups = {
  Mixer: ["Osc 1", "Osc 2", "Sub", "Noise"],
  Filter: ["Cutoff", "Resonance", "Drive", "Key track"],
  "Amp envelope": ["Attack", "Decay", "Sustain", "Release"],
  "LFO 1": ["Rate", "Amount"],
};
const lesson = (id, name, values, routes, character, experiment, focus) => ({
  id,
  name,
  source: "Lessons",
  values: Object.fromEntries(
    Object.values(groups)
      .flat()
      .map((key, i) => [key, values[i]]),
  ),
  routes,
  character,
  experiment,
  focus,
});
export const lessons = [
  lesson(
    "wheel-study",
    "Wheel vibrato",
    [80, 40, 0, 0, 68, 22, 0, 40, 4, 28, 85, 21, 42, 0],
    [
      {
        slot: 1,
        source: "Mod wheel",
        depth: 30,
        target: "Amount",
        path: "LFO 1 amount → Oscillator fine pitch",
      },
    ],
    "A sustained lead with a quick onset. The wheel introduces pitch movement by increasing the depth of the triangle LFO.",
    "Hold a note and raise the wheel. Listen for a deeper pitch wobble at the same speed.",
    "Amount",
  ),
  lesson(
    "pressure-study",
    "Pressure brass",
    [82, 70, 0, 0, 31, 25, 12, 45, 21, 29, 79, 24, 22, 0],
    [
      { slot: 1, source: "Pressure", depth: 46, target: "Cutoff" },
      { slot: 2, source: "Velocity", depth: 18, target: "Cutoff" },
    ],
    "A rounded attack gives way to a sustained tone. Strike velocity and continued pressure both open the filter.",
    "Play softly and hold. Add pressure without striking again to isolate the second change in brightness.",
    "Cutoff",
  ),
  lesson(
    "dark-pluck",
    "Falling pluck",
    [70, 0, 30, 0, 65, 35, 0, 20, 1, 18, 8, 10, 18, 0],
    [{ slot: 1, source: "Mod wheel", depth: -40, target: "Cutoff" }],
    "A fast attack and low amp sustain produce a short pluck. Raising the wheel lowers cutoff.",
    "Repeat the same note while raising the wheel. Listen for less edge on the attack.",
    "Cutoff",
  ),
];
