// Page 3 — Comparaison : évolution d'un indicateur pour plusieurs pays + nuage PIB/hab × CO₂/hab
import { useMemo, useState } from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ScatterChart, Scatter, ZAxis, Cell,
} from "recharts";
import { Panel, Select, CountryPicker, ChartTip, LegendRow } from "../components/ui";
import { METRICS, valueAt } from "../lib/data";
import { fmt, compact } from "../lib/format";

const LINE_METRICS = ["co2_per_capita", "co2", "renewables_share_elec", "low_carbon_share_elec", "fossil_share_elec", "energy_per_capita", "co2_per_gdp"];
const MAX = 5;

export default function Compare({ db, pal, country }) {
  const [selected, setSelected] = useState(() => [...new Set([country, "Morocco", "Egypt", "World"])].slice(0, MAX));
  const [metric, setMetric] = useState("co2_per_capita");
  const [add, setAdd] = useState("France");
  const meta = METRICS[metric];

  const names = Object.fromEntries(db.list.map((c) => [c.country, c.name]));
  const series = useMemo(
    () =>
      db.years.map((y) => {
        const o = { year: y };
        for (const c of selected) o[c] = valueAt(db, c, metric, y);
        return o;
      }),
    [db, selected, metric]
  );

  // Nuage de points : dernière année avec PIB
  const gdpYear = useMemo(() => {
    for (let i = db.years.length - 1; i >= 0; i--) if (valueAt(db, "France", "gdp_per_capita", db.years[i]) != null) return db.years[i];
    return db.years.at(-1);
  }, [db]);
  const scatter = useMemo(
    () =>
      db.list
        .filter((c) => c.type === "pays")
        .map((c) => ({
          country: c.country,
          name: c.name,
          x: valueAt(db, c.country, "gdp_per_capita", gdpYear),
          y: valueAt(db, c.country, "co2_per_capita", gdpYear),
          z: valueAt(db, c.country, "population", gdpYear),
        }))
        .filter((d) => d.x && d.y && d.z),
    [db, gdpYear]
  );
  // Couleur stable par entité sélectionnée (ordre d'ajout), jamais selon le rang
  const colorOf = (c) => pal.series[selected.indexOf(c)];

  return (
    <div className="page">
      <Panel
        title={`${meta.label} (${meta.unit})`}
        subtitle={`Jusqu'à ${MAX} pays ou régions. Cliquer sur une étiquette pour retirer une entité.`}
        actions={<Select value={metric} onChange={setMetric} options={LINE_METRICS.map((m) => ({ value: m, label: METRICS[m].label }))} />}
      >
        <div className="chips">
          {selected.map((c) => (
            <button key={c} className="chip" onClick={() => selected.length > 1 && setSelected(selected.filter((x) => x !== c))} title="Retirer">
              <span className="swatch" style={{ background: colorOf(c) }} /> {names[c]} <span aria-hidden>×</span>
            </button>
          ))}
          {selected.length < MAX && (
            <div className="chip-add">
              <CountryPicker db={db} value={add} onChange={setAdd} label="" />
              <button className="btn" onClick={() => !selected.includes(add) && setSelected([...selected, add])}>+ Ajouter</button>
            </div>
          )}
        </div>
        <ResponsiveContainer width="100%" height={360}>
          <LineChart data={series} margin={{ left: 0, right: 16, top: 8, bottom: 4 }}>
            <CartesianGrid vertical={false} stroke={pal.grid} />
            <XAxis dataKey="year" stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} minTickGap={24} />
            <YAxis tickFormatter={compact} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} width={52} />
            <Tooltip content={<ChartTip unit={meta.unit} digits={meta.digits} />} />
            <Legend content={() => <LegendRow items={selected.map((c) => ({ label: names[c], color: colorOf(c) }))} />} />
            {selected.map((c) => (
              <Line key={c} dataKey={c} name={names[c]} stroke={colorOf(c)} strokeWidth={c === country ? 3 : 2} dot={false} connectNulls type="monotone" />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Panel>

      <Panel
        title={`Richesse et émissions — ${gdpYear}`}
        subtitle="Chaque bulle est un pays (taille = population, axes logarithmiques). Pays sélectionnés en couleur. Les pays sous la masse du nuage produisent plus de richesse pour moins de CO₂."
      >
        <ResponsiveContainer width="100%" height={420}>
          <ScatterChart margin={{ left: 8, right: 16, top: 8, bottom: 24 }}>
            <CartesianGrid stroke={pal.grid} />
            <XAxis type="number" dataKey="x" name="PIB/hab" scale="log" domain={[500, 150000]} ticks={[1000, 3000, 10000, 30000, 100000]}
              tickFormatter={(v) => `${compact(v)} $`} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }}
              label={{ value: "PIB par habitant ($ int. 2011, échelle log)", position: "insideBottom", offset: -14, fill: pal.ink2, fontSize: 12 }} />
            <YAxis type="number" dataKey="y" name="CO₂/hab" scale="log" domain={[0.03, 60]} ticks={[0.1, 0.3, 1, 3, 10, 30]}
              tickFormatter={(v) => fmt(v, v < 1 ? 1 : 0)} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }}
              label={{ value: "t CO₂ / hab", angle: -90, position: "insideLeft", fill: pal.ink2, fontSize: 12 }} />
            <ZAxis type="number" dataKey="z" range={[20, 900]} />
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const d = payload[0].payload;
                return (
                  <div className="tip">
                    <div className="tip-title">{d.name}</div>
                    <div className="tip-row"><span className="tip-name">PIB/hab</span><span className="tip-val">{fmt(d.x, 0)} $</span></div>
                    <div className="tip-row"><span className="tip-name">CO₂/hab</span><span className="tip-val">{fmt(d.y, 2)} t</span></div>
                    <div className="tip-row"><span className="tip-name">Population</span><span className="tip-val">{compact(d.z)}</span></div>
                  </div>
                );
              }}
            />
            <Scatter data={[...scatter].sort((a, b) => selected.includes(a.country) - selected.includes(b.country))}>
              {[...scatter].sort((a, b) => selected.includes(a.country) - selected.includes(b.country)).map((d) => {
                const sel = selected.includes(d.country);
                return <Cell key={d.country} fill={sel ? colorOf(d.country) : pal.muted} fillOpacity={sel ? 0.95 : 0.55} stroke={pal.surface} strokeWidth={sel ? 2 : 0.5} />;
              })}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </Panel>
    </div>
  );
}
