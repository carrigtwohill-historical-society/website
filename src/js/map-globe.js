/**
 * Optional Cesium 3D globe for /map/. Historic OSI layers stay on MapLibre.
 */
(function (global) {
  "use strict";

  const CESIUM_VERSION = "1.131.0";
  const CESIUM_BASE =
    "https://unpkg.com/cesium@" + CESIUM_VERSION + "/Build/Cesium/";
  const FLY_HEIGHT_M = 900;

  let loadPromise = null;
  let viewer = null;
  let clickHandler = null;
  let tileset = null;
  let townlandSource = null;
  let parishSource = null;
  let nameSource = null;
  let onSelectPlace = null;
  const entitiesById = new Map();

  function bingQuadkey(x, y, z) {
    let q = "";
    for (let i = z; i > 0; i--) {
      let digit = 0;
      const mask = 1 << (i - 1);
      if ((x & mask) !== 0) digit += 1;
      if ((y & mask) !== 0) digit += 2;
      q += String(digit);
    }
    return q;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Failed to load " + src));
      document.head.appendChild(s);
    });
  }

  function loadCss(href) {
    if (document.querySelector('link[href="' + href + '"]')) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = href;
    document.head.appendChild(link);
  }

  function ensureCesium() {
    if (global.Cesium) return Promise.resolve(global.Cesium);
    if (loadPromise) return loadPromise;
    global.CESIUM_BASE_URL = CESIUM_BASE;
    loadCss(CESIUM_BASE + "Widgets/widgets.css");
    loadPromise = loadScript(CESIUM_BASE + "Cesium.js").then(() => {
      if (!global.Cesium) throw new Error("Cesium failed to initialise");
      return global.Cesium;
    });
    return loadPromise;
  }

  function imageryForLayer(Cesium, layer) {
    if (layer && layer.source === "bing") {
      return new Cesium.UrlTemplateImageryProvider({
        url: "https://ecn.t{s}.tiles.virtualearth.net/tiles/a{quadkey}.jpeg?g=146&n=z",
        subdomains: ["0", "1", "2", "3"],
        maximumLevel: 19,
        credit: "© Microsoft Bing Maps",
        customTags: {
          quadkey: function (provider, x, y, level) {
            return bingQuadkey(x, y, level);
          },
        },
      });
    }
    const url =
      layer && layer.tiles && layer.tiles[0]
        ? layer.tiles[0]
        : "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
    return new Cesium.UrlTemplateImageryProvider({
      url,
      tilingScheme: new Cesium.WebMercatorTilingScheme(),
      maximumLevel: (layer && layer.maxzoom) || 19,
      credit: (layer && layer.attribution) || "",
    });
  }

  function cssColor(Cesium, hex, alpha) {
    try {
      const c = Cesium.Color.fromCssColorString(hex || "#c9a227");
      return alpha == null ? c : c.withAlpha(alpha);
    } catch (_) {
      return Cesium.Color.GOLD;
    }
  }

  function hidePopup() {
    const el = document.getElementById("chs-globe-popup");
    if (el) {
      el.hidden = true;
      el.innerHTML = "";
    }
  }

  function showPopup(html) {
    const el = document.getElementById("chs-globe-popup");
    if (!el) return;
    el.innerHTML =
      html +
      '<button type="button" class="map-globe-popup-close" aria-label="Close">Close</button>';
    el.hidden = false;
    const btn = el.querySelector(".map-globe-popup-close");
    if (btn) btn.addEventListener("click", hidePopup);
  }

  function zoomToHeight(zoom, lat) {
    const latRad = ((lat || 51.9) * Math.PI) / 180;
    return (
      (40075016.686 * Math.cos(latRad)) / Math.pow(2, Math.max(zoom, 1) + 1)
    );
  }

  function heightToZoom(height, lat) {
    const latRad = ((lat || 51.9) * Math.PI) / 180;
    const z =
      Math.log2((40075016.686 * Math.cos(latRad)) / Math.max(height, 1)) - 1;
    return Math.max(2, Math.min(20, z));
  }

  function cameraToCesium(Cesium, cam) {
    const lng = cam.lng;
    const lat = cam.lat;
    const height = zoomToHeight(cam.zoom, lat);
    const pitch = Cesium.Math.toRadians((cam.pitch || 0) - 90);
    const heading = Cesium.Math.toRadians(-(cam.bearing || 0));
    return {
      destination: Cesium.Cartesian3.fromDegrees(lng, lat, height),
      orientation: { heading, pitch, roll: 0 },
    };
  }

  function cameraFromCesium(Cesium) {
    if (!viewer) return null;
    const carto = Cesium.Cartographic.fromCartesian(viewer.camera.positionWC);
    if (!carto) return null;
    const lat = Cesium.Math.toDegrees(carto.latitude);
    const lng = Cesium.Math.toDegrees(carto.longitude);
    const pitchDeg = Cesium.Math.toDegrees(viewer.camera.pitch) + 90;
    const bearing = -Cesium.Math.toDegrees(viewer.camera.heading);
    return {
      lng,
      lat,
      zoom: heightToZoom(carto.height, lat),
      pitch: Math.max(0, Math.min(85, pitchDeg)),
      bearing,
    };
  }

  async function createViewer(container, layer, globeCfg, cam) {
    const Cesium = await ensureCesium();
    const token = globeCfg && globeCfg.ionToken;
    if (token) Cesium.Ion.defaultAccessToken = token;

    const opts = {
      animation: false,
      baseLayerPicker: false,
      fullscreenButton: true,
      vrButton: false,
      geocoder: false,
      homeButton: false,
      infoBox: false,
      sceneModePicker: false,
      selectionIndicator: false,
      timeline: false,
      navigationHelpButton: false,
      navigationInstructionsInitiallyVisible: false,
      shouldAnimate: false,
      terrain: undefined,
      baseLayer: new Cesium.ImageryLayer(imageryForLayer(Cesium, layer)),
    };

    if (token && typeof Cesium.Terrain !== "undefined" && Cesium.Terrain.fromWorldTerrain) {
      try {
        opts.terrain = Cesium.Terrain.fromWorldTerrain();
      } catch (_) {
        /* ellipsoid fallback */
      }
    }

    viewer = new Cesium.Viewer(container, opts);
    viewer.scene.skyAtmosphere.show = true;
    viewer.scene.globe.showGroundAtmosphere = true;
    viewer.scene.globe.enableLighting = false;
    viewer.scene.fog.enabled = true;
    viewer.scene.globe.depthTestAgainstTerrain = false;

    const view = cameraToCesium(Cesium, cam);
    viewer.camera.setView(view);

    const googleKey = globeCfg && globeCfg.google3dKey;
    if (googleKey && Cesium.Cesium3DTileset && Cesium.Cesium3DTileset.fromUrl) {
      try {
        tileset = await Cesium.Cesium3DTileset.fromUrl(
          "https://tile.googleapis.com/v1/3dtiles/root.json?key=" +
            encodeURIComponent(googleKey)
        );
        viewer.scene.primitives.add(tileset);
        viewer.scene.globe.show = true;
      } catch (_) {
        tileset = null;
      }
    }

    clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
    clickHandler.setInputAction((click) => {
      const picked = viewer.scene.pick(click.position);
      if (Cesium.defined(picked) && picked.id && picked.id.chsPlaceId) {
        if (typeof onSelectPlace === "function") onSelectPlace(picked.id.chsPlaceId);
      } else {
        hidePopup();
      }
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

    return viewer;
  }

  async function show(opts) {
    const container = document.getElementById("chs-globe");
    const frame = container && container.closest(".map-frame");
    if (!container) throw new Error("Missing #chs-globe");
    onSelectPlace = opts.onSelectPlace || null;

    if (!viewer) {
      await createViewer(
        container,
        opts.layer,
        opts.globe || {},
        opts.camera || { lng: -8.266, lat: 51.908, zoom: 12, pitch: 52, bearing: 0 }
      );
    } else {
      await setLayer(opts.layer);
      const Cesium = global.Cesium;
      if (opts.camera) {
        viewer.camera.setView(cameraToCesium(Cesium, opts.camera));
      }
    }

    container.hidden = false;
    if (frame) frame.classList.add("is-globe");
    viewer.resize();
  }

  function hide() {
    const container = document.getElementById("chs-globe");
    const frame = container && container.closest(".map-frame");
    hidePopup();
    const cam = global.Cesium ? cameraFromCesium(global.Cesium) : null;
    if (container) container.hidden = true;
    if (frame) frame.classList.remove("is-globe");
    return cam;
  }

  async function setLayer(layer) {
    if (!viewer || !global.Cesium) return;
    const Cesium = global.Cesium;
    const provider = imageryForLayer(Cesium, layer);
    viewer.imageryLayers.removeAll();
    viewer.imageryLayers.addImageryProvider(provider);
  }

  function clearPlaces() {
    if (!viewer) return;
    entitiesById.forEach((ent) => viewer.entities.remove(ent));
    entitiesById.clear();
  }

  function setPlaces(places) {
    if (!viewer || !global.Cesium) return;
    const Cesium = global.Cesium;
    clearPlaces();
    for (const place of places || []) {
      if (
        !place ||
        !place.location ||
        typeof place.location.lat !== "number" ||
        typeof place.location.lng !== "number"
      ) {
        continue;
      }
      const ent = viewer.entities.add({
        id: "place:" + place.id,
        position: Cesium.Cartesian3.fromDegrees(
          place.location.lng,
          place.location.lat
        ),
        point: {
          pixelSize: 12,
          color: cssColor(Cesium, place.categoryColour),
          outlineColor: Cesium.Color.fromCssColorString("#1c1a17"),
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
          text: place.name || "",
          font: "bold 12px Source Sans 3, sans-serif",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -14),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          showBackground: true,
          backgroundColor: Cesium.Color.fromBytes(7, 42, 79, 140),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      });
      ent.chsPlaceId = place.id;
      entitiesById.set(place.id, ent);
    }
  }

  function setVisible(placeId, on) {
    const ent = entitiesById.get(placeId);
    if (ent) ent.show = !!on;
  }

  function flyTo(place) {
    if (!viewer || !global.Cesium || !place || !place.location) return;
    const Cesium = global.Cesium;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(
        place.location.lng,
        place.location.lat,
        FLY_HEIGHT_M
      ),
      orientation: {
        heading: 0,
        pitch: Cesium.Math.toRadians(-38),
        roll: 0,
      },
      duration: 2.5,
    });
  }

  async function setOverlays(opts) {
    if (!viewer || !global.Cesium) return;
    const Cesium = global.Cesium;
    const on = !!(opts && opts.townlandsOn);
    const namesOn = !!(opts && opts.namesOn);

    if (opts.parishes && !parishSource) {
      parishSource = await Cesium.GeoJsonDataSource.load(opts.parishes, {
        clampToGround: true,
        stroke: Cesium.Color.fromCssColorString("#ffdd00"),
        fill: Cesium.Color.TRANSPARENT,
        strokeWidth: 3,
      });
      viewer.dataSources.add(parishSource);
    }

    if (opts.townlands) {
      if (!townlandSource) {
        townlandSource = await Cesium.GeoJsonDataSource.load(opts.townlands, {
          clampToGround: true,
          stroke: Cesium.Color.WHITE,
          fill: Cesium.Color.WHITE.withAlpha(0.06),
          strokeWidth: 1.5,
        });
        viewer.dataSources.add(townlandSource);
      }
      townlandSource.show = on;
    }

    if (opts.labels) {
      if (!nameSource) {
        nameSource = await Cesium.GeoJsonDataSource.load(opts.labels, {
          clampToGround: true,
        });
        nameSource.entities.values.forEach((ent) => {
          const name = ent.properties && ent.properties.name;
          const text = name && name.getValue ? name.getValue() : "";
          ent.billboard = undefined;
          ent.point = undefined;
          ent.label = {
            text: String(text || ""),
            font: "bold 13px Source Sans 3, sans-serif",
            fillColor: Cesium.Color.WHITE,
            outlineColor: Cesium.Color.BLACK,
            outlineWidth: 3,
            style: Cesium.LabelStyle.FILL_AND_OUTLINE,
            disableDepthTestDistance: Number.POSITIVE_INFINITY,
          };
        });
        viewer.dataSources.add(nameSource);
      }
      nameSource.show = namesOn;
    } else if (nameSource) {
      nameSource.show = namesOn;
    }
  }

  function resize() {
    if (viewer) viewer.resize();
  }

  function isActive() {
    const container = document.getElementById("chs-globe");
    return !!(viewer && container && !container.hidden);
  }

  global.CHSMapGlobe = {
    ensureCesium,
    show,
    hide,
    setLayer,
    setPlaces,
    setVisible,
    flyTo,
    setOverlays,
    showPopup,
    hidePopup,
    resize,
    isActive,
  };
})(window);
