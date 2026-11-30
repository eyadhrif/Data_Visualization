// Chargement et accès aux données (CSV → objets JS)
import Papa from "papaparse";
import countries from "i18n-iso-countries";
import fr from "i18n-iso-countries/langs/fr.json";

countries.registerLocale(fr);

const REGION_FR = {
  World: "Monde",
  Africa: "Afrique",
  Asia: "Asie",
  Europe: "Europe",
  "North America": "Amérique du Nord",
  "South America": "Amérique du Sud",
  Oceania: "Océanie",
  "European Union (27)": "Union européenne (27)",
  "High-income countries": "Pays à revenu élevé",
  "Upper-middle-income countries": "Revenu intermédiaire sup.",
  "Lower-middle-income countries": "Revenu intermédiaire inf.",
  "Low-income countries": "Pays à faible revenu",
};
const SHORT = { USA: "États-Unis", GBR: "Royaume-Uni", COD: "RD Congo", CAF: "Centrafrique", ARE: "Émirats arabes unis", BIH: "Bosnie-Herzégovine", MKD: "Macédoine du Nord", DOM: "Rép. dominicaine", VNM: "Viêt Nam", LAO: "Laos", SYR: "Syrie", IRN: "Iran", RUS: "Russie", KOR: "Corée du Sud", PRK: "Corée du Nord", TZA: "Tanzanie", BOL: "Bolivie", VEN: "Venezuela", MDA: "Moldavie", CZE: "Tchéquie", TWN: "Taïwan" };
export const CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];

export function nameFr(row) {
  if (!row) return "";
  if (row.type === "region") return REGION_FR[row.country] || row.country;
  return SHORT[row.iso_code] || countries.getName(row.iso_code, "fr") || row.country;
}

// Indicateurs disponibles (libellé, unité, format)
export const METRICS = {
  co2: { label: "Émissions de CO₂", unit: "Mt", digits: 1 },
  co2_per_capita: { label: "CO₂ par habitant", unit: "t/hab", digits: 2 },
  share_global_co2: { label: "Part des émissions mondiales", unit: "%", digits: 2 },
  renewables_share_elec: { label: "Électricité renouvelable", unit: "%", digits: 1 },
  low_carbon_share_elec: { label: "Électricité bas carbone", unit: "%", digits: 1 },
  fossil_share_elec: { label: "Électricité fossile", unit: "%", digits: 1 },
  renewables_share_energy: { label: "Renouvelables (énergie primaire)", unit: "%", digits: 1 },
  energy_per_capita: { label: "Énergie par habitant", unit: "kWh/hab", digits: 0 },
  primary_energy_consumption: { label: "Consommation d'énergie primaire", unit: "TWh", digits: 0 },
  co2_per_gdp: { label: "Intensité carbone du PIB", unit: "kg/$", digits: 3 },
  gdp_per_capita: { label: "PIB par habitant", unit: "$ (2011)", digits: 0 },
};

export async function loadData(url) {
  const text = await (await fetch(url)).text();
  const { data } = Papa.parse(text, { header: true, dynamicTyping: true, skipEmptyLines: true });

  const byCountry = new Map();
  for (const r of data) {
    for (const k in r) if (r[k] === "") r[k] = null;
    r.name = nameFr(r);
    if (!byCountry.has(r.country)) byCountry.set(r.country, []);
    byCountry.get(r.country).push(r);
  }
  for (const rows of byCountry.values()) rows.sort((a, b) => a.year - b.year);

  const years = [...new Set(data.map((r) => r.year))].sort((a, b) => a - b);
  const list = [...byCountry.entries()].map(([country, rows]) => ({
    country,
    name: rows[0].name,
    type: rows[0].type,
    iso: rows[0].iso_code,
  }));
  list.sort((a, b) => a.name.localeCompare(b.name, "fr"));
  return { rows: data, byCountry, years, list };
}

// Dernière valeur disponible d'un indicateur (≤ année), avec son année
export function latest(db, country, metric, maxYear = 9999) {
  const rows = db.byCountry.get(country) || [];
  for (let i = rows.length - 1; i >= 0; i--) {
    const r = rows[i];
    if (r.year <= maxYear && r[metric] != null && !Number.isNaN(r[metric])) return { value: r[metric], year: r.year };
  }
  return { value: null, year: null };
}

export function valueAt(db, country, metric, year) {
  const r = (db.byCountry.get(country) || []).find((x) => x.year === year);
  return r ? r[metric] : null;
}

// Tendance linéaire (moindres carrés) sur des points {x, y}
export function linearFit(points) {
  const n = points.length;
  if (n < 2) return null;
  const mx = points.reduce((s, p) => s + p.x, 0) / n;
  const my = points.reduce((s, p) => s + p.y, 0) / n;
  let num = 0, den = 0;
  for (const p of points) {
    num += (p.x - mx) * (p.y - my);
    den += (p.x - mx) ** 2;
  }
  const slope = den ? num / den : 0;
  return { slope, intercept: my - slope * mx, predict: (x) => my + slope * (x - mx) };
}
