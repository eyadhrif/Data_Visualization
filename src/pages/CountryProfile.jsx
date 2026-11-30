// Page 2 — Profil pays : KPI comparés au monde, CO₂ par source, mix électrique, flux d'énergie
import { useMemo } from "react";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
} from "recharts";
import EnergySankey, { buildSankey } from "../components/EnergySankey";
import { Panel, Kpi, CountryPicker, ChartTip, LegendRow } from "../components/ui";
import { latest, valueAt } from "../lib/data";
import { SOURCES, sourceColor } from "../lib/theme";
import { fmt, compact, delta } from "../lib/format";

const CO2_SRC = [
  { key: "coal_co2", label: "Charbon", src: "coal" },
  { key: "oil_co2", label: "Pétrole", src: "oil" },
  { key: "gas_co2", label: "Gaz", src: "gas" },
  { key: "cement_co2", label: "Ciment", neutral: 0 },
  { key: "flaring_co2", label: "Torchage", neutral: 1 },
];

export default function CountryProfile({ db, pal, country, setCountry }) {
  const rows = db.byCountry.get(country) || [];
  const info = db.list.find((c) => c.country === country);

  const co2 = latest(db, country, "co2");
  const pc = latest(db, country, "co2_per_capita");
  const pcWorld = valueAt(db, "World", "co2_per_capita", pc.year);
  const ren = latest(db, country, "renewables_share_elec");
  const ren10 = valueAt(db, country, "renewables_share_elec", (ren.year || 0) - 10);
  const epc = latest(db, country, "energy_per_capita");
  const epcWorld = valueAt(db, "World", "energy_per_capita", epc.year);
  const share = latest(db, country, "share_global_co2");

  const mix = useMemo(
    () =>
      rows
        .filter((r) => r.fossil_share_elec != null || r.renewables_share_elec != null)
        .map((r) => {
          const o = { year: r.year };
          let sum = 0;
          for (const s of SOURCES.slice(0, 7)) {
            o[s.key] = r[`${s.key}_share_elec`] ?? 0;
            sum += o[s.key];
          }
          o.other = Math.max(0, 100 - sum);
          return o;
        }),
    [rows]
  );

  const sankeyRow = [...rows].reverse().find((r) => r.electricity_generation && r.fossil_share_elec != null);
  // Empilement : valeurs manquantes → 0 (sinon la pile s'interrompt)
  const co2Rows = useMemo(
    () =>
      rows
        .filter((r) => CO2_SRC.some((s) => r[s.key] != null))
        .map((r) => ({ year: r.year, ...Object.fromEntries(CO2_SRC.map((s) => [s.key, r[s.key] ?? 0])) })),
    [rows]
  );
  const sankey = useMemo(() => buildSankey(sankeyRow, pal), [sankeyRow, pal]);

  return (
    <div className="page">
      <div className="toolbar">
        <CountryPicker db={db} value={country} onChange={setCountry} />
        <p className="muted">
          {info?.type === "region" ? "Agrégat régional" : "Pays"} · dernières données disponibles · comparaisons au niveau mondial
        </p>
      </div>

      <div className="kpis kpis-5">
        <Kpi label={`Émissions de CO₂ ${co2.year ?? ""}`} value={fmt(co2.value, co2.value < 100 ? 1 : 0)} unit="Mt"
          deltaPct={delta(co2.value, valueAt(db, country, "co2", 1990))} deltaLabel="depuis 1990" />
        <Kpi label={`CO₂ par habitant ${pc.year ?? ""}`} value={fmt(pc.value, 2)} unit="t"
          note={pcWorld && pc.value != null ? `${fmt((pc.value / pcWorld) * 100, 0)} % de la moyenne mondiale (${fmt(pcWorld, 1)} t)` : null} />
        <Kpi label={`Électricité renouvelable ${ren.year ?? ""}`} value={fmt(ren.value, 1)} unit="%"
          deltaPct={ren10 ? delta(ren.value, ren10) : null} deltaLabel="sur 10 ans" goodWhenDown={false} />
        <Kpi label={`Énergie par habitant ${epc.year ?? ""}`} value={fmt(epc.value, 0)} unit="kWh"
          note={epcWorld && epc.value != null ? `Monde : ${fmt(epcWorld, 0)} kWh` : null} />
        <Kpi label="Part des émissions mondiales" value={fmt(share.value, 2)} unit="%" />
      </div>

      <div className="grid-2">
        <Panel title="Émissions de CO₂ par source (Mt)" subtitle={`Combustibles fossiles et procédés industriels, 1990–${co2Rows.at(-1)?.year ?? ""} (dernière ventilation disponible).`}>
          <ResponsiveContainer width="100%" height={320}>
            <AreaChart data={co2Rows} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke={pal.grid} />
              <XAxis dataKey="year" stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} minTickGap={24} />
              <YAxis tickFormatter={compact} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} width={48} />
              <Tooltip content={<ChartTip unit="Mt" digits={1} />} />
              <Legend content={() => <LegendRow items={CO2_SRC.map((s) => ({ label: s.label, color: s.src ? sourceColor(pal, s.src) : pal.neutral[s.neutral] }))} />} />
              {CO2_SRC.map((s) => {
                const c = s.src ? sourceColor(pal, s.src) : pal.neutral[s.neutral];
                return <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stackId="1" stroke={pal.surface} strokeWidth={1} fill={c} fillOpacity={0.9} />;
              })}
            </AreaChart>
          </ResponsiveContainer>
        </Panel>

        <Panel title="Mix de production électrique (%)" subtitle="Part de chaque source dans l'électricité produite.">
          {mix.length ? (
            <ResponsiveContainer width="100%" height={320}>
              <AreaChart data={mix} margin={{ left: 0, right: 12, top: 8, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke={pal.grid} />
                <XAxis dataKey="year" stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} minTickGap={24} />
                <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} stroke={pal.axis} tick={{ fill: pal.ink2, fontSize: 12 }} width={50} unit=" %" />
                <Tooltip content={<ChartTip unit="%" digits={1} />} />
                <Legend content={() => <LegendRow items={SOURCES.map((s) => ({ label: s.label, color: sourceColor(pal, s.key) }))} />} />
                {SOURCES.map((s) => (
                  <Area key={s.key} type="monotone" dataKey={s.key} name={s.label} stackId="1" stroke={pal.surface} strokeWidth={1} fill={sourceColor(pal, s.key)} fillOpacity={0.9} />
                ))}
                <ReferenceLine y={50} stroke={pal.axis} strokeDasharray="3 3" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <p className="muted empty">Pas de données de mix électrique pour cette entité.</p>
          )}
        </Panel>
      </div>

      <Panel
        title={`Flux de production électrique${sankeyRow ? ` — ${sankeyRow.year}` : ""}`}
        subtitle={
          sankey
            ? `${fmt(sankey.total, sankey.total < 100 ? 1 : 0)} TWh produits, dont ${fmt(sankey.fossilShare * 100, 0)} % d'origine fossile. L'épaisseur de chaque flux est proportionnelle à l'énergie.`
            : ""
        }
      >
        <EnergySankey data={sankey} pal={pal} />
      </Panel>
    </div>
  );
}
