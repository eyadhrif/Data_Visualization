// Page 4 — Aide à la décision : trajectoire vers un objectif, découplage, pays de référence, recommandations
import { useMemo, useState } from "react";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ReferenceLine,
  BarChart, Bar, Cell, LabelList,
} from "recharts";
import { Panel, Kpi, CountryPicker, ChartTip, Insight, LegendRow } from "../components/ui";
import { latest, valueAt, linearFit } from "../lib/data";
import { fmt } from "../lib/format";

const WINDOW = 10; // années utilisées pour la tendance

export default function Decision({ db, pal, country, setCountry }) {
  const [target, setTarget] = useState(35);
  const [targetYear, setTargetYear] = useState(2030);
  const names = Object.fromEntries(db.list.map((c) => [c.country, c.name]));
  const rows = db.byCountry.get(country) || [];

  // --- 1. Trajectoire renouvelables (électricité) ---
  const traj = useMemo(() => {
    const hist = rows.filter((r) => r.renewables_share_elec != null).map((r) => ({ x: r.year, y: r.renewables_share_elec }));
    if (hist.length < 3) return null;
    const last = hist.at(-1);
    const fit = linearFit(hist.filter((p) => p.x > last.x - WINDOW));
    const years = [];
    for (let y = hist[0].x; y <= Math.max(targetYear, last.x); y++) years.push(y);
    const data = years.map((y) => {
      const h = hist.find((p) => p.x === y);
      const o = { year: y, hist: h ? h.y : null };
      if (y >= last.x) {
        o.trend = Math.min(100, Math.max(0, y === last.x ? last.y : last.y + fit.slope * (y - last.x)));
        o.required = last.y + ((target - last.y) * (y - last.x)) / Math.max(1, targetYear - last.x);
      }
      return o;
    });
    const projected = Math.min(100, Math.max(0, last.y + fit.slope * (targetYear - last.x)));
    const requiredPace = (target - last.y) / Math.max(1, targetYear - last.x);
    return { data, last, pace: fit.slope, projected, requiredPace };
  }, [rows, target, targetYear]);

  // --- 2. Découplage PIB / CO₂ (indice 2000 = 100) ---
  const decoupling = useMemo(() => {
    const base = rows.find((r) => r.year === 2000);
    if (!base?.gdp || !base?.co2) return null;
    return rows
      .filter((r) => r.year >= 2000)
      .map((r) => ({
        year: r.year,
        gdp: r.gdp ? (r.gdp / base.gdp) * 100 : null,
        co2: r.co2 ? (r.co2 / base.co2) * 100 : null,
        pop: r.population ? (r.population / base.population) * 100 : null,
      }));
  }, [rows]);
  const lastGdp = decoupling?.filter((d) => d.gdp != null).at(-1);

  // --- 3. Pays de référence : plus forte progression des renouvelables (10 ans) ---
  const champions = useMemo(() => {
    const lastY = db.years.at(-1);
    const out = [];
    for (const c of db.list) {
      if (c.type !== "pays") continue;
      const now = latest(db, c.country, "renewables_share_elec", lastY);
      const gen = latest(db, c.country, "electricity_generation", lastY);
      if (now.value == null || !gen.value || gen.value < 10) continue; // pays > 10 TWh produits
      const before = valueAt(db, c.country, "renewables_share_elec", now.year - WINDOW);
      if (before == null) continue;
      out.push({ country: c.country, name: c.name, gain: now.value - before, now: now.value });
    }
    out.sort((a, b) => b.gain - a.gain);
    const top = out.slice(0, 10);
    const rank = out.findIndex((d) => d.country === country);
    if (rank >= 10) top.push(out[rank]);
    return { top, rank, total: out.length };
  }, [db, country]);

  // --- 4. Recommandations (règles simples sur les indicateurs) ---
  const insights = useMemo(() => {
    const L = (m) => latest(db, country, m);
    const list = [];
    const gas = L("gas_share_elec"), coal = L("coal_share_elec"), oil = L("oil_share_elec");
    const dominant = [["gaz", gas], ["charbon", coal], ["pétrole", oil]].sort((a, b) => (b[1].value || 0) - (a[1].value || 0))[0];
    if (dominant[1].value > 60)
      list.push({ tone: "bad", icon: "⚠", title: `Dépendance au ${dominant[0]} : ${fmt(dominant[1].value, 0)} % de l'électricité`,
        text: "Un mix aussi concentré expose le pays aux chocs de prix et d'approvisionnement. Priorité : diversifier la production." });
    if (traj) {
      if (traj.projected >= target)
        list.push({ tone: "good", icon: "✓", title: `Objectif ${target} % atteignable d'ici ${targetYear}`,
          text: `Au rythme actuel (+${fmt(traj.pace, 2)} pt/an), la part renouvelable atteindrait ${fmt(traj.projected, 0)} %. Maintenir l'effort.` });
      else
        list.push({ tone: "bad", icon: "⚠", title: `Objectif ${target} % hors d'atteinte au rythme actuel`,
          text: `Projection ${targetYear} : ${fmt(traj.projected, 1)} %. Il faut +${fmt(traj.requiredPace, 1)} pt/an, soit ${traj.pace > 0.05 ? `${fmt(traj.requiredPace / traj.pace, 0)} fois` : "bien plus que"} le rythme des ${WINDOW} dernières années.` });
    }
    const pc = L("co2_per_capita"), pcW = valueAt(db, "World", "co2_per_capita", pc.year);
    if (pc.value != null && pcW)
      list.push(pc.value < pcW
        ? { tone: "info", icon: "ℹ", title: `Émissions par habitant sous la moyenne mondiale (${fmt(pc.value, 1)} t vs ${fmt(pcW, 1)} t)`,
            text: "Marge pour un développement bas carbone : orienter la croissance de la demande vers des sources propres plutôt que fossiles." }
        : { tone: "bad", icon: "⚠", title: `Émissions par habitant au-dessus de la moyenne mondiale (${fmt(pc.value, 1)} t vs ${fmt(pcW, 1)} t)`,
            text: "Réduire en priorité les secteurs les plus émetteurs (électricité au charbon, transport)." });
    if (lastGdp && lastGdp.gdp != null && lastGdp.co2 != null)
      list.push(lastGdp.gdp > lastGdp.co2
        ? { tone: "good", icon: "✓", title: "Croissance plus rapide que les émissions depuis 2000",
            text: `PIB indice ${fmt(lastGdp.gdp, 0)} contre CO₂ indice ${fmt(lastGdp.co2, 0)} (${lastGdp.year}) : découplage ${lastGdp.co2 < 100 ? "absolu" : "relatif"}.` }
        : { tone: "bad", icon: "⚠", title: "Émissions plus rapides que la croissance économique",
            text: "Chaque point de PIB coûte de plus en plus de CO₂ : améliorer l'efficacité énergétique est un levier prioritaire." });
    if (champions.top[0])
      list.push({ tone: "info", icon: "★", title: `Pays de référence : ${champions.top[0].name}`,
        text: `+${fmt(champions.top[0].gain, 0)} points d'électricité renouvelable en ${WINDOW} ans. Un exemple concret dont les choix de politique énergétique méritent d'être étudiés.` });
    return list;
  }, [db, country, traj, target, targetYear, lastGdp, champions]);

  const axis = { stroke: pal.axis, tick: { fill: pal.ink2, fontSize: 12 } };

  return (
    <div className="page">
      <div className="toolbar">
        <CountryPicker db={db} value={country} onChange={setCountry} />
        <label className="field">
          <span>Objectif renouvelables : <strong>{target} %</strong></span>
          <input type="range" min={10} max={100} step={5} value={target} onChange={(e) => setTarget(+e.target.value)} />
        </label>
        <label className="field">
          <span>Horizon : <strong>{targetYear}</strong></span>
          <input type="range" min={2028} max={2050} step={1} value={targetYear} onChange={(e) => setTargetYear(+e.target.value)} />
        </label>
      </div>

      <div className="grid-2 decision-top">
        <Panel title="Recommandations" subtitle="Générées automatiquement à partir des indicateurs du pays.">
          <div className="insights">
            {insights.map((i) => (
              <Insight key={i.title} tone={i.tone} icon={i.icon} title={i.title}>{i.text}</Insight>
            ))}
          </div>
        </Panel>

        <Panel
          title={`Trajectoire : électricité renouvelable → ${target} % en ${targetYear}`}
          subtitle={`Tendance calculée par régression linéaire sur les ${WINDOW} dernières années.`}
        >
          {traj ? (
            <>
              <div className="kpis kpis-mini">
                <Kpi label={`Aujourd'hui (${traj.last.x})`} value={fmt(traj.last.y, 1)} unit="%" />
                <Kpi label="Rythme observé" value={`${traj.pace >= 0 ? "+" : ""}${fmt(traj.pace, 2)}`} unit="pt/an" />
                <Kpi label="Rythme nécessaire" value={`+${fmt(traj.requiredPace, 2)}`} unit="pt/an" />
                <Kpi label={`Projection ${targetYear}`} value={fmt(traj.projected, 1)} unit="%" />
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={traj.data} margin={{ left: 0, right: 16, top: 12, bottom: 4 }}>
                  <CartesianGrid vertical={false} stroke={pal.grid} />
                  <XAxis dataKey="year" {...axis} minTickGap={24} />
                  <YAxis domain={[0, (max) => Math.min(100, Math.max(target + 5, Math.ceil(max / 10) * 10))]} unit="%" {...axis} width={44} />
                  <Tooltip content={<ChartTip unit="%" digits={1} />} />
                  <Legend content={() => <LegendRow items={[{ label: "Historique", color: pal.series[0] }, { label: "Tendance actuelle", color: pal.series[0], dashed: true }, { label: "Trajectoire nécessaire", color: pal.series[1], dashed: true }]} />} />
                  <ReferenceLine y={target} stroke={pal.ink2} strokeDasharray="4 4" label={{ value: `Objectif ${target} %`, fill: pal.ink2, fontSize: 11, position: "insideTopLeft" }} />
                  <ReferenceLine x={targetYear} stroke={pal.axis} />
                  <Line dataKey="hist" name="Historique" stroke={pal.series[0]} strokeWidth={2.5} dot={false} connectNulls />
                  <Line dataKey="trend" name="Tendance actuelle" stroke={pal.series[0]} strokeWidth={2} strokeDasharray="5 4" dot={false} />
                  <Line dataKey="required" name="Trajectoire nécessaire" stroke={pal.series[1]} strokeWidth={2} strokeDasharray="2 3" dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </>
          ) : (
            <p className="muted empty">Données insuffisantes pour ce pays.</p>
          )}
        </Panel>
      </div>

      <div className="grid-2">
        <Panel
          title="Découplage : PIB, CO₂ et population (indice 2000 = 100)"
          subtitle="Si la courbe du PIB monte plus vite que celle du CO₂, l'économie se décarbone. (PIB disponible jusqu'en 2022.)"
        >
          {decoupling ? (
            <ResponsiveContainer width="100%" height={320}>
              <LineChart data={decoupling} margin={{ left: 0, right: 16, top: 8, bottom: 4 }}>
                <CartesianGrid vertical={false} stroke={pal.grid} />
                <XAxis dataKey="year" {...axis} minTickGap={24} />
                <YAxis {...axis} width={44} />
                <Tooltip content={<ChartTip digits={0} />} />
                <Legend content={() => <LegendRow items={[{ label: "PIB", color: pal.series[0] }, { label: "CO₂", color: pal.series[1] }, { label: "Population", color: pal.series[2] }]} />} />
                <ReferenceLine y={100} stroke={pal.axis} />
                <Line dataKey="gdp" name="PIB" stroke={pal.series[0]} strokeWidth={2} dot={false} />
                <Line dataKey="co2" name="CO₂" stroke={pal.series[1]} strokeWidth={2} dot={false} />
                <Line dataKey="pop" name="Population" stroke={pal.series[2]} strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="muted empty">PIB indisponible pour cette entité.</p>
          )}
        </Panel>

        <Panel
          title={`Champions de la transition (gain en ${WINDOW} ans, points de %)`}
          subtitle={`Pays produisant plus de 10 TWh. ${names[country]} : ${champions.rank >= 0 ? `${champions.rank + 1}ᵉ sur ${champions.total}` : "non classé"}.`}
        >
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={champions.top} layout="vertical" margin={{ left: 8, right: 48, top: 4, bottom: 4 }} barCategoryGap={5}>
              <CartesianGrid horizontal={false} stroke={pal.grid} />
              <XAxis type="number" {...axis} />
              <YAxis type="category" dataKey="name" width={120} stroke={pal.axis} tick={{ fill: pal.ink, fontSize: 12 }} />
              <Tooltip cursor={{ fill: pal.grid, opacity: 0.5 }} content={<ChartTip unit="pts" digits={1} />} />
              <Bar dataKey="gain" name="Gain" radius={[0, 4, 4, 0]}>
                {champions.top.map((d) => (
                  <Cell key={d.country} fill={d.country === country ? pal.series[1] : pal.series[5]} />
                ))}
                <LabelList dataKey="gain" position="right" formatter={(v) => `+${fmt(v, 0)}`} fill={pal.ink2} fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Panel>
      </div>
    </div>
  );
}
