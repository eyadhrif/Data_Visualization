// Page 1 — Vue mondiale : KPI, carte animée, top émetteurs, tendance par continent
import { useEffect, useMemo, useState } from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, Cell, LabelList,
} from "recharts";
import WorldMap from "../components/WorldMap";
import { Panel, Kpi, Select, ChartTip, LegendRow } from "../components/ui";
import { METRICS, CONTINENTS, latest, valueAt } from "../lib/data";
import { fmt, compact, delta } from "../lib/format";

const MAP_METRICS = ["co2_per_capita", "co2", "renewables_share_elec", "low_carbon_share_elec", "energy_per_capita", "co2_per_gdp"];

export default function Overview({ db, pal, onOpenCountry, country }) {
  const lastYear = db.years[db.years.length - 1];
  const [metric, setMetric] = useState("co2_per_capita");
  const [year, setYear] = useState(lastYear);
  const [playing, setPlaying] = useState(false);
  const meta = METRICS[metric];

  // Animation temporelle de la carte
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setYear((y) => {
        if (y >= lastYear) {
          setPlaying(false);
          return lastYear;
        }
        return y + 1;
      });
    }, 450);
    return () => clearInterval(id);
  }, [playing, lastYear]);

  const w = (m, y) => valueAt(db, "World", m, y);
  const co2Now = w("co2", lastYear), co2_1990 = w("co2", 1990);
  const renElec = latest(db, "World", "renewables_share_elec");
  const renElec2015 = valueAt(db, "World", "renewables_share_elec", 2015);
  const renEnergy = latest(db, "World", "renewables_share_energy");

  const top = useMemo(() => {
    return db.list
      .filter((c) => c.type === "pays")
      .map((c) => ({ country: c.country, name: c.name, value: valueAt(db, c.country, "co2", year) }))
      .filter((d) => d.value != null)
      .sort((a, b) => b.value - a.value)
      .slice(0, 10);
  }, [db, year]);
  const worldYear = w("co2", year);

  const continents = useMemo(
    () =>
      db.years.map((y) => {
        const row = { year: y };
        for (const c of CONTINENTS) row[c] = valueAt(db, c, "co2", y);
        return row;
      }),
    [db]
  );
  const contName = Object.fromEntries(CONTINENTS.map((c) => [c, db.list.find((x) => x.country === c)?.name]));

  return (
    <div className="page">
      <div className="kpis">
        <Kpi
          label={`CO₂ mondial ${lastYear}`}
          value={fmt(co2Now / 1000, 1)}
          unit="Gt"
          deltaPct={delta(co2Now, co2_1990)}
          deltaLabel="depuis 1990"
        />
        <Kpi
          label="CO₂ par habitant (monde)"
          value={fmt(w("co2_per_capita", lastYear), 2)}
          unit="t"
          deltaPct={delta(w("co2_per_capita", lastYear), w("co2_per_capita", 1990))}
          deltaLabel="depuis 1990"
        />
        <Kpi
          label={`Électricité renouvelable ${renElec.year}`}
          value={fmt(renElec.value, 1)}
          unit="%"
          deltaPct={delta(renElec.value, renElec2015)}
          deltaLabel="depuis 2015"
          goodWhenDown={false}
        />
        <Kpi
          label={`Renouvelables dans l'énergie primaire ${renEnergy.year}`}
          value={fmt(renEnergy.value, 1)}
          unit="%"
          note="L'électricité verdit plus vite que l'énergie totale (transport, chaleur, industrie)."
        />
      </div>

      <Panel
        title={`${meta.label} — ${year}`}
        subtitle="Survoler un pays pour le détail, cliquer pour ouvrir son profil. Classes par quantiles (≈ même nombre de pays par couleur)."
        actions={
          <>
            <Select value={metric} onChange={setMetric} options={MAP_METRICS.map((m) => ({ value: m, label: METRICS[m].label }))} />
          </>
        }
      >
        <WorldMap db={db} metric={metric} meta={meta} year={year} pal={pal} selected={country} onSelect={onOpenCountry} />
        <div className="timeline">
          <button className="btn" onClick={() => { if (year >= lastYear) setYear(db.years[0]); setPlaying((p) => !p); }}>
            {playing ? "❚❚ Pause" : "▶ Animer"}
          </button>
          <input
            type="range"
            min={db.years[0]}
            max={lastYear}
            value={year}
            onChange={(e) => { setPlaying(false); setYear(+e.target.value); }}
            aria-label="Année"
          />
          <strong className="year-badge">{year}</strong>
        </div>
      </Panel>

      <div className="grid-2">
        <Panel title={`Top 10 des émetteurs — ${year}`} subtitle={`Ces 10 pays représentent ${fmt((top.reduce((s, d) => s + d.value, 0) / worldYear) * 100, 0)} % du CO₂ mondial.`}>
          <ResponsiveContainer width="100%" height={340}>
            <BarChart data={top} layout="vertical" margin={{ left: 8, right: 56, top: 4, bottom: 4 }} barCategoryGap={6}>
              <CartesianGrid horizontal={false} stroke={pal.grid} />
              <XAxis type="number" tickFormatter={compact} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} />
              <YAxis type="category" dataKey="name" width={118} stroke={pal.axis} tick={{ fill: pal.ink, fontSize: 12 }} />
              <Tooltip cursor={{ fill: pal.grid, opacity: 0.5 }} content={<ChartTip unit="Mt" digits={0} />} />
              <Bar dataKey="value" name="CO₂" radius={[0, 4, 4, 0]} onClick={(d) => onOpenCountry(d.country)} className="clickable">
                {top.map((d) => (
                  <Cell key={d.country} fill={d.country === country ? pal.series[1] : pal.series[0]} />
                ))}
                <LabelList dataKey="value" position="right" formatter={(v) => fmt(v, 0)} fill={pal.ink2} fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Émissions de CO₂ par continent (Mt)" subtitle="L'Asie concentre l'essentiel de la hausse depuis 1990 ; l'Europe baisse.">
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={continents} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke={pal.grid} />
              <XAxis dataKey="year" stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} minTickGap={24} />
              <YAxis tickFormatter={compact} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} width={48} />
              <Tooltip content={<ChartTip unit="Mt" digits={0} />} />
              <Legend content={() => <LegendRow items={CONTINENTS.map((c, i) => ({ label: contName[c], color: pal.series[i] }))} />} />
              {CONTINENTS.map((c, i) => (
                <Line key={c} type="monotone" dataKey={c} name={contName[c]} stroke={pal.series[i]} strokeWidth={2} dot={false} />
              ))}
            </LineChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
