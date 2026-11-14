/**
 * Licensed Tailte Éireann / MapGenie tile URLs from env. Empty → Esri aerial fallback.
 * Do not put MapGenie passwords in this file.
 */
const fs = require("fs");
const path = require("path");

const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const ESRI_ATTRIBUTION =
  "Tiles &copy; Esri — Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community";
const BING_ATTRIBUTION =
  '&copy; <a href="https://www.microsoft.com/maps">Microsoft Bing Maps</a>';
const ESRI_IMAGERY =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
const ESRI_REFERENCE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}";
const BING_TILES = ["https://chs-bing.invalid/{z}/{x}/{y}.jpg"];
const OSM_TILES = [
  "https://a.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://b.tile.openstreetmap.org/{z}/{x}/{y}.png",
  "https://c.tile.openstreetmap.org/{z}/{x}/{y}.png",
];

function applyDotEnv() {
  const envPath = path.join(__dirname, "..", "..", ".env");
  if (!fs.existsSync(envPath)) return;
  const text = fs.readFileSync(envPath, "utf8");
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] == null || process.env[key] === "") {
      process.env[key] = val;
    }
  }
}

function env(name) {
  const v = process.env[name];
  return v == null ? "" : String(v).trim();
}

function parseTiles(raw) {
  if (!raw) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((u) => u.includes("{z}") && u.includes("{x}") && u.includes("{y}"));
}

function tailteAttribution(licenceNo) {
  const year = new Date().getFullYear();
  const licence = licenceNo
    ? ` reproduced under Copyright Licence No. ${licenceNo}`
    : "";
  return `Includes Tailte Éireann National Mapping Division data${licence}. Unauthorised reproduction infringes Tailte Éireann / Government of Ireland copyright. © Tailte Éireann, ${year}.`;
}

function intEnv(name, fallback) {
  const n = parseInt(env(name), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

applyDotEnv();

const licenceNo = env("MAPGENIE_LICENCE");
const tileSize = intEnv("MAPGENIE_TILE_SIZE", 256);
const maxzoom = intEnv("MAPGENIE_MAXZOOM", 19);
const osiAttr = tailteAttribution(licenceNo);

const aerialTiles = parseTiles(env("MAPGENIE_AERIAL_URL"));
const hist25Tiles = parseTiles(env("MAPGENIE_HIST25_URL"));
const hist6Tiles = parseTiles(env("MAPGENIE_HIST6_URL"));
const osiAerial = aerialTiles.length > 0;
const ionToken = env("CESIUM_ION_TOKEN");
const google3dKey = env("GOOGLE_MAPS_3D_KEY");

const esriLayer = {
  id: "esri",
  label: "Esri",
  kind: "aerial",
  source: "esri",
  tiles: [ESRI_IMAGERY],
  labels: [ESRI_REFERENCE],
  tileSize: 256,
  maxzoom: 19,
  attribution: ESRI_ATTRIBUTION,
};

const bingLayer = {
  id: "bing",
  label: "Bing",
  kind: "aerial",
  source: "bing",
  tiles: BING_TILES,
  tileSize: 256,
  maxzoom: 19,
  attribution: BING_ATTRIBUTION,
};

const layers = [];

layers.push(
  osiAerial
    ? {
        id: "aerial",
        label: "Aerial",
        kind: "aerial",
        source: "osi",
        tiles: aerialTiles,
        tileSize,
        maxzoom,
        attribution: osiAttr,
      }
    : {
        id: "aerial",
        label: "Aerial",
        kind: "aerial",
        source: "esri",
        tiles: [ESRI_IMAGERY],
        labels: [ESRI_REFERENCE],
        tileSize: 256,
        maxzoom: 19,
        attribution: ESRI_ATTRIBUTION,
      }
);

if (osiAerial) layers.push(esriLayer);
layers.push(bingLayer);

if (hist25Tiles.length) {
  layers.push({
    id: "hist25",
    label: "25-inch",
    kind: "historic",
    source: "osi",
    tiles: hist25Tiles,
    tileSize,
    maxzoom,
    attribution: osiAttr,
  });
}

if (hist6Tiles.length) {
  layers.push({
    id: "hist6",
    label: "6-inch",
    kind: "historic",
    source: "osi",
    tiles: hist6Tiles,
    tileSize,
    maxzoom,
    attribution: osiAttr,
  });
}

layers.push({
  id: "street",
  label: "Street",
  kind: "street",
  source: "osm",
  tiles: OSM_TILES,
  tileSize: 256,
  maxzoom: 19,
  attribution: OSM_ATTRIBUTION,
});

const config = {
  defaultId: "aerial",
  licenceNo,
  osiAerial,
  globe: {
    ionToken,
    google3dKey,
  },
  layers,
};

if (osiAerial) {
  console.log("[map] Aerial: Tailte Éireann / MapGenie");
} else {
  console.log(
    "[map] Aerial: Esri fallback (set MAPGENIE_AERIAL_URL for OSI 25cm)"
  );
}
if (hist25Tiles.length) console.log("[map] Historic 25-inch: on");
if (hist6Tiles.length) console.log("[map] Historic 6-inch: on");
if (ionToken) console.log("[map] Cesium ion terrain: on");
if (google3dKey) console.log("[map] Google Photorealistic 3D Tiles: on");

module.exports = {
  ...config,
  json: JSON.stringify(config).replace(/</g, "\\u003c"),
};
