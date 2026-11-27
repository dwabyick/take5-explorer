export function requestDump(input, output, bank = null, slot = null) {
  if (!input || !output) throw new Error("Select both MIDI ports.");
  return new Promise((resolve, reject) => {
    const finish = (fn, value) => {
      clearTimeout(timer);
      input.removeEventListener("midimessage", receive);
      fn(value);
    };
    function receive({ data }) {
      const kind = bank === null ? 3 : 2;
      if (
        data[0] === 240 &&
        data[1] === 1 &&
        data[2] === 53 &&
        data[3] === kind &&
        (kind === 3 || (data[4] === bank && data[5] === slot))
      )
        finish(resolve, new Uint8Array(data));
    }
    const timer = setTimeout(
      () =>
        finish(
          reject,
          new Error(
            "Take 5 timed out. Check MIDI ports and the synth’s SysEx and cable settings.",
          ),
        ),
      2200,
    );
    input.addEventListener("midimessage", receive);
    try {
      output.send(
        bank === null ? [240, 1, 53, 6, 247] : [240, 1, 53, 5, bank, slot, 247],
      );
    } catch (e) {
      finish(reject, e);
    }
  });
}
export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function fingerprint(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (x) =>
    x.toString(16).padStart(2, "0"),
  ).join("");
}
export function soundFingerprint(bytes) {
  // The frame header (including slot) is already removed. Preserve unknown sound fields.
  const payload = bytes.slice();
  payload.fill(0, 195, 215);
  return fingerprint(payload);
}
