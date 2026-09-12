import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { fetchRoute } from '../utils/routing';
import { Colors } from '../constants/colors';

function normalizeCoord(pt) {
  if (!pt) return null;
  const lat = typeof pt.lat === 'number' ? pt.lat : (pt.coords?.lat || (Array.isArray(pt) ? pt[0] : null));
  const lng = typeof pt.lng === 'number' ? pt.lng : (pt.coords?.lng || (Array.isArray(pt) ? pt[1] : null));
  if (typeof lat === 'number' && !isNaN(lat) && typeof lng === 'number' && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
    return { lat, lng };
  }
  return null;
}

const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #f1f5f9; overflow: hidden; }
    
    .pickup-marker { display: flex; flex-direction: column; align-items: center; }
    .pickup-label { background: #16A34A; color: #fff; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 6px; font-family: system-ui, sans-serif; white-space: nowrap; box-shadow: 0 2px 4px rgba(0,0,0,0.25); margin-bottom: 2px; }
    .pickup-pin { width: 14px; height: 14px; background: #22C55E; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 2px 6px rgba(22,163,74,0.6); }

    .drop-marker { display: flex; flex-direction: column; align-items: center; }
    .drop-label { background: #DC2626; color: #fff; font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 6px; font-family: system-ui, sans-serif; white-space: nowrap; box-shadow: 0 2px 4px rgba(0,0,0,0.25); margin-bottom: 2px; }
    .drop-pin { width: 14px; height: 14px; background: #EF4444; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 2px 6px rgba(220,38,38,0.6); }

    .captain-dot { width: 26px; height: 26px; background: #0F172A; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 4px 10px rgba(0,0,0,0.4); z-index: 10; display: flex; align-items: center; justify-content: center; }
    .captain-dot-inner { font-size: 13px; line-height: 1; }
    .captain-pulse { position: absolute; width: 50px; height: 50px; border-radius: 50%; background: rgba(37,99,235,0.25); animation: captainPulse 2s infinite ease-out; }
    @keyframes captainPulse { 0% { transform: scale(0.5); opacity: 1; } 100% { transform: scale(1.3); opacity: 0; } }

    .info-badge {
      position: absolute; bottom: 10px; left: 10px; right: 10px;
      background: rgba(255,255,255,0.95); border-radius: 10px;
      padding: 8px 12px; font-family: system-ui, -apple-system, sans-serif; font-size: 12px; color: #1E293B;
      box-shadow: 0 4px 12px rgba(0,0,0,0.12); display: none;
      z-index: 1000; align-items: center; justify-content: space-between;
    }
    .info-badge.visible { display: flex; }
    .info-tag { font-weight: 700; color: #2563EB; }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="info" class="info-badge"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([20.5937, 78.9629], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, subdomains: ['a','b','c'] }).addTo(map);

    var pickupMarker = null, dropMarker = null, routeLineCasing = null, routeLineCore = null;
    var currentPickup = null, currentDrop = null, currentRoute = null;

    setTimeout(function() { map.invalidateSize(); }, 200);

    function fitAll() {
      var points = [];
      if (currentPickup) points.push([currentPickup.lat, currentPickup.lng]);
      if (currentDrop) points.push([currentDrop.lat, currentDrop.lng]);
      if (vehicleCtrl && vehicleCtrl.currentLat && vehicleCtrl.currentLng) {
        points.push([vehicleCtrl.currentLat, vehicleCtrl.currentLng]);
      }
      if (points.length >= 2) {
        map.fitBounds(points, { padding: [45, 45], maxZoom: 16 });
      } else if (points.length === 1) {
        map.setView(points[0], 15);
      }
    }

    function setMarkers(pickup, drop) {
      currentPickup = pickup;
      currentDrop = drop;

      if (pickupMarker) { map.removeLayer(pickupMarker); pickupMarker = null; }
      if (dropMarker) { map.removeLayer(dropMarker); dropMarker = null; }

      if (pickup && typeof pickup.lat === 'number' && typeof pickup.lng === 'number') {
        pickupMarker = L.marker([pickup.lat, pickup.lng], {
          icon: L.divIcon({ className: '', html: '<div class="pickup-marker"><div class="pickup-label">PICKUP</div><div class="pickup-pin"></div></div>', iconSize: [50,30], iconAnchor: [25,30] })
        }).addTo(map);
      }

      if (drop && typeof drop.lat === 'number' && typeof drop.lng === 'number') {
        dropMarker = L.marker([drop.lat, drop.lng], {
          icon: L.divIcon({ className: '', html: '<div class="drop-marker"><div class="drop-label">DROP</div><div class="drop-pin"></div></div>', iconSize: [50,30], iconAnchor: [25,30] })
        }).addTo(map);
      }

      if (!currentRoute) {
        fitAll();
      }
    }

    function updateRoute(coordsJson, distKm, durMin) {
      if (routeLineCasing) { map.removeLayer(routeLineCasing); routeLineCasing = null; }
      if (routeLineCore) { map.removeLayer(routeLineCore); routeLineCore = null; }
      currentRoute = null;

      var info = document.getElementById('info');
      try {
        var coords = typeof coordsJson === 'string' ? JSON.parse(coordsJson) : coordsJson;
        if (coords && coords.length > 1) {
          currentRoute = coords;
          var latlngs = coords.map(function(c) { return [c.lat, c.lng]; });
          routeLineCasing = L.polyline(latlngs, { color: '#1E3A8A', weight: 7, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }).addTo(map);
          routeLineCore = L.polyline(latlngs, { color: '#3B82F6', weight: 4.5, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(map);
          map.fitBounds(routeLineCasing.getBounds(), { padding: [45, 45], maxZoom: 16 });
        }
      } catch(e) {}

      if (distKm && durMin && currentRoute) {
        info.innerHTML = '<span>Distance: <b class="info-tag">' + Number(distKm).toFixed(1) + ' km</b></span><span>Est. Time: <b class="info-tag">' + Math.round(durMin) + ' min</b></span>';
        info.className = 'info-badge visible';
      } else {
        info.className = 'info-badge';
        info.innerHTML = '';
      }
    }

    class InterpolationEngine {
      static lerp(start, end, factor) { return start + (end - start) * factor; }
      static getBearing(lat1, lng1, lat2, lng2) {
        const toRad = Math.PI / 180;
        const dLng = (lng2 - lng1) * toRad;
        const y = Math.sin(dLng) * Math.cos(lat2 * toRad);
        const x = Math.cos(lat1 * toRad) * Math.sin(lat2 * toRad) - Math.sin(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.cos(dLng);
        return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
      }
      static distance(lat1, lng1, lat2, lng2) {
        const R = 6371e3;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLng = (lng2 - lng1) * Math.PI / 180;
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng/2) * Math.sin(dLng/2);
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
      }
    }

    class VehicleAnimationController {
      constructor(map) {
        this.map = map;
        this.marker = null; this.lastGpsLat = null; this.lastGpsLng = null;
        this.currentLat = null; this.currentLng = null; this.currentHeading = 0;
        this.velocityLat = 0; this.velocityLng = 0; this.speed = 0;
        this.lastUpdateTime = performance.now(); this.lastFrameTime = performance.now();
        this.animationFrame = null;
      }
      updatePosition(lat, lng) {
        const now = performance.now();
        if (this.lastGpsLat !== null && this.lastGpsLng !== null) {
          const dt = (now - this.lastUpdateTime) / 1000;
          if (dt > 0) {
            this.velocityLat = (lat - this.lastGpsLat) / dt;
            this.velocityLng = (lng - this.lastGpsLng) / dt;
            this.speed = InterpolationEngine.distance(this.lastGpsLat, this.lastGpsLng, lat, lng) / dt;
            if (this.speed > 1) this.currentHeading = InterpolationEngine.getBearing(this.lastGpsLat, this.lastGpsLng, lat, lng);
          }
        } else {
          this.currentLat = lat; this.currentLng = lng;
        }
        this.lastGpsLat = lat; this.lastGpsLng = lng; this.lastUpdateTime = now;
        
        if (!this.marker) {
          const capIcon = L.divIcon({
            className: 'custom-div-icon',
            html: '<div class="counter-rotate" style="width: 100%; height: 100%; display: flex; justify-content: center; align-items: center;"><div class="captain-pulse"></div><div class="captain-dot"><span class="captain-dot-inner">🏍️</span></div></div>',
            iconSize: [50, 50], iconAnchor: [25, 25]
          });
          this.marker = L.marker([lat, lng], { icon: capIcon, zIndexOffset: 1000 }).addTo(this.map);
        }
      }
      clear() {
        if (this.marker) {
          this.map.removeLayer(this.marker);
          this.marker = null;
        }
        this.lastGpsLat = null;
        this.lastGpsLng = null;
        this.currentLat = null;
        this.currentLng = null;
      }
      start() {
        const loop = (time) => {
          const dt = Math.min((time - this.lastFrameTime) / 1000, 0.1);
          this.lastFrameTime = time;
          this.tick(dt);
          this.animationFrame = requestAnimationFrame(loop);
        };
        this.lastFrameTime = performance.now();
        this.animationFrame = requestAnimationFrame(loop);
      }
      tick(dt) {
        if (this.lastGpsLat === null) return;
        const predictT = Math.min((performance.now() - this.lastUpdateTime) / 1000, 2.0);
        const targetLat = this.lastGpsLat + this.velocityLat * predictT;
        const targetLng = this.lastGpsLng + this.velocityLng * predictT;
        
        const ease = 1 - Math.exp(-dt * 3);
        this.currentLat = InterpolationEngine.lerp(this.currentLat, targetLat, ease);
        this.currentLng = InterpolationEngine.lerp(this.currentLng, targetLng, ease);
        
        if (this.marker) {
          const el = this.marker.getElement();
          if (el) {
            const rotEl = el.querySelector('.counter-rotate');
            if (rotEl) rotEl.style.transform = 'rotate(' + this.currentHeading + 'deg)';
            const pos = this.map.latLngToLayerPoint([this.currentLat, this.currentLng]);
            L.DomUtil.setPosition(el, pos);
            if (Math.random() < 0.05) this.marker.setLatLng([this.currentLat, this.currentLng]);
          }
        }
      }
    }

    const vehicleCtrl = new VehicleAnimationController(map);
    vehicleCtrl.start();

    function updateCaptain(lat, lng) {
      if (typeof lat === 'number' && typeof lng === 'number') {
        vehicleCtrl.updatePosition(lat, lng);
      } else {
        vehicleCtrl.clear();
      }
    }

    function zoomIn() { map.zoomIn(); }
    function zoomOut() { map.zoomOut(); }
    function recenter() { fitAll(); }

    window.setMarkers = setMarkers;
    window.updateRoute = updateRoute;
    window.updateCaptain = updateCaptain;
    window.zoomIn = zoomIn;
    window.zoomOut = zoomOut;
    window.recenter = recenter;
    window.fitAll = fitAll;

    window.ReactNativeWebView.postMessage('ready');
  </script>
</body>
</html>
`;

export default function RouteMap({
  pickup: rawPickup,
  drop: rawDrop,
  delivery: rawDelivery,
  destination: rawDestination,
  style,
  captainLocation: rawCaptain,
  routeCoordinates,
  showControls = true,
}) {
  const webViewRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const pickup = normalizeCoord(rawPickup);
  const drop = normalizeCoord(rawDrop || rawDelivery || rawDestination);
  const captainLocation = normalizeCoord(rawCaptain);

  const routeReqId = useRef(0);

  const injectSafe = useCallback((js) => {
    if (isReady && webViewRef.current) {
      webViewRef.current.injectJavaScript(js);
    }
  }, [isReady]);

  // Sync Markers
  useEffect(() => {
    if (!isReady) return;
    const pStr = pickup ? JSON.stringify(pickup) : 'null';
    const dStr = drop ? JSON.stringify(drop) : 'null';
    injectSafe(`window.setMarkers(${pStr}, ${dStr}); true;`);
  }, [isReady, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, injectSafe]);

  // Sync Route or Fetch if not provided
  useEffect(() => {
    if (!isReady) return;

    if (!pickup || !drop) {
      injectSafe('window.updateRoute(null); true;');
      setLoading(false);
      setError(null);
      return;
    }

    if (routeCoordinates && Array.isArray(routeCoordinates) && routeCoordinates.length > 1) {
      injectSafe(`window.updateRoute(${JSON.stringify(routeCoordinates)}); true;`);
      setLoading(false);
      setError(null);
      return;
    }

    const thisReqId = ++routeReqId.current;
    const controller = new AbortController();
    setLoading(true);

    fetchRoute(pickup, drop, { signal: controller.signal })
      .then(({ route: result }) => {
        if (thisReqId !== routeReqId.current) return;
        setLoading(false);
        if (result && result.geometry && result.geometry.length > 1) {
          const distKm = result.distanceMeters / 1000;
          const durMin = result.durationSeconds / 60;
          injectSafe(`window.updateRoute(${JSON.stringify(result.geometry)}, ${distKm}, ${durMin}); true;`);
          setError(null);
        } else {
          // Direct line fallback
          const directLine = [pickup, drop];
          injectSafe(`window.updateRoute(${JSON.stringify(directLine)}); true;`);
          setError(null);
        }
      })
      .catch(() => {
        if (thisReqId !== routeReqId.current) return;
        setLoading(false);
        // Direct line fallback
        const directLine = [pickup, drop];
        injectSafe(`window.updateRoute(${JSON.stringify(directLine)}); true;`);
        setError(null);
      });

    return () => { controller.abort(); };
  }, [isReady, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, routeCoordinates, injectSafe]);

  // Sync Captain Live Location
  useEffect(() => {
    if (!isReady) return;
    if (captainLocation && typeof captainLocation.lat === 'number' && typeof captainLocation.lng === 'number') {
      injectSafe(`window.updateCaptain(${captainLocation.lat}, ${captainLocation.lng}); true;`);
    } else {
      injectSafe('window.updateCaptain(null, null); true;');
    }
  }, [isReady, captainLocation?.lat, captainLocation?.lng, injectSafe]);

  const handleZoomIn = () => injectSafe('window.zoomIn(); true;');
  const handleZoomOut = () => injectSafe('window.zoomOut(); true;');
  const handleRecenter = () => injectSafe('window.recenter(); true;');

  const handleMessage = (event) => {
    if (event.nativeEvent.data === 'ready') {
      setIsReady(true);
    }
  };

  return (
    <View style={[styles.container, style]}>
      <View style={styles.webviewWrapper}>
        <WebView
          ref={webViewRef}
          source={{ html: mapHtml }}
          style={styles.webview}
          onMessage={handleMessage}
          javaScriptEnabled
          domStorageEnabled
          originWhitelist={['*']}
          scrollEnabled
          bounces={false}
        />
      </View>

      {/* Floating Map Controls */}
      {showControls && isReady && (
        <View style={styles.controlsContainer}>
          <TouchableOpacity style={styles.controlBtn} onPress={handleZoomIn} activeOpacity={0.7}>
            <Ionicons name="add" size={18} color="#1E293B" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.controlBtn} onPress={handleZoomOut} activeOpacity={0.7}>
            <Ionicons name="remove" size={18} color="#1E293B" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.controlBtn, styles.recenterBtn]} onPress={handleRecenter} activeOpacity={0.7}>
            <Ionicons name="locate" size={16} color={Colors.primary || '#2563EB'} />
          </TouchableOpacity>
        </View>
      )}

      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={Colors.primary || '#2563EB'} />
        </View>
      )}
      {error && !loading && (
        <View style={styles.errorBadge}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 220,
    borderRadius: 14,
    backgroundColor: '#e2e8f0',
    overflow: 'hidden',
    position: 'relative',
  },
  webviewWrapper: {
    flex: 1,
    borderRadius: 14,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  controlsContainer: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 10,
    padding: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 3,
    gap: 4,
    zIndex: 100,
  },
  controlBtn: {
    width: 30,
    height: 30,
    borderRadius: 6,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recenterBtn: {
    backgroundColor: '#eff6ff',
    marginTop: 2,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 16,
    padding: 6,
    elevation: 2,
  },
  errorBadge: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    elevation: 2,
  },
  errorText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
});
