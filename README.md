# Observatoire de la transition énergétique

Application web interactive (dashboard) de data visualisation : émissions de CO₂ et mix énergétique de 220 pays, 1990–2025, avec un module d'aide à la décision (trajectoire vers un objectif d'énergies renouvelables).

**Démo en ligne :** https://eyadhrif.github.io/Data_Visualization/ · **Rapport :** [report/report.pdf](report/report.pdf) · **Présentation :** https://eyadhrif.github.io/Data_Visualization/presentation.html

## Aperçu

### Vue mondiale
Carte choroplèthe animée (1990–2025), indicateurs clés et classes par quantiles.

![Vue mondiale](report/figures/overview.jpg)

### Profil pays
Évolution des émissions, mix électrique et flux énergétiques (Sankey) pour un pays.

![Profil pays](report/figures/profile.jpg)

### Comparer
Comparaison de plusieurs pays sur un même indicateur.

![Comparer](report/figures/compare.jpg)

### Aide à la décision
Recommandations automatiques, trajectoire vers un objectif de renouvelables (régression linéaire), découplage PIB/CO₂ et champions de la transition.

![Aide à la décision](report/figures/decision.jpg)

## Lancer l'application

Prérequis : [Node.js](https://nodejs.org) 22 ou plus.

```bash
npm install      # installe les dépendances (une seule fois)
npm run dev      # lance l'application → ouvrir http://localhost:5173
```

Version de production : `npm run build` puis `npm run preview`.

## Déploiement

L'application est déployée automatiquement sur GitHub Pages à chaque push sur `main` (workflow `.github/workflows/deploy.yml`). Activer une fois : *Settings → Pages → Source : GitHub Actions*.

## Structure du projet

```
energie-dashboard/
├── data_raw/                 Données brutes Our World in Data (co2.csv, energy.csv)
├── report/                   Rapport (PDF + source LaTeX + figures)
├── scripts/prepare_data.py   Nettoyage + fusion → public/data/energy_co2.csv
├── public/data/energy_co2.csv  Données utilisées par l'application (8 352 lignes)
└── src/
    ├── App.jsx               Navigation par onglets, chargement des données, thème
    ├── lib/data.js           Lecture du CSV, indicateurs, régression linéaire
    ├── lib/theme.js          Palettes clair/sombre (accessibles aux daltoniens)
    ├── lib/format.js         Formatage des nombres (fr-FR)
    ├── components/           Carte du monde, Sankey, KPI, légendes, infobulles
    └── pages/                Vue mondiale · Profil pays · Comparer · Aide à la décision · Données
```

## Rapport

- `report/report.pdf` : rapport du projet (6 pages)
- `report/report.tex` : source LaTeX (`pdflatex report.tex`), figures dans `report/figures/`

## Régénérer les données

```bash
pip install pandas
python scripts/prepare_data.py
```

## Technologies

React 19, Vite, Recharts (graphiques), d3-geo + TopoJSON (carte), PapaParse (CSV).

## Sources

Our World in Data — https://github.com/owid/co2-data et https://github.com/owid/energy-data (Global Carbon Project, Energy Institute, Ember).
