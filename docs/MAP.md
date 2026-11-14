# Historical map — what we use

The public map is `/map/`. Two different things are often called “the map”: the **engine** (how it tilts and draws) and the **photos** (the satellite or historic tiles).

## Engine

**MapLibre GL JS 5.6.1** from unpkg, loaded only on the map page (`maplibre: true` in [`src/map/index.njk`](../src/map/index.njk)). Behaviour is in [`src/js/map.js`](../src/js/map.js).

- Globe projection, default pitch 52°, max pitch 85°
- 3D hills from **Mapterhorn** DEM (exaggeration 1.5) plus hillshade
- Place pins from [`src/data/places.json`](../src/data/places.json)
- Townland / parish GeoJSON overlays

This is a 2D/2.5D tilted map, not Google Earth’s photorealistic 3D mesh. MapLibre has been the engine since the Eleventy site started (ported from the older `jimmap` prototype).

An optional **3D globe** mode uses **CesiumJS** (lazy-loaded). Historic 6-inch / 25-inch layers stay on MapLibre. See [3D globe](#3d-globe) below.

## Photos (basemaps)

Configured at build time by [`src/_data/mapBasemaps.js`](../src/_data/mapBasemaps.js).

| Button | Provider | When it appears |
|--------|----------|-----------------|
| Aerial | Tailte Éireann MapGenie 25cm if `MAPGENIE_AERIAL_URL` is set; otherwise **Esri World Imagery** | Always (default) |
| Esri | Esri World Imagery | Only when MapGenie aerial is active, so you can A/B against OSI |
| Bing | Microsoft Bing Aerial (quadkey tiles) | Always, for comparison with Esri while waiting on MapGenie |
| 25-inch | OSI historic | Only if `MAPGENIE_HIST25_URL` is set |
| 6-inch | OSI historic | Only if `MAPGENIE_HIST6_URL` is set |
| Street | OpenStreetMap | Always |

Terrain: Mapterhorn. Labels on Esri aerial: Esri World Boundaries and Places. No MapTiler, Mapbox, Leaflet, or Google tiles on `/map/`.

## Activating MapGenie (OSI)

Live OSI aerial and historic layers stay off until a licensed Web Mercator token exists. **Do not scrape** the Historic Environment Viewer.

1. Licence: [mapgenie-licence-request.md](./mapgenie-licence-request.md)
2. Local: copy [`.env.example`](../.env.example) to `.env` (never commit it) and fill the `MAPGENIE_*` URLs
3. GitHub Pages: set Actions secrets with the same names, then redeploy

```text
gh secret set MAPGENIE_AERIAL_URL
gh secret set MAPGENIE_HIST25_URL
gh secret set MAPGENIE_HIST6_URL
gh secret set MAPGENIE_LICENCE
```

Optional: `MAPGENIE_TILE_SIZE` (default 256), `MAPGENIE_MAXZOOM` (default 19). Tile templates must include `{z}`, `{x}`, `{y}` and should be referrer-restricted.

[`deploy.yml`](../.github/workflows/deploy.yml) already passes those secrets into `npm run build`. Empty secrets keep Esri aerial.

## 3D globe

The **3D globe** button loads CesiumJS and shows a true globe (atmosphere, free camera) with the same place pins. Historic basemaps turn the globe off and return to MapLibre.

Optional keys (referrer-restricted; never commit):

| Env / secret | Effect |
|--------------|--------|
| `CESIUM_ION_TOKEN` | Cesium World Terrain instead of a smooth ellipsoid |
| `GOOGLE_MAPS_3D_KEY` | Google Photorealistic 3D Tiles (billing + Google Maps Platform ToS) |

Without those keys the globe still runs on Esri/Bing/OSI/OSM imagery.

## Other maps on the site

- Some content pages embed Google Maps **iframes** (not the `/map/` engine)
- MTU village map is a static PNG with hotspots

## Default camera

Carrigtwohill `[-8.266, 51.908]`, zoom 12, pitch 52°.
