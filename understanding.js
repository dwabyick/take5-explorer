// Interpret only control positions established by the lesson or local measurements.
export function explain(values) {
  const items = [];
  if (values.Cutoff != null && values.Cutoff < 35)
    items.push({
      key: "Cutoff",
      text: "The filter starts fairly closed. Upper harmonics may be subdued unless an envelope or performance route opens it.",
      try: "Hold a note and open cutoff slowly. Listen for upper harmonics becoming clearer.",
    });
  if (values.Attack != null)
    items.push(
      values.Attack < 12
        ? {
            key: "Attack",
            text: "The amp attack is near its minimum. The amplitude envelope can let the onset through quickly.",
            try: "Raise amp attack and repeat a short note. Listen for a softer onset.",
          }
        : {
            key: "Attack",
            text: "The amp attack rises above its minimum. A held note gives you time to hear the onset develop.",
            try: "Play a short note and a held note. Compare how far each onset develops.",
          },
    );
  if (values.Sub != null && values.Sub > 30)
    items.push({
      key: "Sub",
      text: "The sub oscillator contributes to the mixer and can reinforce the low end.",
      try: "Lower the sub level while repeating a bass note. Listen to the bottom octave.",
    });
  if (values.Release != null && values.Release > 45)
    items.push({
      key: "Release",
      text: "The amp release is elevated. A tail may remain after you lift the key.",
      try: "Shorten amp release and play single notes with space between them.",
    });
  return items;
}
