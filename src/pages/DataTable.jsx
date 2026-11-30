// Page 5 — Données : table filtrable, tri, export CSV, méthodologie
import { useMemo, useState } from "react";
import Papa from "papaparse";
import { Panel, Select } from "../components/ui";
import { METRICS } from "../lib/data";
import { fmt } from "../lib/format";

const COLS = ["co2", "co2_per_capita", "share_global_co2", "renewables_share_elec", "low_carbon_share_elec", "energy_per_capita", "gdp_per_capita"];
const PAGE = 25;

export default function DataTable({ db }) {
  const years = [...db.years].reverse();
  const [year, setYear] = useState(String(years[0]));
  const [type, setType] = useState("pays");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState({ key: "co2", dir: -1 });
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return db.rows
      .filter((r) => r.year === +year && (type === "all" || r.type === type) && (!s || r.name.toLowerCase().includes(s)))
      .sort((a, b) => {
        const va = a[sort.key], vb = b[sort.key];
        if (sort.key === "name") return va.localeCompare(vb, "fr") * sort.dir;
        return ((va ?? -Infinity) - (vb ?? -Infinity)) * sort.dir;
      });
  }, [db, year, type, q, sort]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const view = rows.slice(page * PAGE, page * PAGE + PAGE);
  const th = (key, label) => (
    <th onClick={() => { setSort({ key, dir: sort.key === key ? -sort.dir : -1 }); setPage(0); }} className="sortable">
      {label} {sort.key === key ? (sort.dir < 0 ? "↓" : "↑") : ""}
    </th>
  );

  const download = () => {
    const csv = Papa.unparse(rows.map((r) => ({ pays: r.name, annee: r.year, ...Object.fromEntries(COLS.map((c) => [c, r[c]])) })));
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    Object.assign(document.createElement("a"), { href: url, download: `energie_co2_${year}.csv` }).click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="page">
      <Panel
        title="Explorer les données"
        subtitle={`${rows.length} lignes · cliquer sur un en-tête pour trier`}
        actions={<button className="btn primary" onClick={download}>⬇ Exporter en CSV</button>}
      >
        <div className="toolbar">
          <label className="field">
            <span>Recherche</span>
            <input type="search" placeholder="Nom de pays…" value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} />
          </label>
          <Select label="Année" value={year} onChange={(v) => { setYear(v); setPage(0); }} options={years.map((y) => ({ value: String(y), label: y }))} />
          <Select label="Type" value={type} onChange={(v) => { setType(v); setPage(0); }}
            options={[{ value: "pays", label: "Pays" }, { value: "region", label: "Régions" }, { value: "all", label: "Tous" }]} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {th("name", "Pays / région")}
                {COLS.map((c) => th(c, `${METRICS[c].label} (${METRICS[c].unit})`))}
              </tr>
            </thead>
            <tbody>
              {view.map((r) => (
                <tr key={r.country}>
                  <td>{r.name}</td>
                  {COLS.map((c) => <td key={c} className="num">{fmt(r[c], METRICS[c].digits)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="pager">
          <button className="btn" disabled={page === 0} onClick={() => setPage(page - 1)}>← Préc.</button>
          <span className="muted">Page {page + 1} / {pages}</span>
          <button className="btn" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>Suiv. →</button>
        </div>
      </Panel>

      <Panel title="Sources & méthodologie">
        <div className="method">
          <p><strong>Sources.</strong> Our World in Data — jeux <em>CO₂ and Greenhouse Gas Emissions</em> (Global Carbon Project) et <em>Energy</em> (Energy Institute Statistical Review, Ember, EIA). Fichiers CSV publics sur GitHub (owid/co2-data, owid/energy-data).</p>
          <p><strong>Préparation.</strong> Script Python <code>scripts/prepare_data.py</code> : sélection de 36 indicateurs, fusion des deux jeux par pays et année, période 1990–2025, 220 pays et 12 régions, calcul du PIB par habitant. Résultat : <code>public/data/energy_co2.csv</code>.</p>
          <p><strong>Limites.</strong> Le PIB s'arrête en 2022 ; certaines séries énergétiques des petits pays sont incomplètes (le tableau de bord affiche alors la dernière valeur disponible et son année). Les émissions sont territoriales (hors changement d'usage des sols).</p>
        </div>
      </Panel>
    </div>
  );
}
