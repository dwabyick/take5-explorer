import React from "react";
import { groups } from "./lessons";
import "./panel.css";

const sections = [
  { id: "overdrive", title: "Output", keys: ["Overdrive"] },
  { id: "lfo", title: "LFO 1", subtitle: "Global", keys: ["Rate", "Amount", "LFO 1 shape", "LFO 1 sync"] },
  { id: "lfo2", title: "LFO 2", subtitle: "Per voice", keys: ["LFO 2 Freq", "LFO 2 Amount", "LFO 2 shape", "LFO 2 sync"] },
  { id: "clock", title: "Clock & arpeggiator", keys: ["Tempo", "Clock division", "Arpeggiator", "Arp range", "Arp mode", "Arp repeats"] },
  { id: "effects", title: "Effect", keys: ["FX enabled", "FX type", "FX Time", "FX Mix", "FX Misc", "FX clock sync"] },
  { id: "reverb", title: "Reverb", keys: ["Reverb enabled", "Reverb Mix", "Reverb Size", "Reverb PreDelay", "Reverb Decay", "Reverb Tone"] },
  { id: "performance", title: "Performance", keys: ["Osc 1 glide", "Vintage", "Glide", "Unison"] },
  { id: "oscillators", title: "Oscillators", keys: ["Osc 1 octave", "Osc 1 fine", "Osc 1 shape", "Osc 2 octave", "Osc 2 fine", "Osc 2 shape", "Osc sync"] },
  { id: "mixer", title: "Mixer", keys: ["Osc 1", "Sub", "Osc 2", "Noise", "Osc FM"] },
  { id: "filter", title: "Filter", keys: ["Resonance", "Cutoff", "Drive"] },
  { id: "env1", title: "Envelope 1", keys: ["Env 1 Attack", "Env 1 Decay", "Env 1 sustain", "Env 1 Release", "Env 1 Amount", "Env 1 velocity"] },
  { id: "envelope", title: "Envelope 2", keys: [...groups["Amp envelope"], "Env 2 Amount", "Env 2 velocity", "Envelope routing"] },
];

const labels = {
  Rate: "Frequency", "LFO 2 Freq": "Frequency", Sub: "Osc 1 Sub",
  "FX enabled": "On", "FX type": "Type", "FX Time": "Time", "FX Mix": "Depth / Mix",
  "FX Misc": "Feedback / Misc", "FX clock sync": "Clock sync", "Reverb enabled": "On",
};

function Control({ name, value, entry, active, routed, source, onControl }) {
  const known = Number.isFinite(value);
  const menu = name === "Key track";
  const position = entry?.display ?? entry?.raw ?? (known ? Math.round(value) + "%" : "Unavailable");

  return (
    <button
      type="button"
      className="take5-control"
      data-control={name}
      data-routed={routed || undefined}
      data-source={source || undefined}
      aria-pressed={active}
      onClick={() => onControl(name)}
    >
      {menu ? (
        <span className="take5-menu-label">Program menu</span>
      ) : (known || !entry) && (
        <span
          className="take5-dial"
          aria-hidden="true"
          style={known ? { "--angle": `${-135 + value * 2.7}deg` } : undefined}
        >
          <span className="take5-dial-cap" />
          {known && <span className="take5-dial-indicator" />}
        </span>
      )}
      <span>{labels[name] ?? name.replace(/^(?:Env [12]|LFO [12]|Reverb) /, "")}</span>
      <small>{position}</small>
      {routed && <span className="take5-route-label">Route target</span>}
      {source && <span className="take5-source-label">Route source</span>}
    </button>
  );
}

function Keybed({ source }) {
  const wheel = source?.toLowerCase() === "mod wheel" ? "mod" : ["Pitch wheel", "Pitch Bend"].includes(source) ? "pitch" : undefined;
  const keys = ["Pressure", "Velocity", "Note Number"].includes(source);
  return (
    <div className="take5-keybed" data-source={keys || undefined} aria-hidden="true">
      <div className="take5-wheels" data-wheel={wheel}><i /><i /></div>
      {Array.from({ length: 26 }, (_, index) => (
        <i
          key={index}
          className="take5-key"
          data-sharp={index < 25 && [0, 1, 2, 4, 5].includes(index % 7) || undefined}
        />
      ))}
    </div>
  );
}

export default function Panel({ p, values, controls, control, onControl, selectedRoute, lfoDestinations }) {
  const renderControl = (name) => (
    <Control
      key={name}
      name={name}
      value={values[name]}
      entry={controls?.[name]}
      active={control === name}
      routed={selectedRoute?.target === name || (
        selectedRoute?.target === "Osc All Fine Freq" &&
        ["Osc 1 fine", "Osc 2 fine"].includes(name)
      )}
      source={selectedRoute?.source === name}
      onControl={onControl}
    />
  );

  return (
    <section className="take5-panel" aria-label="Take 5 panel">
      <div className="take5-heading">
        <span>TAKE <b>5</b></span>
        <small>
          {p.source === "Lessons"
            ? "Teaching example · knob positions"
            : controls ? "Saved patch settings"
            : Object.values(values).some(Number.isFinite)
              ? "Saved patch settings"
              : "Patch settings unavailable"}
        </small>
      </div>
      <div className="take5-sections">
        {sections.filter(section => controls || section.keys.some(name => values[name] != null)).map(({ id, title, subtitle, keys }) => (
          <section className={`take5-section take5-${id}`} key={id} data-source={selectedRoute?.source === title || undefined}>
            <h3>{title}{subtitle && <small>{subtitle}</small>}{selectedRoute?.source === title && <small className="take5-source-label">Route source</small>}</h3>
            <div className="take5-controls">{keys.filter(name => controls || values[name] != null).map(renderControl)}</div>
            {lfoDestinations?.[title] && (
              <p className="take5-lfo-destination">
                <span>Destination</span>
                <strong>{lfoDestinations[title]}</strong>

              </p>
            )}
            {id === "filter" && renderControl("Key track")}
          </section>
        ))}
      </div>
      {controls && <details className="take5-parameters">
        <summary>Stored parameters</summary>
        {[...new Set(Object.values(controls).map(entry => entry.group))].map(group => (
          <section key={group}><h3>{group}</h3><dl>
            {Object.entries(controls).filter(([, entry]) => entry.group === group).map(([name, entry]) => (
              <div key={name}><dt>{name}</dt><dd>{entry.display ?? entry.raw}</dd></div>
            ))}
          </dl></section>
        ))}
      </details>}
      <Keybed source={selectedRoute?.source} />
    </section>
  );
}
