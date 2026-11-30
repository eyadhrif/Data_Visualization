// Application : chargement des données, navigation par onglets, état partagé (pays, thème)
import { useEffect, useState } from "react";
import { loadData } from "./lib/data";
import { useTheme } from "./lib/theme";
import Overview from "./pages/Overview";
import CountryProfile from "./pages/CountryProfile";
import Compare from "./pages/Compare";
import Decision from "./pages/Decision";
import DataTable from "./pages/DataTable";

const TABS = [
  { id: "monde", label: "Vue mondiale", icon: "◎" },
  { id: "pays", label: "Profil pays", icon: "⌂" },
  { id: "comparer", label: "Comparer", icon: "⇄" },
  { id: "decision", label: "Aide à la décision", icon: "◆" },
  { id: "donnees", label: "Données", icon: "▤" },
];

export default function App() {
  const { mode, pal, toggle } = useTheme();
  const [db, setDb] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("monde");
  const [country, setCountry] = useState("Tunisia");

  useEffect(() => {
    loadData(`${import.meta.env.BASE_URL}data/energy_co2.csv`).then(setDb).catch((e) => setError(e.message));
  }, []);

  const openCountry = (c) => {
    setCountry(c);
    setTab("pays");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo" aria-hidden>
            <svg viewBox="0 0 32 32" width="30" height="30">
              <circle cx="16" cy="16" r="14" fill="none" stroke="currentColor" strokeWidth="2.5" />
              <path d="M9 19c3-7 8-9 14-9-1 7-5 12-12 12" fill="currentColor" opacity=".9" />
            </svg>
          </div>
          <div>
            <h1>Observatoire de la transition énergétique</h1>
            <p>Émissions de CO₂ et mix énergétique · 220 pays · 1990–2025</p>
          </div>
        </div>
        <button className="btn ghost theme-btn" onClick={toggle} aria-label="Changer de thème">
          {mode === "dark" ? "☀ Clair" : "☾ Sombre"}
        </button>
      </header>

      <nav className="tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? "tab active" : "tab"} onClick={() => setTab(t.id)}>
            <span aria-hidden>{t.icon}</span> {t.label}
          </button>
        ))}
      </nav>

      <main>
        {error && <p className="error">Impossible de charger les données : {error}</p>}
        {!db && !error && <div className="loading"><div className="spinner" /> Chargement des données…</div>}
        {db && tab === "monde" && <Overview db={db} pal={pal} country={country} onOpenCountry={openCountry} />}
        {db && tab === "pays" && <CountryProfile db={db} pal={pal} country={country} setCountry={setCountry} />}
        {db && tab === "comparer" && <Compare db={db} pal={pal} country={country} />}
        {db && tab === "decision" && <Decision db={db} pal={pal} country={country} setCountry={setCountry} />}
        {db && tab === "donnees" && <DataTable db={db} />}
      </main>

      <footer className="foot">
        Données : Our World in Data (Global Carbon Project, Energy Institute, Ember) · Projet de data visualisation 2026
      </footer>
    </div>
  );
}
