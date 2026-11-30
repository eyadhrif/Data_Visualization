"""
Préparation des données — Dashboard « Transition énergétique & CO2 »
Source : Our World in Data (OWID)
  - https://github.com/owid/co2-data    (owid-co2-data.csv)
  - https://github.com/owid/energy-data (owid-energy-data.csv)
Étapes : sélection des colonnes utiles, fusion pays/année, filtrage 1990+,
séparation pays / régions, export d'un CSV compact pour l'application React.
Usage : python scripts/prepare_data.py
"""
import pandas as pd
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "data_raw", ROOT / "public" / "data"
START_YEAR = 1990

CO2_COLS = ["country", "year", "iso_code", "population", "gdp", "co2", "co2_per_capita",
            "co2_per_gdp", "coal_co2", "oil_co2", "gas_co2", "cement_co2", "flaring_co2",
            "share_global_co2"]
ENERGY_COLS = ["country", "year", "primary_energy_consumption", "energy_per_capita",
               "renewables_share_energy", "fossil_share_energy", "electricity_generation",
               "renewables_share_elec", "low_carbon_share_elec", "fossil_share_elec",
               "coal_share_elec", "gas_share_elec", "oil_share_elec", "solar_share_elec",
               "wind_share_elec", "hydro_share_elec", "nuclear_share_elec",
               "coal_consumption", "oil_consumption", "gas_consumption", "nuclear_consumption",
               "hydro_consumption", "solar_consumption", "wind_consumption",
               "biofuel_consumption", "other_renewable_consumption"]
REGIONS = ["World", "Africa", "Asia", "Europe", "North America", "South America", "Oceania",
           "European Union (27)", "High-income countries", "Upper-middle-income countries",
           "Lower-middle-income countries", "Low-income countries"]

co2 = pd.read_csv(RAW / "co2.csv", usecols=CO2_COLS)
energy = pd.read_csv(RAW / "energy.csv", usecols=ENERGY_COLS)
df = co2.merge(energy, on=["country", "year"], how="left")
df = df[df["year"] >= START_YEAR]

is_country = df["iso_code"].notna() & ~df["iso_code"].astype(str).str.startswith("OWID")
is_region = df["country"].isin(REGIONS)
df = df[is_country | is_region].copy()
df["type"] = (is_country[df.index]).map({True: "pays", False: "region"})
df["gdp_per_capita"] = df["gdp"] / df["population"]

# Pays sans aucune donnée CO2 récente : retirés (micro-territoires)
recent = df[df["year"] >= 2015].groupby("country")["co2"].count()
df = df[df["country"].isin(recent[recent > 0].index)]

num = df.select_dtypes("number").columns.drop("year")
df[num] = df[num].round(3)
df = df.sort_values(["country", "year"])
df.to_csv(OUT / "energy_co2.csv", index=False)
print(f"{len(df)} lignes · {df.country.nunique()} entités · {df.year.min()}–{df.year.max()}")
print("Dernière année GDP :", df.dropna(subset=['gdp']).year.max())
