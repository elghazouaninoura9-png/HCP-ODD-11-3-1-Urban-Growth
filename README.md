# Urban Growth Analysis – SDG Indicator 11.3.1

**Study area:** Rabat–Salé–Skhirate-Témara, Morocco  
**Study period:** 2014–2024  
**Tools:** Google Earth Engine, JavaScript, Landsat 8, Random Forest, GHSL

## 1. Project Overview

This project investigates urban land expansion in the Rabat–Salé–Skhirate-Témara area of Morocco between 2014 and 2024.

The main objective is to estimate the built-up area growth rate and calculate **SDG Indicator 11.3.1 – Ratio of Land Consumption Rate to Population Growth Rate (LCRPGR)** using satellite imagery and geospatial analysis.

The workflow was developed using Google Earth Engine (GEE), Landsat 8 imagery, a Random Forest classifier, and GHSL data for reference and comparison.

## 2. Study Area

The study area covers three administrative units:

- Rabat
- Salé
- Skhirate-Témara

The total study area is approximately 1,934 km².

## 3. Data Sources

| Dataset | Purpose |
|---|---|
| Landsat 8 | Satellite imagery for 2014 and 2024 |
| GHSL | Built-up reference data and comparison |
| Population data | Population growth rate calculation |
| GAUL | Administrative boundaries |

## 4. Methodology

The workflow consists of the following steps:

1. **Study area definition:** Selection of the three administrative units.
2. **Satellite image preprocessing:** Filtering Landsat 8 imagery, cloud and cloud-shadow masking, and reflectance scaling.
3. **Image compositing:** Creation of median composites for the two study periods.
4. **Spectral indices:** Calculation of NDBI, NDVI and MNDWI.
5. **Feature preparation:** Combination of spectral bands and indices.
6. **Random Forest classification:** Classification of the study area into built-up and non-built-up classes.
7. **Accuracy assessment:** Evaluation against GHSL-derived reference labels.
8. **Urban growth analysis:** Estimation of built-up area, LCR and LCRPGR.

## 5. Results

### Random Forest classification

| Metric | 2014 | 2024 |
|---|---:|---:|
| Overall Accuracy | 93.67% | 92.53% |
| Kappa | 0.8735 | 0.8502 |

### SDG Indicator 11.3.1

The selected probability threshold was 0.93.

| Metric | Result |
|---|---:|
| Built-up area (2014) | 101.24 km² |
| Built-up area (2024) | 103.88 km² |
| Land Consumption Rate (LCR) | 0.00257 |
| Population Growth Rate (PGR) | 0.01090 |
| LCRPGR | 0.2359 |

**Main finding:** The estimated growth rate of built-up land consumption was lower than the population growth rate during the study period.

### GHSL comparison

GHSL data were used as a reference and comparison dataset.

| Metric | Result |
|---|---:|
| Interpolated built-up surface (2014) | 32.54 km² |
| Interpolated built-up surface (2024) | 36.30 km² |
| GHSL-based LCRPGR | 1.0048 |

## 6. Limitations

- GHSL reference years (2015, 2020 and 2025) do not exactly match the Landsat study years (2014 and 2024).
- The 2014 and 2024 GHSL values were estimated through temporal interpolation.
- Accuracy metrics measure agreement with GHSL-derived reference labels and should not be interpreted as independent ground-truth accuracy.
- The selected probability threshold influences the estimated built-up area and the final indicator.
- Differences in spatial resolution and data definitions may explain discrepancies between Landsat-based and GHSL-based estimates.

## 7. Technologies

- Google Earth Engine
- JavaScript
- Landsat 8
- Random Forest
- GHSL
- Remote Sensing
- GIS and Spatial Analysis
- Sustainable Development Goals (SDGs)

## 8. Project Structure

```text
HCP-ODD-11-3-1-Urban-Growth/
├── README.md
├── code/
│   └── HCP_ODD_11_3_1.js
├── results/
└── figures/
```

## 9. Author

**Noura El Ghazouani**  
Master's student in Data Science and Engineering  
Faculté des Sciences de Rabat – Université Mohammed V, Morocco

---

## Urban Classification Maps

### Built-up Area — 2014
![Built-up classification 2014](figures/BuiltUp_RF_2014%20(1).png)

### Built-up Area — 2024
![Built-up classification 2024](figures/BuiltUp_RF_2024%20(1).png)
