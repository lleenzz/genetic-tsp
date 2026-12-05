import React from "react";

const ControlIcon = ({ name }) => {
  const common = { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, focusable: false };

  if (name === "pause") return <svg {...common}><path d="M8 5v14M16 5v14" /></svg>;
  if (name === "previous") return <svg {...common}><path d="m15 18-6-6 6-6" /></svg>;
  if (name === "next") return <svg {...common}><path d="m9 18 6-6-6-6" /></svg>;
  if (name === "close") return <svg {...common}><path d="M18 6 6 18M6 6l12 12" /></svg>;
  if (name === "skip") return <svg {...common}><path d="M5 5l10 7-10 7V5zM19 5v14" fill="currentColor" stroke="none" /></svg>;
  if (name === "reset") return <svg {...common}><path d="M3 12a9 9 0 1 0 2.64-6.36L3 8" /><path d="M3 3v5h5" /></svg>;
  return <svg {...common}><path d="m7 4 13 8-13 8V4z" fill="currentColor" stroke="none" /></svg>;
};

export default ControlIcon;
