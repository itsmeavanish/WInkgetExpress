/**
 * mapboxHtml — inline HTML for the Mapbox GL JS WebView renderer.
 *
 * Embeds mapbox-gl-js (https://github.com/mapbox/mapbox-gl-js — v3, pinned)
 * inside the captain app's existing react-native-webview surface. This gives
 * the captain app a true vector navigation map — 3D follow camera with
 * bearing/pitch, traffic-congestion route coloring, traveled-route dimming,
 * directional route arrows, labeled pins and a smooth dead-reckoning vehicle
 * puck — with zero native build requirements (no MAPBOX_DOWNLOADS_TOKEN,
 * no config plugin; the runtime public token in app.json extra is all it
 * needs, the same token lib/routing.ts already uses for Directions).
 *
 * Runtime contract with the React Native side (all functions idempotent and
 * safe to call before the map finishes loading — calls are queued):
 *   window.setMarkers(pickupJson|null, dropJson|null)   // {lat,lng,label}
 *   window.updateRoute(coordsJson|null, congestionJson|null)
 *   window.updateCaptain(lat, lng, heading|null, speed|null)
 *   window.setNavigationMode(boolean)
 *   window.setApproachingTurn(boolean)
 *   window.setTheme(boolean isDark)
 *   window.recenter()    // re-enable follow camera on the captain
 *   window.overview()    // fit the whole route (or markers) on screen
 *
 * The page posts exactly two messages back:
 *   'map:ready'   — map loaded, layers installed
 *   'map:failed'  — CDN/WebGL/token failure; RN falls back to MapLegacy
 */
const MAPBOX_GL_VERSION = '3.30.0';

export const MAPBOX_READY_MESSAGE = 'map:ready';
export const MAPBOX_FAILED_MESSAGE = 'map:failed';

export function buildMapboxHtml(token: string): string {
  // NOTE: the WebView script below deliberately avoids template literals and
  // `${}` so this TypeScript template string stays verbatim; only __TOKEN__
  // is substituted at build time.
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/mapbox-gl@${MAPBOX_GL_VERSION}/dist/mapbox-gl.css" />
<style>
  html, body { height: 100%; width: 100%; margin: 0; padding: 0; overflow: hidden; background: #EAEEEE; }
  body.dark { background: #0B0F19; }
  #map { position: absolute; top: 0; left: 0; right: 0; bottom: 0; }

  .pin { display: flex; flex-direction: column; align-items: center; font-family: -apple-system, Roboto, sans-serif; }
  .pin-chip {
    color: #FFFFFF; font-size: 11px; font-weight: 700; padding: 3px 9px; border-radius: 10px;
    margin-bottom: 5px; white-space: nowrap; max-width: 190px; overflow: hidden; text-overflow: ellipsis;
    box-shadow: 0 2px 5px rgba(0,0,0,0.35);
  }
  .pin-dot { width: 16px; height: 16px; border-radius: 50%; border: 3px solid #FFFFFF; box-shadow: 0 2px 6px rgba(0,0,0,0.35); }
  .pin-pickup .pin-chip { background: #16A34A; }
  .pin-pickup .pin-dot { background: #22C55E; }
  .pin-drop .pin-chip { background: #DC2626; }
  .pin-drop .pin-dot { background: #EF4444; }

  .puck { position: relative; width: 46px; height: 46px; display: flex; align-items: center; justify-content: center; }
  .puck-pulse { position: absolute; top: 0; left: 0; right: 0; bottom: 0; border-radius: 50%; background: rgba(37,99,235,0.28); animation: puckPulse 2s infinite ease-out; }
  .puck-body {
    width: 34px; height: 34px; border-radius: 50%; background: #0F172A; border: 3px solid #FFFFFF;
    display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 10px rgba(0,0,0,0.5);
  }
  body.dark .puck-body { background: #FFFFFF; }
  body.dark .puck-body .puck-emoji { filter: invert(1); }
  .puck-emoji { font-size: 16px; line-height: 1; }
  @keyframes puckPulse { 0% { transform: scale(0.55); opacity: 0.9; } 100% { transform: scale(1.18); opacity: 0; } }
</style>
</head>
<body>
<div id="map"></div>
<script src="https://cdn.jsdelivr.net/npm/mapbox-gl@${MAPBOX_GL_VERSION}/dist/mapbox-gl.js"></script>
<script>
(function () {
  'use strict';

  var POST = window.ReactNativeWebView
    ? function (m) { window.ReactNativeWebView.postMessage(m); }
    : function (m) { try { console.log('[mapboxHtml] ' + m); } catch (e) {} };

  var TOKEN = '__TOKEN__';
  var STYLE_LIGHT = 'mapbox://styles/mapbox/streets-v12';
  var STYLE_DARK = 'mapbox://styles/mapbox/dark-v11';
  var NAV_PITCH = 50;
  var ROUTE_SNAP_M = 150;         // max distance from route to still split traveled/remaining
  var FIT_PADDING = { top: 90, right: 60, bottom: 150, left: 60 };
  var CAMERA_MIN_INTERVAL_MS = 80; // follow-camera jumpTo rate cap (~12fps) — 60fps
                                    // camera churn starves tile loading and memory on
                                    // low-end Android WebViews (crash fix)

  // ── Geo helpers (Haversine used for proximity/split only) ──────────────────
  var RAD = Math.PI / 180;
  function lerp(a, b, f) { return a + (b - a) * f; }
  function lerpAngle(a, b, f) {
    var d = ((b - a) % 360 + 360) % 360;
    if (d > 180) d -= 360;
    return a + d * f;
  }
  function havM(la1, lo1, la2, lo2) {
    var dLa = (la2 - la1) * RAD, dLo = (lo2 - lo1) * RAD;
    var a = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function bearingDeg(la1, lo1, la2, lo2) {
    var dLo = (lo2 - lo1) * RAD;
    var y = Math.sin(dLo) * Math.cos(la2 * RAD);
    var x = Math.cos(la1 * RAD) * Math.sin(la2 * RAD) - Math.sin(la1 * RAD) * Math.cos(la2 * RAD) * Math.cos(dLo);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }
  function nearestOnSeg(pLat, pLng, aLat, aLng, bLat, bLng) {
    var cosLat = Math.cos(((aLat + bLat) / 2) * RAD);
    var dx = (bLng - aLng) * cosLat, dy = bLat - aLat;
    var px = (pLng - aLng) * cosLat, py = pLat - aLat;
    var lenSq = dx * dx + dy * dy;
    if (lenSq < 1e-15) return { t: 0, lat: aLat, lng: aLng };
    var t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
    return { t: t, lat: aLat + t * dy, lng: aLng + (t * dx) / cosLat };
  }

  // ── Shared state ───────────────────────────────────────────────────────────
  var map = null;
  var loaded = false;
  var failed = false;
  var isDark = false;
  var navMode = false;
  var approaching = false;

  var routeCoords = null;         // [{lat,lng}, ...]
  var routeCongestion = null;     // ['low'|'moderate'|...] per segment or null
  var routeFitted = false;        // fitBounds applied for the current route
  var pickupMarker = null;
  var dropMarker = null;

  function fail(reason) {
    if (failed || loaded) return;
    failed = true;
    POST('map:failed:' + reason);
  }

  // ── Pre-flight: mapbox-gl must have loaded and WebGL must exist ────────────
  function webglSupported() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }
  if (!window.mapboxgl) { fail('cdn'); return; }
  if (!webglSupported()) { fail('webgl'); return; }

  window.addEventListener('error', function () {
    // A script error before load is unrecoverable — let RN fall back.
    if (!loaded) fail('js-error');
  });

  try {
    mapboxgl.accessToken = TOKEN;
    map = new mapboxgl.Map({
      container: 'map',
      style: STYLE_LIGHT,
      center: [78.9629, 20.5937],
      zoom: 4.4,
      pitch: 0,
      bearing: 0,
      attributionControl: false,
      fadeDuration: 0,
      trackResize: true,
      maxTileCacheSize: 96,
    });
  } catch (e) { fail('init'); return; }

  // Watchdog: CDN fetched but style never loads (offline tiles / bad token).
  setTimeout(function () { if (!loaded) fail('style-timeout'); }, 15000);
  map.on('error', function (e) {
    var msg = (e && e.error && (e.error.message || e.error.statusText)) || '';
    if (!loaded && /Unauthorized|token|style|fetch/i.test(String(msg))) fail('style-error');
  });

  // ── Route layers ───────────────────────────────────────────────────────────
  function arrowImageData() {
    var c = document.createElement('canvas');
    c.width = 36; c.height = 36;
    var ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 36, 36);
    ctx.translate(18, 18);
    ctx.beginPath();
    ctx.moveTo(0, -13); ctx.lineTo(11, 9); ctx.lineTo(0, 3); ctx.lineTo(-11, 9); ctx.closePath();
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(15,23,42,0.85)';
    ctx.stroke();
    return ctx.getImageData(0, 0, 36, 36);
  }

  function ensureLayers() {
    if (!map || map.getSource('wg-route')) return;

    if (!map.hasImage('wg-arrow')) {
      try { map.addImage('wg-arrow', arrowImageData()); } catch (e) {}
    }

    map.addSource('wg-route', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addSource('wg-traveled', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
    });
    map.addSource('wg-remaining', {
      type: 'geojson',
      data: { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} },
    });

    map.addLayer({
      id: 'wg-route-casing',
      type: 'line',
      source: 'wg-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': '#0F172A',
        'line-opacity': 0.55,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 8, 14, 10, 18, 14],
      },
    });
    map.addLayer({
      id: 'wg-route-traffic',
      type: 'line',
      source: 'wg-route',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': [
          'match', ['get', 'congestion'],
          'moderate', '#F59E0B',
          'heavy', '#EF4444',
          'severe', '#7F1D1B',
          '#2563EB',
        ],
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 7, 18, 10],
      },
    });
    map.addLayer({
      id: 'wg-route-traveled',
      type: 'line',
      source: 'wg-traveled',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': isDark ? '#475569' : '#94A3B8',
        'line-opacity': 0.95,
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 5, 14, 7, 18, 10],
      },
    });
    map.addLayer({
      id: 'wg-route-arrows',
      type: 'symbol',
      source: 'wg-remaining',
      minzoom: 11,
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 90,
        'icon-image': 'wg-arrow',
        'icon-size': ['interpolate', ['linear'], ['zoom'], 11, 0.4, 16, 0.75],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-rotation-alignment': 'map',
        'icon-pitch-alignment': 'map',
      },
    });
  }

  function emptyFeature() {
    return { type: 'Feature', geometry: { type: 'LineString', coordinates: [] }, properties: {} };
  }

  function applyRouteData() {
    if (!map || !map.getSource('wg-route')) return;
    var src = map.getSource('wg-route');
    var traveledSrc = map.getSource('wg-traveled');
    var remainingSrc = map.getSource('wg-remaining');
    if (!src || !traveledSrc || !remainingSrc) return;

    if (!routeCoords || routeCoords.length < 2) {
      src.setData({ type: 'FeatureCollection', features: [] });
      traveledSrc.setData(emptyFeature());
      remainingSrc.setData(emptyFeature());
      return;
    }

    // One LineString feature per congestion run so the whole route can be
    // traffic-colored with a single layer.
    var features = [];
    if (routeCongestion && routeCongestion.length === routeCoords.length - 1) {
      var runStart = 0;
      for (var i = 1; i <= routeCongestion.length; i++) {
        var level = i < routeCongestion.length ? routeCongestion[i] : null;
        var prevLevel = routeCongestion[runStart];
        if (i === routeCongestion.length || level !== prevLevel) {
          var coords = [];
          for (var j = runStart; j <= i; j++) coords.push([routeCoords[j].lng, routeCoords[j].lat]);
          features.push({
            type: 'Feature',
            geometry: { type: 'LineString', coordinates: coords },
            properties: { congestion: prevLevel || 'low' },
          });
          runStart = i;
        }
      }
    } else {
      var all = [];
      for (var k = 0; k < routeCoords.length; k++) all.push([routeCoords[k].lng, routeCoords[k].lat]);
      features.push({
        type: 'Feature',
        geometry: { type: 'LineString', coordinates: all },
        properties: { congestion: 'low' },
      });
    }
    src.setData({ type: 'FeatureCollection', features: features });

    // Remaining starts as the full route; updateProgress() splits it.
    var rem = [];
    for (var r = 0; r < routeCoords.length; r++) rem.push([routeCoords[r].lng, routeCoords[r].lat]);
    remainingSrc.setData({ type: 'Feature', geometry: { type: 'LineString', coordinates: rem }, properties: {} });
    traveledSrc.setData(emptyFeature());

    // Auto-frame a route only when the camera is NOT following the captain's
    // live position — otherwise every route re-anchor (captain drifted) would
    // fight the follow camera and the map would keep re-framing while driving.
    // The 🗺 overview button fits the route on demand; 🎯 resumes following.
    if (!routeFitted && !navMode && !hasLiveFix()) {
      routeFitted = true;
      try {
        var bounds = new mapboxgl.LngLatBounds();
        for (var b = 0; b < routeCoords.length; b++) bounds.extend([routeCoords[b].lng, routeCoords[b].lat]);
        map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: 16.5, duration: 500 });
      } catch (e) {}
    }
  }

  var lastSplitIndex = -1;
  var lastSplitPt = null;
  function updateProgress(lat, lng) {
    if (!map || !map.getSource('wg-traveled') || !routeCoords || routeCoords.length < 2) return;
    var minDist = Infinity, splitIndex = 0, splitPt = null;
    for (var i = 0; i < routeCoords.length - 1; i++) {
      var pt = nearestOnSeg(lat, lng, routeCoords[i].lat, routeCoords[i].lng, routeCoords[i + 1].lat, routeCoords[i + 1].lng);
      var d = havM(lat, lng, pt.lat, pt.lng);
      if (d < minDist) { minDist = d; splitIndex = i; splitPt = pt; }
    }
    if (!splitPt || minDist > ROUTE_SNAP_M) return;
    // Skip no-op updates: same segment AND split point barely moved.
    if (splitIndex === lastSplitIndex && lastSplitPt && havM(lat, lng, lastSplitPt.lat, lastSplitPt.lng) < 12) return;
    lastSplitIndex = splitIndex;
    lastSplitPt = splitPt;

    var traveled = [];
    for (var a = 0; a <= splitIndex; a++) traveled.push([routeCoords[a].lng, routeCoords[a].lat]);
    traveled.push([splitPt.lng, splitPt.lat]);
    map.getSource('wg-traveled').setData({
      type: 'Feature', geometry: { type: 'LineString', coordinates: traveled }, properties: {},
    });

    var remaining = [[splitPt.lng, splitPt.lat]];
    for (var b = splitIndex + 1; b < routeCoords.length; b++) remaining.push([routeCoords[b].lng, routeCoords[b].lat]);
    map.getSource('wg-remaining').setData({
      type: 'Feature', geometry: { type: 'LineString', coordinates: remaining }, properties: {},
    });
  }

  // ── Pins ───────────────────────────────────────────────────────────────────
  function pinElement(kind, label) {
    var el = document.createElement('div');
    el.className = 'pin pin-' + kind;
    var chip = '';
    if (label) chip = '<div class="pin-chip">' + label + '</div>';
    el.innerHTML = chip + '<div class="pin-dot"></div>';
    return el;
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function truncate(s, n) {
    s = String(s || '');
    return s.length > n ? s.slice(0, n - 1) + '…' : s;
  }
  function setPin(which, data) {
    var existing = which === 'pickup' ? pickupMarker : dropMarker;
    if (!data) {
      if (existing) { existing.remove(); if (which === 'pickup') pickupMarker = null; else dropMarker = null; }
      return;
    }
    var label = truncate(escapeHtml(data.label || (which === 'pickup' ? 'PICKUP' : 'DROP')), 28);
    if (existing) {
      existing.setLngLat([data.lng, data.lat]);
      var el = existing.getElement();
      var chip = el && el.querySelector('.pin-chip');
      if (chip) chip.textContent = label;
      return;
    }
    var marker = new mapboxgl.Marker({ element: pinElement(which, label), anchor: 'bottom' })
      .setLngLat([data.lng, data.lat])
      .addTo(map);
    if (which === 'pickup') pickupMarker = marker; else dropMarker = marker;
  }
  /** True once the captain puck has a live GPS fix (camera follows it). */
  function hasLiveFix() {
    return puck.lastGpsLat !== null;
  }

  function fitPinsAndPuck() {
    if (navMode) return;
    if (hasLiveFix()) return; // follow camera owns the view while driving
    try {
      var bounds = new mapboxgl.LngLatBounds();
      var any = false;
      if (pickupMarker) { bounds.extend(pickupMarker.getLngLat()); any = true; }
      if (dropMarker) { bounds.extend(dropMarker.getLngLat()); any = true; }
      if (puck.marker) { bounds.extend(puck.marker.getLngLat()); any = true; }
      if (any) map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: 16, duration: 500 });
    } catch (e) {}
  }

  // ── Vehicle puck (dead-reckoning, like the legacy renderer) ────────────────
  function Puck() {
    this.marker = null;
    this.lastGpsLat = null; this.lastGpsLng = null;
    this.curLat = null; this.curLng = null;
    this.heading = 0; this.speed = 0;
    this.vLat = 0; this.vLng = 0;
    this.lastUpdate = performance.now();
    this.emoji = '🏍️';
  }
  Puck.prototype.setVehicleType = function (type) {
    this.emoji = type === 'cab' ? '🚗' : type === 'truck' ? '🚚' : '🏍️';
    var el = this.marker && this.marker.getElement();
    var span = el && el.querySelector('.puck-emoji');
    if (span) span.textContent = this.emoji;
  };
  Puck.prototype.update = function (lat, lng, heading, speed) {
    var now = performance.now();
    if (this.lastGpsLat !== null) {
      var dt = (now - this.lastUpdate) / 1000;
      if (dt > 0) {
        this.vLat = (lat - this.lastGpsLat) / dt;
        this.vLng = (lng - this.lastGpsLng) / dt;
        this.speed = havM(this.lastGpsLat, this.lastGpsLng, lat, lng) / dt;
        if (this.speed > 1.4) {
          this.heading = bearingDeg(this.lastGpsLat, this.lastGpsLng, lat, lng);
        } else if (typeof heading === 'number' && heading >= 0) {
          this.heading = heading;
        }
      }
    } else {
      this.curLat = lat; this.curLng = lng;
      if (typeof heading === 'number' && heading >= 0) this.heading = heading;
    }
    this.lastGpsLat = lat; this.lastGpsLng = lng; this.lastUpdate = now;
    if (typeof speed === 'number' && speed > 0) this.speed = speed;

    if (!this.marker) {
      var el = document.createElement('div');
      el.className = 'puck';
      el.innerHTML = '<div class="puck-pulse"></div><div class="puck-body"><span class="puck-emoji">' + this.emoji + '</span></div>';
      this.marker = new mapboxgl.Marker({
        element: el,
        rotationAlignment: 'map',
        pitchAlignment: 'viewport',
      }).setLngLat([lng, lat]).addTo(map);
    }
    updateProgress(lat, lng);
  };
  Puck.prototype.clear = function () {
    if (this.marker) { this.marker.remove(); this.marker = null; }
    this.lastGpsLat = null; this.lastGpsLng = null;
    this.curLat = null; this.curLng = null;
  };
  Puck.prototype.tick = function (dt) {
    if (this.lastGpsLat === null) return;
    var predictT = Math.min((performance.now() - this.lastUpdate) / 1000, 2.0);
    var targetLat = this.lastGpsLat + this.vLat * predictT;
    var targetLng = this.lastGpsLng + this.vLng * predictT;
    var ease = 1 - Math.exp(-dt * 3);
    this.curLat = lerp(this.curLat, targetLat, ease);
    this.curLng = lerp(this.curLng, targetLng, ease);
    if (this.marker) this.marker.setLngLat([this.curLng, this.curLat]).setRotation(this.heading);
    camera.updateTarget(this.curLat, this.curLng, this.heading, this.speed);
    camera.tick(dt);
  };
  var puck = new Puck();

  // ── Follow camera (Google-Maps-style: bearing + pitch in nav, north-up idle) ─
  function Camera() {
    this.following = true;
    this.tLat = null; this.tLng = null; this.tHeading = 0; this.tZoom = 15.5;
    this.cLat = null; this.cLng = null; this.cHeading = 0; this.cZoom = 15.5;
    this.cPitch = 0; this.tPitch = 0;
    this.lastFrame = performance.now();
    this.raf = null;
    this.lastJump = null;
    this.transitioning = false;
    this.lastJumpAt = 0;
  }
  Camera.prototype.updateTarget = function (lat, lng, heading, speed) {
    if (!this.following) return;
    this.tLat = lat; this.tLng = lng; this.tHeading = navMode ? heading : 0;
    var z;
    if (speed < 1) z = 16.5;
    else if (speed < 10) z = 16;
    else if (speed < 20) z = 15.25;
    else z = 14.5;
    if (approaching) z = Math.min(z + 0.75, 17.25);
    this.tZoom = z;
    this.tPitch = navMode ? NAV_PITCH : 0;
  };
  Camera.prototype.tick = function (dt) {
    if (this.tLat === null || !this.following) return;

    // Large displacements (first GPS fix, overview→nav, big zoom/pitch gap)
    // go through ONE mapbox easeTo instead of a per-frame jumpTo storm —
    // repeated jumpTo cancels in-flight tile loads and saturates rendering.
    if (!this.transitioning) {
      var centerFar =
        this.cLat !== null && havM(this.cLat, this.cLng, this.tLat, this.tLng) > 300;
      if (
        this.cLat === null ||
        centerFar ||
        Math.abs(this.cZoom - this.tZoom) > 1.2 ||
        Math.abs(this.cPitch - this.tPitch) > 15
      ) {
        this.transitioning = true;
        this.lastJump = null;
        var self = this;
        var release = function () {
          if (!self.transitioning) return;
          self.transitioning = false;
          // Resume per-frame tracking from the map's actual post-ease camera —
          // seeding from the target (or nulling) would re-trigger easeTo forever.
          try {
            var c = map.getCenter();
            self.cLat = c.lat; self.cLng = c.lng;
            self.cZoom = map.getZoom();
            self.cHeading = map.getBearing() || 0;
            self.cPitch = map.getPitch() || 0;
          } catch (e) {
            self.cLat = null;
          }
        };
        try {
          map.easeTo({
            center: [this.tLng, this.tLat],
            zoom: this.tZoom,
            bearing: navMode ? this.tHeading : 0,
            pitch: this.tPitch,
            duration: 700,
          });
          map.once('moveend', release);
          setTimeout(release, 1000); // easeTo interrupted → moveend may not fire
        } catch (e) {
          this.transitioning = false;
        }
        return;
      }
    }
    if (this.transitioning) return;

    if (this.cLat === null) {
      this.cLat = this.tLat; this.cLng = this.tLng;
      this.cHeading = this.tHeading; this.cZoom = this.tZoom; this.cPitch = this.tPitch;
    }
    var ease = 1 - Math.exp(-dt * 3.2);
    this.cLat = lerp(this.cLat, this.tLat, ease);
    this.cLng = lerp(this.cLng, this.tLng, ease);
    this.cZoom = lerp(this.cZoom, this.tZoom, ease);
    this.cHeading = lerpAngle(this.cHeading, this.tHeading, ease);
    this.cPitch = lerp(this.cPitch, this.tPitch, ease);

    var center = [this.cLng, this.cLat];
    if (navMode) {
      // Keep the puck in the lower third of the screen, looking ahead.
      var p = map.project([this.cLng, this.cLat]);
      var rad = this.cHeading * RAD;
      var off = window.innerHeight * 0.22;
      var un = map.unproject([p.x + Math.sin(rad) * off, p.y - Math.cos(rad) * off]);
      center = [un.lng, un.lat];
    }
    // Skip jumpTo when the eased camera has converged — per-frame jumpTo on a
    // stationary camera saturates the renderer for no visual change.
    var j = this.lastJump;
    if (
      j &&
      Math.abs(center[0] - j.cx) < 1e-6 &&
      Math.abs(center[1] - j.cy) < 1e-6 &&
      Math.abs(this.cZoom - j.z) < 0.001 &&
      Math.abs(this.cHeading - j.b) < 0.05 &&
      Math.abs(this.cPitch - j.p) < 0.05
    ) {
      return;
    }
    // Rate-cap the follow camera: per-rAF jumpTo (60fps+) starves tile
    // loading and can OOM low-end Android WebViews. ~12fps camera + the
    // 60fps dead-reckoned puck still reads as smooth motion.
    var jumpNow = performance.now();
    if (this.lastJumpAt && jumpNow - this.lastJumpAt < CAMERA_MIN_INTERVAL_MS) return;
    this.lastJumpAt = jumpNow;
    this.lastJump = { cx: center[0], cy: center[1], z: this.cZoom, b: this.cHeading, p: this.cPitch };
    try {
      map.jumpTo({ center: center, zoom: this.cZoom, bearing: this.cHeading, pitch: this.cPitch });
    } catch (e) {}
  };
  Camera.prototype.breakFollow = function () { this.following = false; };
  Camera.prototype.recenter = function () {
    this.following = true;
    this.cLat = null; this.cLng = null; this.cHeading = null;
  };
  Camera.prototype.start = function () {
    var self = this;
    var loop = function (time) {
      var dt = Math.min((time - self.lastFrame) / 1000, 0.1);
      self.lastFrame = time;
      puck.tick(dt);
      self.raf = requestAnimationFrame(loop);
    };
    this.lastFrame = performance.now();
    this.raf = requestAnimationFrame(loop);
  };
  var camera = new Camera();

  function setNavModeInternal(enabled) {
    navMode = !!enabled;
    if (navMode) {
      camera.following = true;
      camera.cLat = null;
    } else {
      camera.tHeading = 0; camera.tPitch = 0;
    }
  }
  function overviewInternal() {
    camera.breakFollow();
    try {
      var bounds = new mapboxgl.LngLatBounds();
      var any = false;
      for (var i = 0; i < (routeCoords || []).length; i++) {
        bounds.extend([routeCoords[i].lng, routeCoords[i].lat]); any = true;
      }
      if (pickupMarker) { bounds.extend(pickupMarker.getLngLat()); any = true; }
      if (dropMarker) { bounds.extend(dropMarker.getLngLat()); any = true; }
      if (puck.marker) { bounds.extend(puck.marker.getLngLat()); any = true; }
      if (any) {
        map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: 16, pitch: 0, bearing: 0, duration: 600 });
      }
    } catch (e) {}
  }

  // ── Map lifecycle ──────────────────────────────────────────────────────────
  map.on('load', function () {
    loaded = true;
    ensureLayers();
    applyRouteData();
    camera.start();
    POST('map:ready');
  });
  map.on('style.load', function () {
    // Re-install custom layers after a setStyle swap (theme change).
    try { ensureLayers(); applyRouteData(); } catch (e) {}
  });

  // Gesture handling: any user gesture breaks follow; originalEvent is only
  // present on user-driven events (not our own jumpTo/fitBounds calls).
  function gestureBreak(e) { if (!e || e.originalEvent) camera.breakFollow(); }
  map.on('dragstart', gestureBreak);
  map.on('wheel', gestureBreak);
  map.on('rotatestart', gestureBreak);
  map.on('pitchstart', gestureBreak);

  // ── Public bridge (queued until the map is loaded) ─────────────────────────
  var queue = [];
  function runOrQueue(fn) {
    if (loaded) { try { fn(); } catch (e) {} }
    else queue.push(fn);
  }
  function flushQueue() {
    var q = queue.splice(0);
    for (var i = 0; i < q.length; i++) { try { q[i](); } catch (e) {} }
  }
  var loadFlush = setInterval(function () {
    if (loaded) { clearInterval(loadFlush); flushQueue(); }
  }, 100);

  window.setMarkers = function (pJson, dJson) {
    runOrQueue(function () {
      setPin('pickup', pJson);
      setPin('drop', dJson);
      // No route drawn and not navigating: frame whatever we know about.
      if (!routeCoords && !navMode) fitPinsAndPuck();
    });
  };
  window.updateRoute = function (coordsJson, congestionJson) {
    runOrQueue(function () {
      var coords = null;
      try { coords = coordsJson ? (typeof coordsJson === 'string' ? JSON.parse(coordsJson) : coordsJson) : null; } catch (e) {}
      var congestion = null;
      try { congestion = congestionJson ? (typeof congestionJson === 'string' ? JSON.parse(congestionJson) : congestionJson) : null; } catch (e) {}
      if (coords && coords.length > 1) {
        routeCoords = coords;
        routeCongestion = Array.isArray(congestion) ? congestion : null;
        routeFitted = false;
        lastSplitIndex = -1;
        lastSplitPt = null;
      } else {
        routeCoords = null;
        routeCongestion = null;
        routeFitted = false;
        lastSplitIndex = -1;
      }
      applyRouteData();
    });
  };
  window.updateCaptain = function (lat, lng, heading, speed) {
    runOrQueue(function () {
      if (typeof lat === 'number' && typeof lng === 'number') {
        puck.update(lat, lng, heading, speed);
      } else {
        puck.clear();
      }
    });
  };
  window.setNavigationMode = function (enabled) {
    runOrQueue(function () { setNavModeInternal(enabled); });
  };
  window.setApproachingTurn = function (flag) {
    approaching = !!flag;
  };
  window.setVehicleType = function (type) {
    runOrQueue(function () { puck.setVehicleType(type); });
  };
  window.setTheme = function (dark) {
    isDark = !!dark;
    document.body.classList.toggle('dark', isDark);
    runOrQueue(function () {
      if (map.getLayer('wg-route-traveled')) {
        try { map.setPaintProperty('wg-route-traveled', 'line-color', isDark ? '#475569' : '#94A3B8'); } catch (e) {}
      }
      try { map.setStyle(isDark ? STYLE_DARK : STYLE_LIGHT, { diff: false }); } catch (e) {}
    });
  };
  window.recenter = function () {
    runOrQueue(function () { camera.recenter(); });
  };
  window.overview = function () {
    runOrQueue(function () { overviewInternal(); });
  };
})();
</script>
</body>
</html>`.replace('__TOKEN__', token);
}
