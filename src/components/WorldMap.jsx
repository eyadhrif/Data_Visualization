// Carte choroplèthe mondiale (d3-geo + TopoJSON), échelle séquentielle à 7 classes
import { useMemo, useState } from "react";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import countries from "i18n-iso-countries";
import { latest } from "../lib/data";
import { fmt } from "../lib/format";

const W = 960, H = 470;
const geo = feature(world, world.objects.countries).features.filter((f) => f.id !== "010"); // sans Antarctique
const projection = geoNaturalEarth1().fitSize([W, H], { type: "FeatureCollection", features: geo });
const path = geoPath(projection);
const shapes = geo.map((f) => ({ iso: countries.numericToAlpha3(f.id), d: path(f), name: f.properties.name }));

// Bornes par quantiles → chaque couleur couvre ~1/7 des pays (lecture plus fine qu'une échelle linéaire)
function quantileBreaks(values, k) {
  const v = [...values].sort((a, b) => a - b);
  return Array.from({ length: k - 1 }, (_, i) => v[Math.floor(((i + 1) / k) * (v.length - 1))]);
}

export default function WorldMap({ db, metric, meta, year, pal, selected, onSelect }) {
  const [hover, setHover] = useState(null);

  const { values, breaks } = useMemo(() => {
    const values = new Map();
    for (const c of db.list) {
      if (c.type !== "pays") continue;
      const l = latest(db, c.country, metric, year);
      if (l.value != null && l.year >= year - 3) values.set(c.iso, { ...l, country: c.country, name: c.name });
    }
    const nums = [...values.values()].map((x) => x.value);
    return { values, breaks: nums.length ? quantileBreaks(nums, pal.seq.length) : [] };
  }, [db, metric, year, pal.seq.length]);

  const colorOf = (v) => {
    if (v == null) return pal.nodata;
    let i = 0;
    while (i < breaks.length && v > breaks[i]) i++;
    return pal.seq[i];
  };

  return (
    <div className="map-wrap" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="map" role="img" aria-label={`Carte : ${meta.label} en ${year}`}>
        {shapes.map((s, i) => {
          const v = values.get(s.iso);
          const isSel = v && v.country === selected;
          return (
            <path
              key={i}
              d={s.d}
              fill={colorOf(v?.value)}
              stroke={isSel ? pal.ink : pal.surface}
              strokeWidth={isSel ? 1.6 : 0.5}
              className={v ? "map-country" : ""}
              onMouseMove={(e) => {
                const r = e.currentTarget.ownerSVGElement.getBoundingClientRect();
                setHover({ x: e.clientX - r.left, y: e.clientY - r.top, name: v?.name || s.name, v });
              }}
              onClick={() => v && onSelect?.(v.country)}
            />
          );
        })}
      </svg>

      {hover && (
        <div className="tip map-tip" style={{ left: hover.x + 14, top: hover.y + 10 }}>
          <div className="tip-title">{hover.name}</div>
          {hover.v ? (
            <div className="tip-row">
              <span className="tip-name">{meta.label}</span>
              <span className="tip-val">
                {fmt(hover.v.value, meta.digits)} {meta.unit}
                {hover.v.year !== year && <span className="muted"> ({hover.v.year})</span>}
              </span>
            </div>
          ) : (
            <div className="muted">Pas de donnée</div>
          )}
          {hover.v && <div className="tip-hint">Cliquer pour ouvrir le profil</div>}
        </div>
      )}

      <div className="map-legend" aria-label="Légende">
        <span className="muted">{meta.unit}</span>
        {pal.seq.map((c, i) => (
          <div key={c} className="legend-step">
            <span style={{ background: c }} />
            <small>
              {i < breaks.length ? `≤ ${fmt(breaks[i], meta.digits > 1 ? 1 : 0)}` : `> ${fmt(breaks[breaks.length - 1], meta.digits > 1 ? 1 : 0)}`}
            </small>
          </div>
        ))}
        <div className="legend-step">
          <span style={{ background: pal.nodata }} />
          <small>n.d.</small>
        </div>
      </div>
    </div>
  );
}
