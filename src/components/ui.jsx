// Composants d'interface réutilisables
import { fmt } from "../lib/format";

export function Panel({ title, subtitle, actions, children, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <header className="panel-head">
          <div>
            {title && <h3>{title}</h3>}
            {subtitle && <p className="sub">{subtitle}</p>}
          </div>
          {actions && <div className="panel-actions">{actions}</div>}
        </header>
      )}
      <div className="panel-body">{children}</div>
    </section>
  );
}

// Tuile KPI : valeur principale + variation (icône + texte, jamais la couleur seule)
export function Kpi({ label, value, unit, deltaPct, deltaLabel, goodWhenDown = true, note }) {
  let tone = "neutral";
  if (deltaPct != null) {
    const down = deltaPct < 0;
    tone = down === goodWhenDown ? "good" : "bad";
  }
  return (
    <div className="kpi">
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">
        {value}
        {unit && <span className="kpi-unit"> {unit}</span>}
      </div>
      {deltaPct != null && (
        <div className={`kpi-delta ${tone}`}>
          <span aria-hidden>{deltaPct >= 0 ? "▲" : "▼"}</span> {deltaPct >= 0 ? "+" : ""}
          {fmt(deltaPct, 0)} % <span className="muted">{deltaLabel}</span>
        </div>
      )}
      {note && <div className="kpi-note">{note}</div>}
    </div>
  );
}

export function Select({ value, onChange, options, label }) {
  return (
    <label className="field">
      {label && <span>{label}</span>}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function CountryPicker({ db, value, onChange, label = "Pays", includeRegions = true }) {
  const opts = db.list.filter((c) => includeRegions || c.type === "pays");
  return (
    <Select
      label={label}
      value={value}
      onChange={onChange}
      options={[
        ...opts.filter((c) => c.type === "region").map((c) => ({ value: c.country, label: `◆ ${c.name}` })),
        ...opts.filter((c) => c.type === "pays").map((c) => ({ value: c.country, label: c.name })),
      ]}
    />
  );
}

// Infobulle commune aux graphiques Recharts
export function ChartTip({ active, payload, label, unit = "", digits = 1, labelFmt }) {
  if (!active || !payload?.length) return null;
  const items = payload.filter((p) => p.value != null);
  return (
    <div className="tip">
      <div className="tip-title">{labelFmt ? labelFmt(label) : label}</div>
      {items.map((p) => (
        <div className="tip-row" key={p.dataKey + p.name}>
          <span className="swatch" style={{ background: p.color || p.stroke || p.fill }} />
          <span className="tip-name">{p.name}</span>
          <span className="tip-val">
            {fmt(p.value, digits)} {unit}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Insight({ tone = "info", icon, title, children }) {
  return (
    <div className={`insight ${tone}`}>
      <div className="insight-icon" aria-hidden>
        {icon}
      </div>
      <div>
        <div className="insight-title">{title}</div>
        <div className="insight-text">{children}</div>
      </div>
    </div>
  );
}

// Légende maison : ordre fixe des séries et pastilles de couleur fiables (y compris aires empilées)
export function LegendRow({ items }) {
  return (
    <div className="legend-row">
      {items.map((i) => (
        <span key={i.label} className="legend-item">
          <span className={i.dashed ? "swatch dashed" : "swatch"} style={i.dashed ? { borderColor: i.color } : { background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  );
}
