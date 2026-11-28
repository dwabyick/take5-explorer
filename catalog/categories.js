// Explorer browsing tags. Factory SysEx has no documented category field.
const rules = [
  ["Bass", /bass|subfloor/i],
  ["Pads & strings", /pad|strings?|swells|soundscape|ambien/i],
  ["Leads", /lead|solovox|solo\b/i],
  ["Keys", /pian|rhodes|wurly|organ|clav|harpsi|\bkeys?\b|\bep\b/i],
  ["Brass & winds", /brass|trumpet|horn|flute|floot|sax|xakeophone/i],
  ["Plucks & bells", /pluck|bell|chime|harp|mallet|marimba|koto|kalimb|dulcimer|gamelan|balaphone/i],
  ["Rhythm & sequences", /\barp\b|arpegg|\bseq\b|drum|kick|snare|percussion|hi perc|\btoms?\b/i],
];
const curated = {
  "103": "Leads",
  "203": "Leads",
  "204": "Brass & winds",
};
export const categories = [...rules.map(([label]) => label), "Uncategorized"];
export function patchCategory(patch) {
  const assigned = patch.source === "Factory" ? curated[patch.id] : undefined;
  return assigned ?? rules.find(([, pattern]) => pattern.test(patch.name))?.[0] ?? "Uncategorized";
}
