import React from "react";
import { groups } from "./lessons";
import "./panel.css";

const sections = [
  { id: "lfo", title: "LFO 1", subtitle: "Global", keys: groups["LFO 1"] },
  { id: "mixer", title: "Mixer", keys: ["Osc 1", "Sub", "Osc 2", "Noise"] },
  { id: "filter", title: "Filter", keys: ["Resonance", "Cutoff", "Drive"] },
  { id: "envelope", title: "Amp envelope", subtitle: "Env 2", keys: groups["Amp envelope"] },
];

const labels = { Rate: "Frequency", Sub: "Osc 1 Sub" };

function Control({ name, value, active, routed, source, onControl }) {
  const known = Number.isFinite(value);
  const menu = name === "Key track";
  const position = known ? Math.round(value) + "%" : "Unavailable";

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
      ) : (
        <span
          className="take5-dial"
          aria-hidden="true"
          style={known ? { "--angle": `${-135 + value * 2.7}deg` } : undefined}
        >
          <span className="take5-dial-cap" />
          {known && <span className="take5-dial-indicator" />}
        </span>
      )}
      <span>{labels[name] || name}</span>
      <small>{position}</small>
      {routed && <span className="take5-route-label">Route target</span>}
      {source && <span className="take5-source-label">Route source</span>}
    </button>
  );
}

function Keybed({ source }) {
  const wheel = source === "Mod wheel" ? "mod" : source === "Pitch wheel" ? "pitch" : undefined;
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

export default function Panel({ p, values, control, onControl, selectedRoute }) {
  const renderControl = (name) => (
    <Control
      key={name}
      name={name}
      value={values[name]}
      active={control === name}
      routed={selectedRoute?.target === name}
      source={selectedRoute?.source === name}
      onControl={onControl}
    />
  );

  return (
    <section className="take5-panel" aria-label="Take 5 panel">
      <div className="take5-heading">
        <span>TAKE <b>5</b></span>
        <small>
          {p.values
            ? "Teaching example · knob positions"
            : Object.values(values).some(Number.isFinite)
              ? "Locally calibrated controls"
              : "Control positions awaiting verified data"}
        </small>
      </div>
      <div className="take5-sections">
        {sections.map(({ id, title, subtitle, keys }) => (
          <section className={`take5-section take5-${id}`} key={id} data-source={selectedRoute?.source === title || undefined}>
            <h3>{title}{subtitle && <small>{subtitle}</small>}{selectedRoute?.source === title && <small className="take5-source-label">Route source</small>}</h3>
            <div className="take5-controls">{keys.map(renderControl)}</div>
            {id === "filter" && renderControl("Key track")}
          </section>
        ))}
      </div>
      <Keybed source={selectedRoute?.source} />
    </section>
  );
}
