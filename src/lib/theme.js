// Palette de visualisation (validée daltonisme) — clair / sombre
// Les couleurs suivent l'entité (ex. « Charbon » est toujours la même couleur),
// jamais son rang.
import { useEffect, useState } from "react";

export const PALETTES = {
  light: {
    surface: "#ffffff",
    ink: "#191919",
    ink2: "#666666",
    grid: "#e7e7e7",
    axis: "#c2c2c2",
    muted: "#c9c9c9",
    series: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"],
    neutral: ["#8f8f8f", "#bdbdbd"],
    seq: ["#cce3fd", "#9dc8f7", "#6aabf1", "#338ced", "#2370cd", "#1757ac", "#0e3d7e"],
    nodata: "#ececec",
    good: "#006c10",
    bad: "#dc3c3d",
  },
  dark: {
    surface: "#191919",
    ink: "#efefef",
    ink2: "#9c9c9c",
    grid: "#303030",
    axis: "#474747",
    muted: "#4a4a4a",
    series: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23", "#9887ef", "#eb6263"],
    neutral: ["#8a8a8a", "#5e5e5e"],
    seq: ["#0e3d7e", "#1757ac", "#2370cd", "#338ced", "#6aabf1", "#9dc8f7", "#cce3fd"],
    nodata: "#2a2a2a",
    good: "#53c556",
    bad: "#eb6263",
  },
};

// Sources d'énergie : ordre fixe → couleur fixe
export const SOURCES = [
  { key: "coal", label: "Charbon", fossil: true },
  { key: "oil", label: "Pétrole", fossil: true },
  { key: "gas", label: "Gaz", fossil: true },
  { key: "nuclear", label: "Nucléaire", fossil: false },
  { key: "hydro", label: "Hydraulique", fossil: false },
  { key: "wind", label: "Éolien", fossil: false },
  { key: "solar", label: "Solaire", fossil: false },
  { key: "other", label: "Autres renouv.", fossil: false },
];
export const sourceColor = (pal, key) =>
  pal.series[SOURCES.findIndex((s) => s.key === key)] ?? pal.neutral[0];

function readStored() {
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

export function useTheme() {
  const systemDark = () =>
    typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const [mode, setMode] = useState(() => readStored() || (systemDark() ? "dark" : "light"));

  useEffect(() => {
    document.documentElement.dataset.theme = mode;
    try {
      localStorage.setItem("theme", mode);
    } catch {
      /* stockage indisponible : sans conséquence */
    }
  }, [mode]);

  return { mode, pal: PALETTES[mode], toggle: () => setMode((m) => (m === "dark" ? "light" : "dark")) };
}
