# MapGenie licence request

The public map at `/map/` is ready to use Tailte Éireann (OSI) tiles. **Do not scrape** the Historic Environment Viewer. Live OSI aerial and historic layers stay off until a licensed Web Mercator token exists.

Put the URLs in GitHub Actions secrets (or a local `.env` that is never committed). See `.env.example`.

## Email 1 — Tailte Éireann

**To:** customer.services@tailte.ie, copyright@tailte.ie  
**Subject:** MapGenie Web Mercator tiles for a public historical-society website (Carrigtwohill)

We are Carrigtwohill & District Historical Society (CLG). Our website is https://carrigtwohill-historical-society.github.io/website/ (also carrigtwohillhistoricalsociety.ie). We publish a non-commercial interactive map of historical places in Carrigtwohill parish.

Please advise how we can licence **MapGenie** for a **public website**, not only static extracts. A standard annual copyright licence limited to small printed/web extracts is not enough for pan-and-zoom mapping.

We need **Web Mercator (EPSG:3857)** WMTS or XYZ tile URLs, restricted to our site (HTTP referrer and/or token — not a username/password that would have to sit in public JavaScript):

1. Latest 25cm orthophotography for County Cork / Carrigtwohill
2. Historic 25-inch (c. 1888–1913)
3. Historic 6-inch first edition (c. 1829–1842)

Please also send the exact copyright acknowledgement (licence number and wording) to show on the map.

We can work with Cork County Council if access is only available through the National Mapping Agreement.

## Email 2 — Cork County Council

**Subject:** MapGenie / National Mapping Agreement — Carrigtwohill Historical Society public map

Cork County Council previously supported our MTU village map through the Amenity Fund. Our new parish map is live on the society website. We want to replace the current global satellite photos with Tailte Éireann 25cm aerial photography and historic 6-inch / 25-inch OSI maps.

A historical society is not a public body under the National Mapping Agreement. Could the Council sponsor, proxy, or otherwise enable MapGenie Web Mercator tiles for our public site, restricted to our domain?

Contact: admin@carrigtwohillhistoricalsociety.com

## After a token arrives

The build already reads these values (see [MAP.md](./MAP.md) and `.env.example`). Nothing else in the map code needs changing.

1. Add GitHub Actions secrets (same names locally in `.env`):

   ```text
   gh secret set MAPGENIE_AERIAL_URL
   gh secret set MAPGENIE_HIST25_URL
   gh secret set MAPGENIE_HIST6_URL
   gh secret set MAPGENIE_LICENCE
   ```

   Tile templates must include `{z}`, `{x}`, `{y}`. Optional: `MAPGENIE_TILE_SIZE`, `MAPGENIE_MAXZOOM`.
2. Redeploy (push to `main`/`master` or run the Deploy workflow). Aerial becomes OSI when `MAPGENIE_AERIAL_URL` is set; historic buttons appear only for URLs that are set. Esri and Bing stay as comparison layers.
3. Confirm Tailte has restricted the token to this website’s referrer.
