import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import factory from "./factory.json";
import { categories, patchCategory } from "./catalog/categories";
import officialDemos from "./catalog/official-demos.json";
import publishedClips from "./catalog/previews.json";
import { lessons } from "./lessons";
import Icon from "./Icon";
import Panel from "./Panel";
import { decodeFactoryControls } from "./factory-controls";
import { decodeFactoryMatrix } from "./factory-matrix";
import { decodeBank, auditionMessage, byteChanges } from "./sysex";
import { storage, download } from "./storage";
import { requestDump, fingerprint, soundFingerprint, wait } from "./midi";
import { recordPhrase } from "./capture";
import { factoryUrls, readStockZip } from "./factory-load";
import { explain } from "./understanding";
import { zipFiles } from "./bundle";
import { bankFiles } from "./archives";
import { renderStudy } from "./teaching-audio";
import "./style.css";

const generatedBanks = import.meta.glob("./generated/factory.json", { eager: true, import: "default" });
const bundled = import.meta.env.MODE === "pages" ? {} : Object.fromEntries((generatedBanks["./generated/factory.json"] || []).map(row => {
  const frame = Uint8Array.from(atob(row.frame), char => char.charCodeAt(0));
  const [program] = decodeBank(frame);
  return [row.id, { frame, bytes: program.bytes, soundHash: row.soundHash, clipId: "factory-" + row.hash }];
}));
const stocks = factory.map((p) => ({ ...p, source: "Factory" }));
const libraries = ["Lessons", "Factory", "My patches"];
const fmtSlot = (bank, slot) =>
  ((bank % 16) + 1).toString(36).toUpperCase() +
  String(slot + 1).padStart(2, "0");
function usePreference(key, initial) {
  const storageKey = "take-five:" + key;
  const [value, setValue] = useState(() => {
    try {
      const saved = JSON.parse(globalThis.window?.localStorage.getItem(storageKey) ?? "null");
      return typeof saved === typeof initial ? saved : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* storage unavailable */ }
  }, [storageKey, value]);
  return [value, setValue];
}

export function App({
  initialId = globalThis.location?.hash.slice(1) || "",
} = {}) {
  const hash = initialId;
  const [factoryData, setFactoryData] = useState(bundled);
  const [source, setSource] = useState(
    (!hash || stocks.some((p) => p.id === hash))
      ? "Factory"
      : hash.startsWith("mine-")
        ? "My patches"
        : "Lessons",
  );
  const [id, setId] = useState(
      hash.startsWith("mine-") ||
        [...lessons, ...stocks].some((p) => p.id === hash)
        ? hash
        : hash ? lessons[0].id : stocks[0].id,
    ),
    [query, search] = useState(""),
    [mine, setMine] = useState([]);
  const [notice, say] = useState(""),
    [busy, setBusy] = useState(false),
    [control, inspect] = useState(""),
    [route, setRoute] = useState(null);
  const [allSlots, showAll] = useState(false),
    [clip, setClip] = useState(null),
    [clipUrl, urlClip] = useState("");
  const [review, setReview] = useState(null);
  const [studio, openStudio] = useState(false),
    [access, setAccess] = useState(null),
    [ports, refresh] = useState(0);
  const [inId, chooseIn] = useState(""),
    [outId, chooseOut] = useState(""),
    [channel, setChannel] = useState(0),
    [bank, setBank] = useState(0);
  const [audioDevices, setDevices] = useState([]),
    [audioId, setDevice] = useState(""),
    [ready, setReady] = useState(false);
  const [mappings, mapControls] = useState({});
  const [peaks, setPeaks] = useState([0, 0]);
  const [queue, setQueue] = useState(false);
  const [demos, showDemos] = usePreference("demos", false);
  const [libraryOpen, showLibrary] = usePreference("library-open", true);
  const [view, setView] = usePreference("patch-view", "panel");
  const [category, setCategory] = useState("");
  const [factoryBank, setFactoryBank] = useState("");
  const local = useRef([]),
    abort = useRef(null),
    recovery = useRef(null);
  const catalog = stocks.map((stock) =>
    factoryData[stock.id] ? { ...stock, ...factoryData[stock.id] } : stock,
  );
  const library =
    source === "Lessons" ? lessons : source === "Factory" ? catalog : mine;
  const visible = library.filter(p =>
    (!category || patchCategory(p) === category) &&
    (!factoryBank || source !== "Factory" || p.id.slice(0, -2) === factoryBank) &&
    (p.id + " " + p.name).toLowerCase().includes(query.toLowerCase())
  );
  const patch = library.find((p) => p.id === id);
  const p = patch || null;
  const visibleIndex = visible.findIndex(item => item.id === id);
  const previousPatch = visible[visibleIndex - 1];
  const nextPatch = visible[visibleIndex + 1];
  const stockMatches =
    p?.source === "My patches" && p.soundHash
      ? catalog.filter((stock) => stock.soundHash === p.soundHash)
      : [];
  const officialDemo = officialDemos[p?.source === "Factory" ? id : stockMatches[0]?.id];
  const clipKey = p?.clipId || id;
  const matchedStock = stockMatches.find(
    (stock) => publishedClips[stock.id]?.version === stock.clipId,
  );
  const published =
    p?.source === "Factory"
      ? publishedClips[id]
      : matchedStock
        ? publishedClips[matchedStock.id]
        : null;
  const webClip =
    published && (!p.clipId || published.version === p.clipId)
      ? "./" + published.file
      : "";
  const input = access?.inputs.get(inId),
    output = access?.outputs.get(outId);
  const notifyError = (e) => say(e.message || String(e));
  useEffect(() => {
    Promise.all([
      storage("get", "library"),
      storage("get", "maps"),
      storage("get", "recovery"),
      storage("get", "factory-data"),
    ])
      .then(([items, maps, buffer, stock]) => {
        setFactoryData({...stock,...bundled});
        local.current = items || [];
        setMine(local.current);
        mapControls(maps || {});
        recovery.current = buffer;
        setReady(true);
      })
      .catch((e) => {
        notifyError(e);
        setReady(true);
      });
  }, []);
  useEffect(() => {
    if (access) {
      const fn = () => refresh((v) => v + 1);
      access.addEventListener("statechange", fn);
      return () => access.removeEventListener("statechange", fn);
    }
  }, [access]);
  useEffect(() => {
    let live = true;
    setClip(null);
    if (id)
      storage("get", "clip:" + clipKey)
        .then((c) => {
          if (live) {
            setClip(c?.blob || c || null);
            setReview(c?.meta || null);
          }
        })
        .catch(notifyError);
    return () => {
      live = false;
    };
  }, [id, clipKey]);
  useEffect(() => {
    const url = clip ? URL.createObjectURL(clip) : "";
    urlClip(url);
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [clip]);
  function select(item) {
    if (item.id === id && item.source === source) return;
    if (item.id !== id) {
      setReview(null);
      setClip(null);
      urlClip("");
    }
    setId(item.id);
    if (item.source !== source) {
      setCategory("");
      setFactoryBank("");
    }
    setSource(item.source);
    inspect("");
    setRoute(null);
    history.replaceState(null, "", "#" + encodeURIComponent(item.id));
  }
  function switchLibrary(s) {
    search("");
    setCategory("");
    setFactoryBank("");
    const first = (
      s === "Lessons" ? lessons : s === "Factory" ? stocks : mine
    )[0];
    if (first) select(first);
    else {
      setSource(s);
      setId("");
    }
  }
  async function run(task) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      await task();
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  }
  async function saveFrames(frames, origin) {
    const added = [];
    for (const frame of frames)
      for (const item of decodeBank(frame)) {
        const key = "mine-" + (await fingerprint(item.frame));
        added.push({
          ...item,
          id: key,
          soundHash: await soundFingerprint(item.bytes),
          source: "My patches",
          origin,
        });
      }
    const unique = new Map(
      [...local.current, ...added].map((item) => [item.id, item]),
    );
    const list = Array.from(unique.values());
    await storage("put", "library", list);
    local.current = list;
    setMine(list);
    return added;
  }
  async function importFiles(files) {
    const frames = (
      await Promise.all(
        files.map(async (f) =>
          bankFiles(new Uint8Array(await f.arrayBuffer())),
        ),
      )
    ).flat();
    const items = await saveFrames(frames, "Imported");
    select(items[0]);
    search("");
    say(items.length + " patches imported.");
  }
  async function installFactory(items) {
    if (!items.length)
      throw new Error("No program names matched the official list.");
    const next = { ...factoryData };
    for (const item of items) {
      const sha = await fingerprint(item.frame);
      next[item.stockId] = {
        frame: item.frame,
        bytes: item.bytes,
        soundHash: await soundFingerprint(item.bytes),
        clipId: "factory-" + sha,
      };
    }
    await storage("put", "factory-data", next);
    setFactoryData(next);
    search("");
    select(stocks.find(stock => stock.id === items[0].stockId));
    say(new Set(items.map(item=>item.stockId)).size + " factory programs imported.");
  }
  async function localFactory(files) {
    const items = [];
    for (const file of files)
      items.push(
        ...(await readStockZip(
          new Uint8Array(await file.arrayBuffer()),
          stocks,
        )),
      );
    await installFactory(items);
  }
  async function fetchFactory() {
    let items = [];
    if (location.protocol.startsWith("http")) {
      try {
        const resp = await fetch("./local-factory/banks.json");
        if (resp.ok) {
          const rows = await resp.json();
          for (const row of rows) {
            const frame = Uint8Array.from(atob(row.frame), (c) =>
              c.charCodeAt(0),
            );
            if ((await fingerprint(frame)) !== row.hash)
              throw new Error("Invalid local catalog digest.");
            items.push(...(await readStockZip(frame, stocks)));
          }
        }
      } catch {
        items = [];
      }
    }
    if (!items.length) {
      for (const url of factoryUrls) {
        let response;
        try {
          response = await fetch(url, { signal: AbortSignal.timeout(12000) });
        } catch {
          throw new Error(
            "Direct download unavailable. Download Sequential’s ZIP and choose Open factory ZIP.",
          );
        }
        if (!response.ok)
          throw new Error("Factory download failed. Use Open factory ZIP.");
        items.push(
          ...(await readStockZip(
            new Uint8Array(await response.arrayBuffer()),
            stocks,
          )),
        );
      }
    }
    await installFactory(items);
  }
  async function connect() {
    if (!navigator.requestMIDIAccess)
      throw new Error(
        "Web MIDI is unavailable here. Use desktop Chrome over HTTPS or localhost.",
      );
    const midi = await navigator.requestMIDIAccess({ sysex: true });
    setAccess(midi);
    const choose = (ports) =>
      Array.from(ports.values()).find((port) => /take.?5/i.test(port.name))
        ?.id || "";
    chooseIn(choose(midi.inputs));
    chooseOut(choose(midi.outputs));
    openStudio(true);
  }
  async function readCurrent() {
    const frame = await requestDump(input, output);
    const [item] = await saveFrames([frame], "Instrument");
    select(item);
    search("");
  }
  async function readBank() {
    const frames = [];
    for (let slot = 0; slot < 16; slot++) {
      say("Reading " + fmtSlot(bank, slot));
      frames.push(await requestDump(input, output, bank, slot));
    }
    const items = await saveFrames(frames, "Instrument");
    select(items[0]);
    search("");
    say("Read 16 saved programs.");
  }
  async function preserve() {
    if (recovery.current) {
      if (recovery.current.output !== outId || recovery.current.input !== inId)
        throw new Error(
          "Restore the working sound on its original MIDI ports before auditioning another device.",
        );
      return;
    }
    const frame = await requestDump(input, output);
    decodeBank(frame);
    const snapshot = { frame, input: inId, output: outId };
    await storage("put", "recovery", snapshot);
    recovery.current = snapshot;
  }
  async function loadSound(item) {
    if (!item.frame)
      throw new Error("Import or read a patch to audition its exact sound.");
    output.send(auditionMessage(item.frame));
    await wait(300);
    const actual = decodeBank(await requestDump(input, output))[0];
    if (byteChanges(item.bytes, actual.bytes).length)
      throw new Error(
        "Readback differs from the selected sound. Audition identity unconfirmed.",
      );
  }
  async function restore() {
    if (!recovery.current) return;
    if (recovery.current.output !== outId || recovery.current.input !== inId)
      throw new Error(
        "Select the original instrument ports to restore the working sound.",
      );
    const old = decodeBank(recovery.current.frame)[0];
    await loadSound(old);
    await storage("put", "recovery", null);
    recovery.current = null;
    say("Previous working sound restored.");
  }
  async function capture(batch) {
    if (!input || !output) throw new Error("Select a MIDI input and output.");
    if (!audioId) throw new Error("Select the stereo interface first.");
    const controller = new AbortController();
    abort.current = controller;
    setQueue(true);
    try {
      await preserve();
      for (const item of batch) {
        controller.signal.throwIfAborted();
        if (
          batch.length > 1 &&
          (await storage("get", "clip:" + (item.clipId || item.id)))
        )
          continue;
        say("Preparing " + item.name);
        await loadSound(item);
        controller.signal.throwIfAborted();
        output.send([176 + channel, 64, 0]);
        output.send([176 + channel, 1, 0]);
        output.send([208 + channel, 0]);
        output.send([224 + channel, 0, 64]);
        say("Recording " + item.name);
        const result = await recordPhrase(
          output,
          channel,
          audioId,
          controller.signal,
          setPeaks,
        );
        const meta = {
          patch: item.id,
          version: item.clipId || item.id,
          name: item.name,
          recipe: "C4 two strikes and hold v1",
          input: audioId,
          sampleRate: result.rate,
          channels: 2,
          duration: result.frames / result.rate,
          recorded: new Date().toISOString(),
          warning: result.warning,
          accepted: false,
        };
        await storage("put", "clip:" + (item.clipId || item.id), {
          blob: result.blob,
          meta,
        });
        if (item.id === id) {
          setClip(result.blob);
          setReview(meta);
        }
        if (result.warning)
          throw new Error(
            item.name +
              " · " +
              result.warning +
              ". Review the saved take before continuing.",
          );
      }
      say("Capture complete.");
    } finally {
      try {
        if (recovery.current && output.state === "connected") await restore();
      } finally {
        abort.current = null;
        setQueue(false);
      }
    }
  }
  async function audioInputs() {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    const devices = (await navigator.mediaDevices.enumerateDevices()).filter(
      (d) => d.kind === "audioinput",
    );
    setDevices(devices);
    setDevice(devices[0]?.deviceId || "");
  }
  const decoded = p?.bytes ? decodeFactoryControls(p.bytes) : null;
  const values = {
    ...(decoded?.values || {}),
    ...(p?.values || {}),
    ...Object.fromEntries(
      Object.entries(mappings)
        .filter(([key, m]) => p?.bytes?.length === m.length)
        .map(([key, m]) => [
          key,
          Math.max(
            0,
            Math.min(
              100,
              (100 * (p.bytes[m.offset] - m.low)) / (m.high - m.low),
            ),
          ),
        ]),
      ),
  };
  async function acceptTake() {
    const current = await storage("get", "clip:" + clipKey);
    if (!current?.meta) throw new Error("No recorded take selected.");
    const meta = { ...current.meta, accepted: true };
    await storage("put", "clip:" + clipKey, { ...current, meta });
    setReview(meta);
  }
  async function exportTakes() {
    const files = [],
      manifest = [];
    for (const item of [...mine, ...catalog.filter((x) => x.frame)]) {
      const take = await storage("get", "clip:" + (item.clipId || item.id));
      if (!take?.meta?.accepted) continue;
      const name = item.id + ".wav";
      files.push({ name, blob: take.blob });
      manifest.push({ ...take.meta, file: name });
    }
    if (!files.length)
      throw new Error("Review a recorded take and choose Accept take first.");
    files.push({
      name: "manifest.json",
      blob: new Blob([JSON.stringify(manifest, null, 2)]),
    });
    download(await zipFiles(files), "take-five-recordings.zip");
  }
  const insights = explain(decoded?.controls["Envelope routing"]?.raw === 2 ? {...values, Attack: undefined, Release: undefined} : values);
  const matrix = p?.bytes ? decodeFactoryMatrix(p.bytes) : null;
  const targetKeys = {
    "LFO 1 Amount": "Amount", "LFO 1 Freq": "Rate",
    "Osc 1 Fine Freq": "Osc 1 fine", "Osc 2 Fine Freq": "Osc 2 fine",
    "Osc 1 Level": "Osc 1", "Osc 2 Level": "Osc 2", "Sub Level": "Sub",
    "Env 2 Attack": "Attack", "Env 2 Decay": "Decay", "Env 2 Release": "Release",
  };
  const routes = p?.routes ?? matrix?.map(({slot, source, amount, destination}) => ({
    slot, source, depth: amount, target: targetKeys[destination] ?? destination,
    path: destination,
  }));
  const lfoDestinations = Object.fromEntries(
    ["LFO 1", "LFO 2"].map(name => {
      const destination = decoded?.controls[name + " destination"]?.display;
      return [name, destination === "Osc All Fine Freq" ? "Both oscillators’ fine pitch" : destination];
    })
  );
  const directLfoRoutes = Object.entries(lfoDestinations).flatMap(([source, destination]) => {
    if (!destination || destination === "No Destination") return [];
    const amount = decoded.controls[source === "LFO 1" ? "Amount" : "LFO 2 Amount"]?.raw;
    const storedDestination = decoded.controls[source + " destination"].display;
    return [{
      id: source, source, depth: amount, direct: true, path: destination,
      target: targetKeys[storedDestination] ?? storedDestination,
    }];
  });
  const modulationRows = [...(routes ?? []), ...directLfoRoutes];
  const selectedRoute = modulationRows.find(r => (r.id ?? r.slot) === route);
  const routedLfo = selectedRoute?.path?.match(/^(LFO [12]) (?:Amount|Freq)$/)?.[1];
  const routedLfoDestination = lfoDestinations[routedLfo];
  function arrow(event) {
    if (
      !["ArrowDown", "ArrowUp"].includes(event.key) ||
      busy ||
      !visible.length
    )
      return;
    event.preventDefault();
    const index = visible.findIndex((q) => q.id === id);
    const next =
      visible[
        Math.max(
          0,
          Math.min(
            visible.length - 1,
            index + (event.key === "ArrowDown" ? 1 : -1),
          ),
        )
      ];
    select(next);
    document.getElementById("row-" + next.id)?.focus();
  }
  return (
    <>
      <header>
        <div className="app-identity">
          <button className="icon-button" aria-label={libraryOpen ? "Hide library" : "Show library"}
            title={libraryOpen ? "Hide library" : "Show library"} aria-controls="patch-library"
            aria-expanded={libraryOpen} onClick={() => showLibrary(!libraryOpen)}>
            <Icon name="library" />
          </button>
          <div className="brand">Take Five <i>/</i> <span>Patch explorer</span></div>
        </div>
        <button className="device-toggle" disabled={busy} onClick={() => openStudio(!studio)} aria-expanded={studio}>
          <Icon name="device" /> Device &amp; recording
        </button>
      </header>
      {studio && (
        <section className="studio">
          <h2>Device & recording</h2>
          <fieldset disabled={busy}>
            <button onClick={() => run(connect)}>Connect MIDI</button>
            {access && (
              <>
                <label>
                  MIDI input
                  <select
                    value={inId}
                    onChange={(e) => chooseIn(e.target.value)}
                  >
                    <option value="">Select input</option>
                    {Array.from(access.inputs.values()).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  MIDI output
                  <select
                    value={outId}
                    onChange={(e) => chooseOut(e.target.value)}
                  >
                    <option value="">Select output</option>
                    {Array.from(access.outputs.values()).map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            <button
              disabled={!input || !output}
              onClick={() => run(readCurrent)}
            >
              Read current sound
            </button>
            <label>
              Bank
              <select value={bank} onChange={(e) => setBank(+e.target.value)}>
                {Array.from({ length: 16 }, (_, i) => (
                  <option key={i} value={i}>
                    {fmtSlot(i, 0).slice(0, -2)}
                  </option>
                ))}
              </select>
            </label>
            <button disabled={!input || !output} onClick={() => run(readBank)}>
              Read bank
            </button>
            <button
              disabled={!output || !p?.frame || !input}
              onClick={() =>
                run(async () => {
                  await preserve();
                  await loadSound(p);
                  say("Playing " + p.name);
                })
              }
            >
              Audition selected sound
            </button>
            <button
              disabled={!recovery.current || !input || !output}
              onClick={() => run(restore)}
            >
              Restore working sound
            </button>
          </fieldset>
          <fieldset disabled={busy}>
            <button onClick={() => run(audioInputs)}>Find audio inputs</button>
            {audioDevices.length > 0 && (
              <label>
                Stereo input
                <select
                  value={audioId}
                  onChange={(e) => setDevice(e.target.value)}
                >
                  {audioDevices.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              MIDI channel
              <select
                value={channel}
                onChange={(e) => setChannel(+e.target.value)}
              >
                {Array.from({ length: 16 }, (_, i) => (
                  <option key={i} value={i}>
                    {i + 1}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={!input || !output || !audioId || !p?.frame}
              onClick={() => run(() => capture([p]))}
            >
              Record selected patch
            </button>
            <button
              disabled={
                !input || !output || !audioId || !library.some((x) => x.frame)
              }
              onClick={() => run(() => capture(library.filter((x) => x.frame)))}
            >
              Record missing library previews
            </button>
            <button onClick={() => run(exportTakes)}>
              Export accepted takes
            </button>
          </fieldset>
          {queue && (
            <div className="actions">
              {peaks.map((v, i) => (
                <label key={i}>
                  {i === 0 ? "Left" : "Right"}{" "}
                  <meter value={v} min="0" max="1" high=".96" optimum=".65" />
                </label>
              ))}
              <button onClick={() => abort.current?.abort()}>
                Stop recording
              </button>
            </div>
          )}
        </section>
      )}
      {notice && <aside role="status">{notice}</aside>}
      <div className="layout" data-library-open={libraryOpen}>
        <nav id="patch-library" aria-label="Patch library" hidden={!libraryOpen}>
          <select
            aria-label="Library"
            disabled={busy}
            value={source}
            onChange={(e) => switchLibrary(e.target.value)}
          >
            {libraries.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <input
            type="search"
            aria-label="Search patches"
            placeholder="Search patches…"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {source !== "Lessons" && (
            <div className="library-filters">
              <select aria-label="Explorer category" title="Browsing categories inferred from patch names, with a few manual labels"
                value={category} onChange={event => setCategory(event.target.value)}>
                <option value="">All categories</option>
                {categories.filter(label => library.some(item => patchCategory(item) === label))
                  .map(label => <option key={label}>{label}</option>)}
              </select>
              {source === "Factory" && (
                <select aria-label="Factory bank" value={factoryBank} onChange={event => setFactoryBank(event.target.value)}>
                  <option value="">All banks</option>
                  {[...new Set(stocks.map(item => item.id.slice(0, -2)))].map(code =>
                    <option key={code} value={code}>Bank {code}</option>
                  )}
                </select>
              )}
            </div>
          )}
          <div className="list" onKeyDown={arrow}>
            {visible.map((item) => (
              <button
                disabled={busy}
                id={"row-" + item.id}
                key={item.id}
                aria-current={item.id === id ? "true" : undefined}
                onClick={() => select(item)}
              >
                <small>
                  {item.source === "Factory"
                    ? item.id
                    : item.bank != null
                      ? fmtSlot(item.bank, item.slot)
                      : "♪"}
                </small>
                {item.name}
              </button>
            ))}
            {!visible.length && <p>No matching patches.</p>}
          </div>
          <label className="import">
            Import bank
            <input
              aria-label="Import SysEx files"
              disabled={busy || !ready}
              type="file"
              accept=".syx,.zip"
              multiple
              onChange={(e) => {
                const files = [...e.target.files];
                e.target.value = "";
                if (files.length) run(() => importFiles(files));
              }}
            />
          </label>
        </nav>
        <article>
          {p ? (
            <>
              <p className="eyebrow">
                {p.source === "Lessons"
                  ? "Teaching patch"
                  : p.source === "Factory"
                    ? "Factory · " + p.id
                    : p.origin + " · Local library"}
                {p.source !== "Lessons" && patchCategory(p) !== "Uncategorized" && " · " + patchCategory(p)}
              </p>
              {!libraryOpen && (
                <div className="patch-stepper" aria-label="Browse patches">
                  <button disabled={busy || !previousPatch} onClick={() => select(previousPatch)}>← Previous</button>
                  <button disabled={busy || !nextPatch} onClick={() => select(nextPatch)}>Next →</button>
                </div>
              )}
              <div className="patch-heading">
                <h1>{p.name}</h1>
                {p.frame && <button className="icon-button export" aria-label="Export patch" title="Export patch (.syx)"
                  onClick={() => download(new Blob([p.frame]), p.name + ".syx")}><Icon name="download" /></button>}
              </div>
              <div className="patch-navigation">
                <div className="view-switch" role="group" aria-label="Patch view">
                  <button aria-pressed={view === "overview"} onClick={() => setView("overview")}><Icon name="overview" />Overview</button>
                  <button aria-pressed={view === "panel"} onClick={() => setView("panel")}><Icon name="panel" />Take 5 panel</button>
                </div>
                {view === "overview" && (officialDemo || p.source === "Factory") &&
                  <button className="audio-toggle" onClick={() => showDemos(!demos)} aria-expanded={demos}
                    aria-controls="patch-demo"><Icon name="audio" />SoundCloud</button>}
              </div>
              {stockMatches.length > 0 && (
                <p>
                  Sound settings match{" "}
                  {stockMatches.map((stock) => (
                    <button
                      key={stock.id}
                      disabled={busy}
                      onClick={() => select(stock)}
                    >
                      Factory {stock.id} · {stock.name}
                    </button>
                  ))}
                </p>
              )}
              <div className="actions patch-actions">
                {clipUrl || webClip ? (
                  <>
                    <audio controls src={clipUrl || webClip} />
                    {clip && (
                      <button onClick={() => download(clip, p.name + ".wav")}>
                        Export preview
                      </button>
                    )}
                  </>
                ) : p.source === "Lessons" ? (
                  <button
                    onClick={() =>
                      run(async () => {
                        const blob = await renderStudy(p);
                        setClip(blob);
                        await storage("put", "clip:" + p.id, blob);
                      })
                    }
                  >
                    Render teaching preview
                  </button>
                ) : (
                  null
                )}
                {review && (
                  <>
                    <small>
                      {review.warning || "Stereo WAV"} ·{" "}
                      {review.accepted ? "Accepted" : "Awaiting review"}
                    </small>
                    {!review.accepted && (
                      <button onClick={() => run(acceptTake)}>
                        Accept take
                      </button>
                    )}
                  </>
                )}
                {p.source === "Lessons" && (
                  <small>Browser-synthesized teaching example</small>
                )}
              </div>
              {p.source === "Factory" && !p.frame && (
                <div>
                  {!p.frame && (
                    <>
                      <button
                        disabled={busy || !ready}
                        onClick={() => run(fetchFactory)}
                      >
                        Load factory sounds
                      </button>{" "}
                      <label className="import">
                        Open factory ZIP
                        <input
                          type="file"
                          aria-label="Open official factory ZIP"
                          accept=".zip,.syx"
                          multiple
                          disabled={busy || !ready}
                          onChange={(e) => {
                            const files = [...e.target.files];
                            e.target.value = "";
                            if (files.length) run(() => localFactory(files));
                          }}
                        />
                      </label>{" "}
                    </>
                  )}
                  <p>
                    Import Sequential’s official ZIP to browse the included program data.{" "}
                    <a href="https://sequential.com/support/download/take-5-sounds/">
                      Get Sequential’s banks ↗
                    </a>
                  </p>
                </div>
              )}
              {view === "overview" && <div id="patch-demo" className="patch-demo" hidden={!demos || !(officialDemo || p.source === "Factory")}>
                  {demos && p.source === "Factory" && !officialDemo && (
                    <p className="demo-caption">Sequential’s factory playlist · No demo matched to this patch</p>
                  )}
                  {demos && (officialDemo || p.source === "Factory") && (
                    <iframe
                      title="Sequential factory audio demos"
                      height="122"
                      key={officialDemo?.url ?? "playlist"}
                      src={"https://w.soundcloud.com/player/?url=" + encodeURIComponent(officialDemo?.url ?? "https://api.soundcloud.com/playlists/1304432476") + "&auto_play=false&show_artwork=false&show_reposts=false"}
                    />
                  )}
              </div>}
              {view !== "overview" && (<Panel p={p} values={values} controls={decoded?.controls} control={control}
                selectedRoute={selectedRoute} lfoDestinations={lfoDestinations} onControl={(key) => { inspect(key); setRoute(null); }} />)}
              {view !== "overview" && control && (
                <p className="detail">
                  {control} ·{" "}
                  {decoded?.controls[control]?.display ?? decoded?.controls[control]?.raw ?? (values[control] == null
                    ? "Value unavailable"
                    : Math.round(values[control]) + "%")}
                  {(routes || [])
                    .filter((r) => r.target === control)
                    .map((r) => " · Slot " + r.slot + " from " + r.source)
                    .join("")}
                </p>
              )}
              <div className="bottom" data-view={view}>
                <section className="matrix-screen" hidden={view === "overview"}>
                  <div className="matrix-title"><h2 id="modulation-matrix" tabIndex={-1}>Modulation matrix</h2>{routes && <small>{modulationRows.length} {modulationRows.length === 1 ? "route" : "routes"}</small>}</div>
                  {routes || directLfoRoutes.length ? (
                    <>
                      <table>
                        <thead>
                          <tr>
                            {["Slot", "Source", "Depth", "Destination"].map(
                              (h) => (
                                <th key={h}>{h}</th>
                              ),
                            )}
                          </tr>
                        </thead>
                        <tbody>
                          {modulationRows.map((r) => (
                            <tr key={r.id ?? r.slot} data-selected={selectedRoute === r}>
                              <td>{r.direct ? <span title="Set by the LFO’s Dest control">Direct</span> : String(r.slot).padStart(2, "0")}</td>
                              <td>{r.source}</td>
                              <td>
                                <i
                                  aria-hidden="true"
                                  className={
                                    r.depth < 0 ? "depth negative" : "depth"
                                  }
                                  style={{
                                    "--depth":
                                      (Math.abs(r.depth ?? 0) / 127) * 50 + "%",
                                  }}
                                />
                                {r.depth > 0 ? "+" : ""}
                                {r.depth ?? "—"}
                              </td>
                              <td>
                                <button aria-pressed={selectedRoute === r}
                                  onClick={() => {
                                    setRoute(r.id ?? r.slot);
                                    inspect("");
                                  }}
                                >
                                  {r.target === "Amount" ? "LFO 1 amount" : r.path ?? r.target}{" "}

                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {selectedRoute && (
                        <p className="detail" aria-live="polite">
                          {selectedRoute.source} →{" "}
                          {selectedRoute.path || selectedRoute.target}
                          {selectedRoute.direct && <> · Base amount {selectedRoute.depth ?? "—"}</>}
                          {routedLfoDestination && routedLfoDestination !== "No Destination" && (
                            <> → {routedLfoDestination}</>
                          )}
                        </p>
                      )}
                      {!modulationRows.length && <p>No active routes</p>}
                      <label className="unused-slots">
                        <input
                          type="checkbox"
                          checked={allSlots}
                          onChange={(e) => showAll(e.target.checked)}
                        />{" "}
                        Show unused slots
                      </label>
                      {allSlots && (
                        <p>Slots {Array.from({ length: 16 }, (_, i) => i + 1).filter(slot => !routes?.some(r => r.slot === slot)).join(", ") || "none"} · No active route</p>
                      )}
                    </>
                  ) : (
                    <p>Routing data awaits a verified parameter map.</p>
                  )}
                </section>
                <section className="listening-notes" hidden={view !== "overview"}>
                  <h2>Listening notes</h2>
                  {p.character ? (
                    <>
                      <p>{p.character}</p>
                      <button
                        onClick={() => {
                          setView("panel");
                          inspect(p.focus);
                          setRoute(
                            routes?.find((r) => r.target === p.focus)?.slot ??
                              null,
                          );
                        }}
                      >
                        Find {p.focus === "Amount" ? "LFO 1 amount" : p.focus}{" "}
                        ↗
                      </button>
                      <h3>Try this</h3>
                      <p>{p.experiment}</p>
                    </>
                  ) : insights.length ? (
                    <>
                      {insights.map((note) => (
                        <section key={note.key}>
                          <p>{note.text}</p>
                          <button onClick={() => { setView("panel"); inspect(note.key); }}>
                            Find {note.key} ↗
                          </button>
                          <p>{note.try}</p>
                        </section>
                      ))}
                    </>
                  ) : (
                    <p>
                      Patch-specific notes will appear here once the settings
                      have been verified.
                    </p>
                  )}
                </section>
              </div>

            </>
          ) : (
            <h1>Select or import a patch</h1>
          )}
        </article>
      </div>
    </>
  );
}
if (!import.meta.env.SSR)
  createRoot(document.getElementById("root")).render(<App />);
