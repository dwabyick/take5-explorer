# Take Five patch explorer

Run **./open-explorer.command** or **npm run dev** to launch Vite and open http://127.0.0.1:5175 with live reload. Keep that terminal running. A production build also produces a self-contained dist/explorer.html. For USB MIDI and recording, run the development server on localhost in desktop Chrome, or serve dist over HTTPS.

The [GitHub Pages edition](https://dwabyick.github.io/take-five/) includes all 256 factory programs by default. Use **My patches** to import your own SysEx files or ZIP archives.

## Develop

Node 22.18+ and npm are required. Run `npm ci`, `npm test`, then `npm run dev`. Use `npm run build` to create the static site and standalone preview. React renders the panel, a TypeScript decoder handles SysEx, and IndexedDB stores local imports, previously saved calibration and recorded audio. The static site requires no account. The app uses Barlow and Barlow Condensed from Google Fonts with system fallbacks. The optional SoundCloud player loads on request.

## Explore and verify

- **Lessons** has three original studies. Select a modulation destination to inspect the route. Select a dial to see incoming routes. Render the teaching preview to hear an illustrative browser synthesis. The values are normalized examples.
- **Factory** opens with 256 factory programs. Both dev startup and production builds download Sequential’s two archives on first use and reuse project-local ZIPs thereafter. To seed the cache offline, run `npm run factory -- /path/to/Take5-Factory-Programs-Set1_v2.zip /path/to/Take5-Factory-Programs-Set2.zip`. Generated programs are bundled into the site and standalone HTML. Source ZIPs and generated data are git-ignored. The Pages build bundles the program data fetched at build time and leaves the source ZIPs out of the published artifact.
- **Overview** shows listening notes and the optional audio player. **Take 5 panel** shows the control surface and modulation matrix. The browser remembers the view and Library and SoundCloud visibility independently.
- **My patches** imports saved programs or edit-buffer messages from .syx and .zip and retains the original messages. Factory browsing supports hardware banks and Explorer categories inferred primarily from patch names. Open **Uncategorized** for patches without a tag.
- **Device & recording** requests MIDI and audio access independently. Choose the Take 5 input and output. Read the current edit buffer, request a bank, or audition an imported sound in the temporary edit buffer. Audition saves the previous working sound locally for restoration using the selected ports.
- To capture a real preview, route both synth outputs to a stereo interface, choose its input, select the MIDI channel and record. Listen, accept or retake. Batch recording skips existing takes. Export accepted WAVs and their manifest. To install reviewed **factory** takes in the site, run `python3 scripts/previews.py take-five-recordings.zip` followed by `npm run build`. This keeps private imported takes out of the public catalog. Browsing loads the clip associated with the factory patch version; preview WAVs live alongside the built HTML.

## Handoff

The build has no physical-hardware verification yet. Check readback and restoration on one unsaved edit first, then test a slow tail, a stereo effect, and cancel/resume with a short bank. The current recording phrase uses a fixed release window. Extensive tails need manual review. Test input channel negotiation in the target browser. Stored browser data is local; export important patches and takes.

The next decoder milestone is a shared, firmware-identified parameter and matrix map backed by real dump fixtures. Keep sample-based sound descriptions and predictions traceable to their evidence. Full factory analyses and V2 accounts, private backups and community patch pages remain open.

The neighboring [implementation plan](../patch-browser-preview/IMPLEMENTATION_PLAN.md) contains ticket dependencies, acceptance checks and the V2 design.

Sources: [factory names](https://sequential.com/wp-content/uploads/2023/04/Take-5-Factory-Presets-List-2.0.pdf), [factory downloads](https://sequential.com/support/download/take-5-sounds/), [MIDI implementation](https://sequential.com/wp-content/uploads/2025/07/Take-5-MIDI-Implementation_V2.pdf), [manual modulation example](https://sequential.com/wp-content/uploads/2026/01/Take-5-Users-Guide-v2_3.pdf), [hardware dump layout observations](https://sysette.com/take-5-editor).
