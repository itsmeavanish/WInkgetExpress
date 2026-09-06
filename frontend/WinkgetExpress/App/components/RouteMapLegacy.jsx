import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, Text } from 'react-native';
import { WebView } from 'react-native-webview';
import { fetchRoute } from '../utils/routing';
import { Colors } from '../constants/colors';

const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
    .pickup-pin {
      width: 12px; height: 12px; background: #22C55E; border-radius: 50%;
      border: 3px solid #fff; box-shadow: 0 2px 6px rgba(34,197,94,0.5);
    }
    .drop-pin {
      width: 12px; height: 12px; background: #EF4444; border-radius: 50%;
      border: 3px solid #fff; box-shadow: 0 2px 6px rgba(239,68,68,0.5);
    }
    .info-badge {
      position: absolute; bottom: 8px; left: 8px; right: 8px;
      background: rgba(255,255,255,0.95); border-radius: 8px;
      padding: 6px 10px; font-family: system-ui; font-size: 12px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1); display: none;
      z-index: 1000;
    }
    .info-badge.visible { display: flex; flex-direction: row; gap: 12px; }
    
    .captain-dot { width: 24px; height: 24px; background: #000; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 4px 10px rgba(0,0,0,0.5); z-index: 10; display: flex; align-items: center; justify-content: center; }
    .captain-dot-inner { font-size: 12px; }
    .captain-pulse { position: absolute; width: 48px; height: 48px; border-radius: 50%; background: rgba(0,0,0,0.15); animation: captainPulse 2s infinite ease-out; }
    @keyframes captainPulse { 0% { transform: scale(0.5); opacity: 1; } 100% { transform: scale(1.2); opacity: 0; } }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="info" class="info-badge"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    var pickupMarker = null, dropMarker = null, routeLine = null;

    function setMarkers(pickup, drop) {
      if (pickupMarker) map.removeLayer(pickupMarker);
      if (dropMarker) map.removeLayer(dropMarker);

      if (pickup) {
        pickupMarker = L.marker([pickup.lat, pickup.lng], {
          icon: L.divIcon({ className: '', html: '<div class="pickup-pin"></div>', iconSize: [12,12], iconAnchor: [6,6] })
        }).addTo(map);
      }
      if (drop) {
        dropMarker = L.marker([drop.lat, drop.lng], {
          icon: L.divIcon({ className: '', html: '<div class="drop-pin"></div>', iconSize: [12,12], iconAnchor: [6,6] })
        }).addTo(map);
      }

      if (pickup && drop) {
        map.fitBounds([[pickup.lat, pickup.lng], [drop.lat, drop.lng]], { padding: [40, 40] });
      } else if (pickup) {
        map.setView([pickup.lat, pickup.lng], 14);
      }
    }

    function updateRoute(coordsJson, distKm, durMin) {
      if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      try {
        var coords = JSON.parse(coordsJson);
        if (coords && coords.length > 1) {
          var latlngs = coords.map(function(c) { return [c.lat, c.lng]; });
          routeLine = L.polyline(latlngs, { color: '#6366F1', weight: 4, opacity: 0.85 }).addTo(map);
          map.fitBounds(routeLine.getBounds(), { padding: [40, 40] });
        }
      } catch(e) {}

      var info = document.getElementById('info');
      if (distKm && durMin) {
        info.innerHTML = '<span><b>' + distKm.toFixed(1) + ' km</b></span><span>' + Math.round(durMin) + ' min</span>';
        info.className = 'info-badge visible';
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
            iconSize: [48, 48], iconAnchor: [24, 24]
          });
          this.marker = L.marker([lat, lng], { icon: capIcon, zIndexOffset: 1000 }).addTo(this.map);
        }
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
      vehicleCtrl.updatePosition(lat, lng);
    }

    window.setMarkers = setMarkers;
    window.updateRoute = updateRoute;
    window.updateCaptain = updateCaptain;
    window.ReactNativeWebView.postMessage('ready');

  </script>
</body>
</html>
`;

export default function RouteMap({ pickup, drop, style, captainLocation }) {
  const webViewRef = useRef(null);
  const [isReady, setIsReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const routeReqId = useRef(0);

  useEffect(() => {
    if (!isReady || !pickup || !drop) return;

    const js = `window.setMarkers(${JSON.stringify(pickup)}, ${JSON.stringify(drop)}); true;`;
    webViewRef.current?.injectJavaScript(js);

    const thisReqId = ++routeReqId.current;
    const controller = new AbortController();
    setLoading(true);
    fetchRoute(pickup, drop, { signal: controller.signal }).then(({ route: result }) => {
      if (thisReqId !== routeReqId.current) return;
      setLoading(false);
      if (result && result.geometry.length > 1) {
        const distKm = result.distanceMeters / 1000;
        const durMin = result.durationSeconds / 60;
        const routeJs = `window.updateRoute('${JSON.stringify(result.geometry)}', ${distKm}, ${durMin}); true;`;
        webViewRef.current?.injectJavaScript(routeJs);
        setError(null);
      } else {
        setError('Route unavailable');
      }
    }).catch(() => {
      if (thisReqId !== routeReqId.current) return;
      setLoading(false);
      setError('Route unavailable');
    });
    return () => { controller.abort(); };
  }, [isReady, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng]);

  useEffect(() => {
    if (isReady && captainLocation) {
      const js = `window.updateCaptain(${captainLocation.lat}, ${captainLocation.lng}); true;`;
      webViewRef.current?.injectJavaScript(js);
    }
  }, [isReady, captainLocation?.lat, captainLocation?.lng]);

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
          scrollEnabled={false}
          bounces={false}
        />
      </View>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="small" color={Colors.primary} />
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
    height: 200,
    borderRadius: 12,
    backgroundColor: '#f0f0f0',
  },
  webviewWrapper: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  webview: {
    flex: 1,
  },
  loadingOverlay: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 16,
    padding: 6,
  },
  errorBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  errorText: {
    fontSize: 11,
    color: '#6B7280',
  },
});
