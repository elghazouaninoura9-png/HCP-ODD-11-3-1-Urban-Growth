// ============================================================
// PROJET ODD 11.3.1 — RABAT-SALÉ-TÉMARA — LCRPGR 2014-2024
// Méthode : Landsat 8 + Random Forest (résultat principal)
//           GHSL (référence d'entraînement + contrôle indépendant)
// Auteur : Noura El Ghazouani
// ============================================================

// ============================================================
// 1. ZONE D'ÉTUDE
// ============================================================
var gaul = ee.FeatureCollection('FAO/GAUL/2015/level2');
var regions = gaul.filter(ee.Filter.eq('ADM0_NAME', 'Morocco'));
var aoiFC = regions.filter(ee.Filter.inList('ADM2_NAME',
  ['Rabat', 'Salé', 'Skhirate-Témara']));
var aoi = aoiFC.geometry();

Map.centerObject(aoi, 10);
Map.addLayer(aoiFC, {color: 'blue'}, 'AOI (GAUL)', false);

// CONTRÔLES AOI : doit afficher 3 entités. Si < 3, un nom ADM2 est faux.
print('Nb entités AOI (attendu : 3):', aoiFC.size());
print('Aire AOI (km²):', aoi.area(1000).divide(1e6));
// Pour voir les noms disponibles, décommenter :
// print('Noms ADM2:', regions.aggregate_array('ADM2_NAME'));

// ============================================================
// 2. POPULATION (RGPH 2014 / 2024 — HCP)
// ============================================================
var pop2014 = 572717 + 973418 + 572170;   // Rabat + Salé + Skhirate-Témara
var pop2024 = 506843 + 1078924 + 776479;
print('Pop 2014:', pop2014, '| Pop 2024:', pop2024);

var dt = 10;   // 2014 -> 2024, identique pour LCR et PGR
var PGR = ee.Number(pop2024).divide(pop2014).log().divide(dt);
print('PGR 2014-2024:', PGR);

// ============================================================
// 3. LANDSAT 8 (facteurs d'échelle + masque nuages, SAISON SÈCHE)
// ============================================================
function applyScaleFactors(image) {
  var optical = image.select('SR_B.').multiply(0.0000275).add(-0.2);
  return image.addBands(optical, null, true);
}

function maskClouds(image) {
  var qa = image.select('QA_PIXEL');
  var mask = qa.bitwiseAnd(1 << 3).eq(0)    // nuage
    .and(qa.bitwiseAnd(1 << 4).eq(0));      // ombre
  return image.updateMask(mask);
}

function getLandsatComposite(year, aoi) {
  var collection = ee.ImageCollection('LANDSAT/LC08/C02/T1_L2')
    .filterBounds(aoi)
    .filterDate(year + '-06-01', year + '-09-30')   // saison sèche
    .filter(ee.Filter.lt('CLOUD_COVER', 20))
    .map(applyScaleFactors)
    .map(maskClouds);
  print('Landsat 8 — nb images ' + year + ' (juin-sept):', collection.size());
  return collection.median().clip(aoi);
}

var img2014 = getLandsatComposite(2014, aoi);
var img2024 = getLandsatComposite(2024, aoi);

// ============================================================
// 4. INDICES + FEATURES
// ============================================================
function addIndices(img) {
  var ndbi  = img.normalizedDifference(['SR_B6', 'SR_B5']).rename('NDBI');
  var ndvi  = img.normalizedDifference(['SR_B5', 'SR_B4']).rename('NDVI');
  var mndwi = img.normalizedDifference(['SR_B3', 'SR_B6']).rename('MNDWI');
  return img.addBands([ndbi, ndvi, mndwi]);
}

var bands = ['SR_B2','SR_B3','SR_B4','SR_B5','SR_B6','SR_B7',
             'NDBI','NDVI','MNDWI'];

var features2014 = addIndices(img2014).select(bands);
var features2024 = addIndices(img2024).select(bands);

// ============================================================
// 5. GHSL (référence, définie UNE SEULE FOIS, avant tout usage)
// ============================================================
var ghsl2015 = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_S/2015')
  .select('built_surface').clip(aoi);
var ghsl2020 = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_S/2020')
  .select('built_surface').clip(aoi);
var ghsl2025 = ee.Image('JRC/GHSL/P2023A/GHS_BUILT_S/2025')
  .select('built_surface').clip(aoi);

// Même définition du bâti pour les deux années : > 15 % (1500 m² / 10000)
var builtRef2014 = ghsl2015.gt(1500).rename('built');
var builtRef2024 = ghsl2025.gt(1500).rename('built');

// ============================================================
// 6. RF 2024 : échantillonnage, entraînement, validation
// ============================================================
var samples2024 = features2024.addBands(builtRef2024).stratifiedSample({
  numPoints: 0,
  classBand: 'built',
  region: aoi,
  scale: 30,
  seed: 42,
  classValues: [0, 1],
  classPoints: [2000, 2000],
  geometries: false,
  tileScale: 4
}).randomColumn('random', 42);

var train2024 = samples2024.filter(ee.Filter.lt('random', 0.7));
var test2024  = samples2024.filter(ee.Filter.gte('random', 0.7));
print('2024 — Train:', train2024.size(), '| Test:', test2024.size());

var rf2024 = ee.Classifier.smileRandomForest({
  numberOfTrees: 100,
  minLeafPopulation: 5,
  seed: 42
}).train({
  features: train2024,
  classProperty: 'built',
  inputProperties: bands
});

var cm2024 = test2024.classify(rf2024).errorMatrix('built', 'classification');
print('=== VALIDATION RF 2024 ===');
print('Matrice de confusion:', cm2024);
print('Overall Accuracy:', cm2024.accuracy());
print('Kappa:', cm2024.kappa());

// ============================================================
// 7. RF 2014 : échantillonnage, entraînement, validation
// ============================================================
var samples2014 = features2014.addBands(builtRef2014).stratifiedSample({
  numPoints: 0,
  classBand: 'built',
  region: aoi,
  scale: 30,
  seed: 42,
  classValues: [0, 1],
  classPoints: [2000, 2000],
  geometries: false,
  tileScale: 4
}).randomColumn('random', 42);

var train2014 = samples2014.filter(ee.Filter.lt('random', 0.7));
var test2014  = samples2014.filter(ee.Filter.gte('random', 0.7));
print('2014 — Train:', train2014.size(), '| Test:', test2014.size());

var rf2014 = ee.Classifier.smileRandomForest({
  numberOfTrees: 100,
  minLeafPopulation: 5,
  seed: 42
}).train({
  features: train2014,
  classProperty: 'built',
  inputProperties: bands
});

var cm2014 = test2014.classify(rf2014).errorMatrix('built', 'classification');
print('=== VALIDATION RF 2014 ===');
print('Overall Accuracy 2014:', cm2014.accuracy());
print('Kappa 2014:', cm2014.kappa());

// ============================================================
// 8. SURFACE BÂTIE RF : TEST DES SEUILS
// ============================================================

// Probabilité de la classe "bâti"
// Classe 0 = non-bâti
// Classe 1 = bâti
var probArray2014 = features2014.classify(
  rf2014.setOutputMode('MULTIPROBABILITY')
);

var probArray2024 = features2024.classify(
  rf2024.setOutputMode('MULTIPROBABILITY')
);

var prob2014 = probArray2014
  .arrayGet([1])
  .rename('prob_built');

var prob2024 = probArray2024
  .arrayGet([1])
  .rename('prob_built');


// Seuils testés
var seuils = [0.85, 0.90, 0.93, 0.95, 0.97, 0.98];


// Création d'une bande de surface pour chaque seuil
function seuilBands(prob) {
  var list = seuils.map(function(t) {
    return prob.gt(t)
      .multiply(ee.Image.pixelArea())
      .rename('t' + Math.round(t * 100));
  });

  return ee.Image.cat(list);
}


// Calcul des surfaces
function sumAreas(img) {
  return img.reduceRegion({
    reducer: ee.Reducer.sum(),
    geometry: aoi,
    scale: 30,
    maxPixels: 1e10,
    tileScale: 8
  });
}

var s14 = sumAreas(seuilBands(prob2014));
var s24 = sumAreas(seuilBands(prob2024));


// Tableau de comparaison des seuils
var table = ee.FeatureCollection(seuils.map(function(t) {

  var k = 't' + Math.round(t * 100);

  var a14 = ee.Number(s14.get(k)).divide(1e6);
  var a24 = ee.Number(s24.get(k)).divide(1e6);

  var lcr = a24.divide(a14).log().divide(dt);

  return ee.Feature(null, {
    seuil: t,
    bati2014_km2: a14,
    bati2024_km2: a24,
    LCR: lcr,
    LCRPGR: lcr.divide(PGR)
  });
}));

print('=== TEST DES SEUILS RF ===', table);


// ============================================================
// 9. GHSL : CONTRÔLE DES SURFACES BÂTIES
// ============================================================

function ghslSum(img) {

  return ee.Number(
    img.reduceRegion({
      reducer: ee.Reducer.sum(),
      geometry: aoi,
      scale: 100,
      maxPixels: 1e13,
      tileScale: 8
    }).values().get(0)
  ).divide(1e6);
}


function ghslExtent(img) {

  return ee.Number(
    img.gt(1500)
      .multiply(ee.Image.pixelArea())
      .reduceRegion({
        reducer: ee.Reducer.sum(),
        geometry: aoi,
        scale: 100,
        maxPixels: 1e13,
        tileScale: 8
      })
      .values()
      .get(0)
  ).divide(1e6);
}


var ghsl2015_km2 = ghslSum(ghsl2015);
var ghsl2020_km2 = ghslSum(ghsl2020);
var ghsl2025_km2 = ghslSum(ghsl2025);


print('=== GHSL — surface de bâtiments (km²) ===');

print(
  '2015:', ghsl2015_km2,
  '| 2020:', ghsl2020_km2,
  '| 2025:', ghsl2025_km2
);


print('=== GHSL — ÉTENDUE bâtie > 15 % (km²) ===');

print(
  'Étendue 2015:', ghslExtent(ghsl2015)
);

print(
  'Étendue 2025:', ghslExtent(ghsl2025)
);


// ============================================================
// 10. RÉSULTATS FINAUX — ODD 11.3.1
// ============================================================

// Seuil retenu après comparaison des surfaces RF
// avec l'étendue bâtie GHSL.
var SEUIL = 0.93;

var kS = 't' + Math.round(SEUIL * 100);


// Surfaces RF finales
var area2014_km2 =
  ee.Number(s14.get(kS)).divide(1e6);

var area2024_km2 =
  ee.Number(s24.get(kS)).divide(1e6);


// LCR et LCRPGR
var LCR_rf =
  area2024_km2
    .divide(area2014_km2)
    .log()
    .divide(dt);

var LCRPGR_rf =
  LCR_rf.divide(PGR);


// Classification finale
var classified2014 =
  prob2014.gt(SEUIL).rename('built');

var classified2024 =
  prob2024.gt(SEUIL).rename('built');


// Affichage des cartes
Map.addLayer(
  classified2014.selfMask(),
  {palette: ['orange']},
  'Bâti 2014 (RF)',
  false
);

Map.addLayer(
  classified2024.selfMask(),
  {palette: ['red']},
  'Bâti 2024 (RF)',
  false
);


// ============================================================
// GHSL INTERPOLÉ À 2014 ET 2024
// Contrôle temporel
// ============================================================

var ghsl2014_km2 =
  ghsl2015_km2.subtract(
    ghsl2020_km2
      .subtract(ghsl2015_km2)
      .divide(5)
  );

var ghsl2024_km2 =
  ghsl2020_km2.add(
    ghsl2025_km2
      .subtract(ghsl2020_km2)
      .multiply(4)
      .divide(5)
  );


// LCR et LCRPGR GHSL
var LCR_ghsl =
  ghsl2024_km2
    .divide(ghsl2014_km2)
    .log()
    .divide(dt);

var LCRPGR_ghsl =
  LCR_ghsl.divide(PGR);


// ============================================================
// RÉSULTATS
// ============================================================

print('========================================');

print('=== ODD 11.3.1 — PÉRIODE 2014-2024 ===');

print('Seuil RF retenu:', SEUIL);

print('--- RF (résultat principal) ---');

print(
  'Surface RF 2014 (km²):',
  area2014_km2
);

print(
  'Surface RF 2024 (km²):',
  area2024_km2
);

print(
  'LCR RF:',
  LCR_rf
);

print(
  'LCRPGR RF:',
  LCRPGR_rf
);


print('--- GHSL interpolé (contrôle) ---');

print(
  'GHSL 2014 interpolé (km²):',
  ghsl2014_km2
);

print(
  'GHSL 2024 interpolé (km²):',
  ghsl2024_km2
);

print(
  'LCR GHSL:',
  LCR_ghsl
);

print(
  'LCRPGR GHSL:',
  LCRPGR_ghsl
);


print('LCRPGR < 1 : urbanisation plus lente que la population');

print('LCRPGR > 1 : urbanisation plus rapide que la population');