// Diagramme de Sankey : flux de production électrique  sources → familles → production totale (TWh)
import { ResponsiveContainer, Sankey, Tooltip, Layer, Rectangle } from "recharts";
import { SOURCES, sourceColor } from "../lib/theme";
import { fmt } from "../lib/format";

export function buildSankey(row, pal) {
  if (!row) return null;
  const gen = row.electricity_generation;
  const shares = Object.fromEntries(SOURCES.slice(0, 7).map((s) => [s.key, row[`${s.key}_share_elec`] || 0]));
  shares.other = Math.max(0, 100 - Object.values(shares).reduce((a, b) => a + b, 0));
  const src = SOURCES.map((s) => ({ ...s, value: (shares[s.key] / 100) * gen })).filter((s) => s.value > gen * 0.002);
  if (!src.length) return null;

  const nodes = src.map((s) => ({ name: s.label, color: sourceColor(pal, s.key) }));
  const iFossil = nodes.push({ name: "Fossiles", color: pal.neutral[0] }) - 1;
  const iLow = nodes.push({ name: "Bas carbone", color: pal.series[5] }) - 1;
  const iTotal = nodes.push({ name: "Production électrique", color: pal.ink2 }) - 1;

  const links = src.map((s, i) => ({ source: i, target: s.fossil ? iFossil : iLow, value: s.value }));
  const fossil = src.filter((s) => s.fossil).reduce((a, s) => a + s.value, 0);
  const low = src.filter((s) => !s.fossil).reduce((a, s) => a + s.value, 0);
  if (fossil > 0) links.push({ source: iFossil, target: iTotal, value: fossil });
  if (low > 0) links.push({ source: iLow, target: iTotal, value: low });

  // Retire un nœud de famille vide puis ré-indexe
  const used = new Set(links.flatMap((l) => [l.source, l.target]));
  const map = new Map();
  const keep = nodes.filter((_, i) => used.has(i) && map.set(i, map.size));
  return {
    nodes: keep,
    links: links.map((l) => ({ ...l, source: map.get(l.source), target: map.get(l.target) })),
    total: fossil + low,
    fossilShare: fossil / (fossil + low),
  };
}

function Node({ x, y, width, height, payload, pal, total }) {
  const right = (payload.depth ?? 0) > 0;
  return (
    <Layer>
      <Rectangle x={x} y={y} width={width} height={height} fill={payload.color} radius={2} />
      <text
        x={right ? x + width + 8 : x - 8}
        y={y + height / 2}
        textAnchor={right ? "start" : "end"}
        dominantBaseline="middle"
        fontSize={12}
        fill={pal.ink}
      >
        {payload.name}
        <tspan fill={pal.ink2}> {fmt((payload.value / total) * 100, 0)} %</tspan>
      </text>
    </Layer>
  );
}

function Link({ sourceX, targetX, sourceY, targetY, sourceControlX, targetControlX, linkWidth, payload }) {
  return (
    <path
      d={`M${sourceX},${sourceY} C${sourceControlX},${sourceY} ${targetControlX},${targetY} ${targetX},${targetY}`}
      fill="none"
      stroke={payload.source.color}
      strokeOpacity={0.35}
      strokeWidth={Math.max(1, linkWidth)}
    />
  );
}

export default function EnergySankey({ data, pal }) {
  if (!data) return <p className="muted empty">Données de production électrique indisponibles pour ce pays.</p>;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <Sankey
        data={data}
        nodePadding={14}
        nodeWidth={10}
        margin={{ left: 140, right: 210, top: 10, bottom: 10 }}
        node={(p) => <Node {...p} pal={pal} total={data.total} />}
        link={<Link />}
        iterations={64}
      >
        <Tooltip
          content={({ active, payload }) => {
            if (!active || !payload?.length) return null;
            const p = payload[0];
            return (
              <div className="tip">
                <div className="tip-title">{p.name}</div>
                <div className="tip-row">
                  <span className="tip-val">{fmt(p.value, 2)} TWh</span>
                </div>
              </div>
            );
          }}
        />
      </Sankey>
    </ResponsiveContainer>
  );
}
