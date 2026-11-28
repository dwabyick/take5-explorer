import React from "react";

const paths = {
  library: "M3 4h18v16H3z M9 4v16",
  device: "M3 8h18v10H3z M7 12h2 M13 12h1 M17 12h1",
  download: "M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5",
  overview: "M4 4h16v16H4z M8 9h8 M8 14h5",
  panel: "M5 3v7m0 4v7 M12 3v11m0 4v3 M19 3v3m0 4v11 M2 10h6 M9 14h6 M16 6h6",
  audio: "M3 10v4 M7 6v12 M12 3v18 M17 7v10 M21 10v4",
};
export default function Icon({name}) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
