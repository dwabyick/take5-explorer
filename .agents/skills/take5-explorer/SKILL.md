---
name: take5-explorer
description: Develop, verify, or publish the Take Five patch explorer for the Sequential Take 5 synthesizer.
---

# Take Five patch explorer

- Use Node 22.18+ and npm. Run `npm ci`, `npm test`, and `npm run dev`. Vite serves localhost on port 5175. Run `npm run build` for the full local build and standalone HTML.
- The React app has a searchable Factory library of 256 slots, original Lessons, and My patches for SysEx and ZIP imports. Overview shows listening notes and optional SoundCloud demos. Take 5 panel shows hardware-inspired controls and an LCD-style modulation matrix. Preserve direct LFO routes alongside the 16 matrix slots and keep browser preferences persistent.
- Use Bandpassable Lead (`#203`) to check pressure into LFO 1 amount and LFO 1 into both oscillators’ fine pitch. Both builds populate the factory library from Sequential’s official archives. Treat listening notes as parameter-based interpretations unless backed by audio. Explorer categories are curated or inferred.
- Web MIDI can read edit buffers and banks and audition with restoration. IndexedDB stores imports and audio locally. Studio captures stereo previews through an interface. Verify with a physical synth before claiming hardware behavior and start with one unsaved edit and a restoration check.
- Read the root README for decoder sources, recording workflow, and release checks. GitHub Pages builds from main with relative asset URLs and bundles the factory programs from Sequential’s two ZIPs at build time. Keep private patch data and recordings out of the published build.
