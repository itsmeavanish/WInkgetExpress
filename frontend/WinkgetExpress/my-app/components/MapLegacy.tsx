import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Platform, TouchableOpacity } from 'react-native';
import { WebView } from 'react-native-webview';
import { useNetwork } from './NetworkProvider';

interface MapProps {
  pickup?: { lat: number; lng: number } | null;
  drop?: { lat: number; lng: number } | null;
  currentLocation?: { lat: number; lng: number } | null;
  vehicleType?: string;
  theme?: 'light' | 'dark';
  style?: any;
  routeCoordinates?: { lat: number; lng: number }[] | null;
  recenterTrigger?: number;
}

const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <style>
    html, body {
      height: 100%; width: 100%; margin: 0; padding: 0; background-color: #f8f9fa; overflow: hidden;
    }
    #map-wrapper {
      position: absolute; top: 50%; left: 50%;
      width: 150vmax; height: 150vmax;
      transform: translate(-50%, -50%);
    }
    #map { width: 100%; height: 100%; }
    
    .captain-dot { width: 24px; height: 24px; background: #000; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 4px 10px rgba(0,0,0,0.5); z-index: 10; display: flex; align-items: center; justify-content: center; }
    .captain-dot-inner { font-size: 12px; }
    .captain-pulse { position: absolute; width: 48px; height: 48px; border-radius: 50%; background: rgba(0,0,0,0.15); animation: captainPulse 2s infinite ease-out; }
    @keyframes captainPulse { 0% { transform: scale(0.5); opacity: 1; } 100% { transform: scale(1.2); opacity: 0; } }
    
    .pickup-pin { width: 14px; height: 14px; background: #22C55E; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 2px 6px rgba(34,197,94,0.5); }
    .pickup-label { position: absolute; top: -30px; background: #22C55E; color: white; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 12px; white-space: nowrap; box-shadow: 0 2px 4px rgba(0,0,0,0.2); font-family: sans-serif; }
    .drop-pin { width: 14px; height: 14px; background: #EF4444; border-radius: 50%; border: 3px solid #FFF; box-shadow: 0 2px 6px rgba(239,68,68,0.5); }
    .drop-label { position: absolute; top: -30px; background: #EF4444; color: white; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 12px; white-space: nowrap; box-shadow: 0 2px 4px rgba(0,0,0,0.2); font-family: sans-serif; }
    
    body.dark-mode #map { filter: invert(90%) hue-rotate(180deg) brightness(85%) contrast(110%); }
    body.dark-mode .captain-dot { background: #FFF; border-color: #000; }
    body.dark-mode .captain-pulse { background: rgba(255,255,255,0.2); }
  </style>
</head>
<body>
  <div id="map-wrapper"><div id="map"></div></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>
    class InterpolationEngine {
      static lerp(start, end, factor) { return start + (end - start) * factor; }
      static lerpAngle(start, end, factor) {
        let diff = (end - start) % 360;
        diff = (diff + 360) % 360;
        if (diff > 180) diff -= 360;
        return start + diff * factor;
      }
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
      static findNearestPointOnSegment(p, a, b) {
        const atob = { x: b.lng - a.lng, y: b.lat - a.lat };
        const atop = { x: p.lng - a.lng, y: p.lat - a.lat };
        const lenSq = atob.x*atob.x + atob.y*atob.y;
        if (lenSq === 0) return { lat: a.lat, lng: a.lng };
        const dot = atop.x*atob.x + atop.y*atob.y;
        const t = Math.min(1, Math.max(0, dot / lenSq));
        return { lat: a.lat + atob.y * t, lng: a.lng + atob.x * t };
      }
    }

    class MapController {
      constructor() {
        this.map = null;
        this.currentTheme = null;
        this.pickupMarker = null;
        this.dropMarker = null;
      }
      init() {
        this.map = L.map('map', { zoomControl: false, attributionControl: false, fadeAnimation: false }).setView([19.0760, 72.8777], 15);
        L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd' }).addTo(this.map);
      }
      setTheme(isDark) {
        const newTheme = isDark ? 'dark' : 'light';
        if (this.currentTheme !== newTheme) {
          this.currentTheme = newTheme;
          document.body.classList.toggle('dark-mode', isDark);
        }
      }
      updatePins(pLat, pLng, dLat, dLng) {
        if (pLat && pLng) {
          if (!this.pickupMarker) {
            const pIcon = L.divIcon({ className: 'custom-div-icon', html: '<div class="counter-rotate" style="width: 100%; height: 100%; display: flex; justify-content: center; align-items: center;"><div class="pickup-label">PICKUP</div><div class="pickup-pin"></div></div>', iconSize: [14,14], iconAnchor: [7,7] });
            this.pickupMarker = L.marker([pLat, pLng], { icon: pIcon }).addTo(this.map);
          } else {
            this.pickupMarker.setLatLng([pLat, pLng]);
          }
        } else if (this.pickupMarker) { this.map.removeLayer(this.pickupMarker); this.pickupMarker = null; }
        
        if (dLat && dLng) {
          if (!this.dropMarker) {
            const dIcon = L.divIcon({ className: 'custom-div-icon', html: '<div class="counter-rotate" style="width: 100%; height: 100%; display: flex; justify-content: center; align-items: center;"><div class="drop-label">DROP</div><div class="drop-pin"></div></div>', iconSize: [14,14], iconAnchor: [7,7] });
            this.dropMarker = L.marker([dLat, dLng], { icon: dIcon }).addTo(this.map);
          } else {
            this.dropMarker.setLatLng([dLat, dLng]);
          }
        } else if (this.dropMarker) { this.map.removeLayer(this.dropMarker); this.dropMarker = null; }
      }
    }

    class RouteController {
      constructor(map) {
        this.map = map;
        this.routeCoords = null;
        this.casing = null;
        this.completed = null;
        this.remaining = null;
        this.isDark = false;
      }
      setTheme(isDark) {
        this.isDark = isDark;
        this.render();
      }
      setRoute(coords) {
        this.routeCoords = coords;
        this.render();
      }
      render() {
        if (!this.routeCoords || this.routeCoords.length < 2) {
          if (this.casing) this.map.removeLayer(this.casing);
          if (this.completed) this.map.removeLayer(this.completed);
          if (this.remaining) this.map.removeLayer(this.remaining);
          this.casing = this.completed = this.remaining = null;
          return;
        }
        if (!this.casing) {
          this.casing = L.polyline([], { color: '#000000', weight: 10, opacity: 0.15, lineCap: 'round', lineJoin: 'round' }).addTo(this.map);
          this.completed = L.polyline([], { color: '#9CA3AF', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(this.map);
          this.remaining = L.polyline([], { color: '#3B82F6', weight: 6, opacity: 1, lineCap: 'round', lineJoin: 'round' }).addTo(this.map);
        }
        this.casing.setLatLngs(this.routeCoords);
        this.remaining.setLatLngs(this.routeCoords);
        this.completed.setLatLngs([]);
        
        this.remaining.setStyle({ color: this.isDark ? '#60A5FA' : '#2563EB' });
        this.completed.setStyle({ color: this.isDark ? '#4B5563' : '#9CA3AF' });
      }
      updateProgress(lat, lng) {
        if (!this.routeCoords || this.routeCoords.length < 2) return;
        let minDist = Infinity, splitIndex = 0, splitPt = null;
        for (let i = 0; i < this.routeCoords.length - 1; i++) {
          const pt = InterpolationEngine.findNearestPointOnSegment({lat, lng}, { lat: this.routeCoords[i][0], lng: this.routeCoords[i][1] }, { lat: this.routeCoords[i+1][0], lng: this.routeCoords[i+1][1] });
          const d = InterpolationEngine.distance(lat, lng, pt.lat, pt.lng);
          if (d < minDist) { minDist = d; splitIndex = i; splitPt = pt; }
        }
        if (splitPt && minDist < 150) {
          const comp = this.routeCoords.slice(0, splitIndex + 1);
          comp.push([splitPt.lat, splitPt.lng]);
          const rem = [[splitPt.lat, splitPt.lng]];
          rem.push(...this.routeCoords.slice(splitIndex + 1));
          
          if (comp.length > 1) this.completed.setLatLngs(comp);
          else this.completed.setLatLngs([]);
          
          if (rem.length > 1) this.remaining.setLatLngs(rem);
          else this.remaining.setLatLngs([]);
        }
      }
    }

    class CameraController {
      constructor(map) {
        this.map = map;
        this.isFollowing = true;
        this.targetLat = null;
        this.targetLng = null;
        this.targetHeading = 0;
        this.targetZoom = 19;
        this.currentLat = null;
        this.currentLng = null;
        this.currentHeading = 0;
        this.currentZoom = 19;
        this.mapContainer = document.getElementById('map');
      }
      setFollow(following) {
        if (this.isFollowing === following) return;
        this.isFollowing = following;
        if (!following) {
          this.targetHeading = 0;
        } else {
          const center = this.map.getCenter();
          const zoom = this.map.getZoom();
          const offsetPixels = window.innerHeight * 0.25;
          const centerPoint = this.map.project(center, zoom);
          const rad = this.currentHeading * Math.PI / 180;
          const dx = Math.sin(rad) * offsetPixels;
          const dy = -Math.cos(rad) * offsetPixels;
          const virtualLatLng = this.map.unproject(L.point(centerPoint.x - dx, centerPoint.y - dy), zoom);
          this.currentLat = virtualLatLng.lat;
          this.currentLng = virtualLatLng.lng;
          this.currentZoom = zoom;
        }
      }
      updateTarget(lat, lng, heading, speed) {
        if (this.isFollowing) {
          this.targetLat = lat; this.targetLng = lng; this.targetHeading = heading;
          if (speed < 1) this.targetZoom = 19;
          else if (speed < 10) this.targetZoom = 17;
          else if (speed < 20) this.targetZoom = 15.5;
          else this.targetZoom = 14;
        }
      }
      animate(dt) {
        if (!this.targetLat) return;
        if (this.currentLat === null) {
          this.currentLat = this.targetLat; this.currentLng = this.targetLng;
          this.currentHeading = this.targetHeading; this.currentZoom = this.targetZoom;
        }
        const ease = 1 - Math.exp(-dt * 4);
        if (this.isFollowing) {
          this.currentLat = InterpolationEngine.lerp(this.currentLat, this.targetLat, ease);
          this.currentLng = InterpolationEngine.lerp(this.currentLng, this.targetLng, ease);
          this.currentZoom = InterpolationEngine.lerp(this.currentZoom, this.targetZoom, ease);
        }
        this.currentHeading = InterpolationEngine.lerpAngle(this.currentHeading, this.targetHeading, ease);
        
        if (this.isFollowing) {
          const offsetPixels = window.innerHeight * 0.25;
          const centerPoint = this.map.project([this.currentLat, this.currentLng], this.currentZoom);
          const rad = this.currentHeading * Math.PI / 180;
          const dx = Math.sin(rad) * offsetPixels;
          const dy = -Math.cos(rad) * offsetPixels;
          const offsetLatLng = this.map.unproject(L.point(centerPoint.x + dx, centerPoint.y + dy), this.currentZoom);
          this.map.setView(offsetLatLng, this.currentZoom, { animate: false });
        }
        this.mapContainer.style.transform = 'rotate(' + (-this.currentHeading) + 'deg)';
        document.querySelectorAll('.counter-rotate').forEach(el => {
          el.style.transform = 'rotate(' + this.currentHeading + 'deg)';
        });
      }
    }

    class GestureController {
      constructor(map, cameraCtrl) {
        const onInteract = () => cameraCtrl.setFollow(false);
        map.on('dragstart zoomstart', onInteract);
        const c = map.getContainer();
        c.addEventListener('touchstart', onInteract, {passive: true});
        c.addEventListener('mousedown', onInteract, {passive: true});
        c.addEventListener('wheel', onInteract, {passive: true});
      }
    }

    class VehicleAnimationController {
      constructor(map, cameraCtrl, routeCtrl) {
        this.map = map; this.cameraCtrl = cameraCtrl; this.routeCtrl = routeCtrl;
        this.marker = null; this.lastGpsLat = null; this.lastGpsLng = null;
        this.currentLat = null; this.currentLng = null; this.currentHeading = 0;
        this.velocityLat = 0; this.velocityLng = 0; this.speed = 0;
        this.lastUpdateTime = performance.now(); this.lastFrameTime = performance.now();
        this.animationFrame = null; this.vehicleEmoji = '🏍️';
      }
      setVehicleType(type) {
        this.vehicleEmoji = type === 'cab' ? '🚗' : type === 'truck' ? '🚚' : '🏍️';
        if (this.marker) document.querySelector('.captain-dot-inner').innerText = this.vehicleEmoji;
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
            html: '<div class="counter-rotate" style="width: 100%; height: 100%; display: flex; justify-content: center; align-items: center;"><div class="captain-pulse"></div><div class="captain-dot"><span class="captain-dot-inner">' + this.vehicleEmoji + '</span></div></div>',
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
      stop() {
        if (this.animationFrame) cancelAnimationFrame(this.animationFrame);
      }
      tick(dt) {
        if (this.lastGpsLat === null) return;
        const predictT = Math.min((performance.now() - this.lastUpdateTime) / 1000, 2.0);
        const targetLat = this.lastGpsLat + this.velocityLat * predictT;
        const targetLng = this.lastGpsLng + this.velocityLng * predictT;
        
        const ease = 1 - Math.exp(-dt * 3);
        this.currentLat = InterpolationEngine.lerp(this.currentLat, targetLat, ease);
        this.currentLng = InterpolationEngine.lerp(this.currentLng, targetLng, ease);
        
        this.cameraCtrl.updateTarget(this.currentLat, this.currentLng, this.currentHeading, this.speed);
        this.cameraCtrl.animate(dt);
        
        if (this.marker) {
          const pos = this.map.latLngToLayerPoint([this.currentLat, this.currentLng]);
          const el = this.marker.getElement();
          if (el) {
            L.DomUtil.setPosition(el, pos);
            if (Math.random() < 0.05) this.marker.setLatLng([this.currentLat, this.currentLng]);
          }
        }
        this.routeCtrl.updateProgress(this.currentLat, this.currentLng);
      }
    }

    class AppEngine {
      constructor() {
        this.mapCtrl = new MapController();
        this.mapCtrl.init();
        this.cameraCtrl = new CameraController(this.mapCtrl.map);
        this.routeCtrl = new RouteController(this.mapCtrl.map);
        this.gestureCtrl = new GestureController(this.mapCtrl.map, this.cameraCtrl);
        this.vehicleCtrl = new VehicleAnimationController(this.mapCtrl.map, this.cameraCtrl, this.routeCtrl);
        this.vehicleCtrl.start();
      }
      updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark) {
        this.mapCtrl.setTheme(isDark);
        this.routeCtrl.setTheme(isDark);
        this.mapCtrl.updatePins(pLat, pLng, dLat, dLng);
        this.vehicleCtrl.setVehicleType(vehicle);
        if (lat && lng) this.vehicleCtrl.updatePosition(lat, lng);
      }
      updateRoute(coords) {
        if (coords && coords.length > 1) this.routeCtrl.setRoute(coords.map(c => [c.lat, c.lng]));
        else this.routeCtrl.setRoute(null);
      }
      centerOnCaptain() {
        this.cameraCtrl.setFollow(true);
      }
      destroy() {
        this.vehicleCtrl.stop();
        this.mapCtrl.map.remove();
      }
    }

    let engine = null;
    let pendingUpdate = null;

    function initMap() {
      if (typeof L === 'undefined') { setTimeout(initMap, 100); return; }
      engine = new AppEngine();
      if (pendingUpdate) {
        engine.updateMap(pendingUpdate.lat, pendingUpdate.lng, pendingUpdate.pLat, pendingUpdate.pLng, pendingUpdate.dLat, pendingUpdate.dLng, pendingUpdate.vehicle, pendingUpdate.isDark);
        pendingUpdate = null;
      }
    }

    function updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark) {
      if (engine) engine.updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark);
      else pendingUpdate = { lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark };
    }
    function updateRoute(coordsJson) {
      try {
        const coords = typeof coordsJson === 'string' ? JSON.parse(coordsJson) : coordsJson;
        if (engine) engine.updateRoute(coords);
      } catch(e) {}
    }
    function centerOnCaptain() {
      if (engine) engine.centerOnCaptain();
    }
    
    // Cleanup for HMR or unmount
    window.addEventListener('beforeunload', () => {
      if (engine) engine.destroy();
    });

    initMap();
  </script>
</body>
</html>
`;

export default function Map({ pickup, drop, currentLocation, vehicleType = 'bike', theme = 'light', style, routeCoordinates, recenterTrigger }: MapProps) {
  const webViewRef = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const { isConnected } = useNetwork();

  const pendingJsRef = useRef<string[]>([]);

  const injectSafe = (js: string) => {
    if (!isLoaded) {
      pendingJsRef.current.push(js);
      return;
    }
    if (Platform.OS === 'web') {
      try {
        const win = (webViewRef.current as any)?.contentWindow;
        if (win) { win.eval(js); }
      } catch {}
    } else if (webViewRef.current) {
      webViewRef.current.injectJavaScript(js);
    }
  };

  const triggerRouteUpdate = () => {
    const routeJson = routeCoordinates && routeCoordinates.length > 1
      ? JSON.stringify(routeCoordinates)
      : 'null';
    injectSafe(`if (window.updateRoute) { window.updateRoute(${routeJson}); } true;`);
  };

  const triggerUpdate = () => {
    const lat = currentLocation?.lat || 0;
    const lng = currentLocation?.lng || 0;
    const pLat = pickup?.lat || 0;
    const pLng = pickup?.lng || 0;
    const dLat = drop?.lat || 0;
    const dLng = drop?.lng || 0;
    const isDark = theme === 'dark';
    injectSafe(`if (window.updateMap) { window.updateMap(${lat}, ${lng}, ${pLat}, ${pLng}, ${dLat}, ${dLng}, "${vehicleType}", ${isDark}); } true;`);
  };

  // Flush queued JS when WebView becomes ready
  useEffect(() => {
    if (isLoaded && pendingJsRef.current.length > 0) {
      const pending = pendingJsRef.current.splice(0);
      pending.forEach(js => injectSafe(js));
    }
  }, [isLoaded]);

  useEffect(() => {
    triggerUpdate();
  }, [currentLocation?.lat, currentLocation?.lng, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, vehicleType, theme, isLoaded]);

  useEffect(() => {
    triggerRouteUpdate();
  }, [routeCoordinates]);

  useEffect(() => {
    if (recenterTrigger && currentLocation) {
      injectSafe(`if (typeof centerOnCaptain === 'function') { centerOnCaptain(${currentLocation.lat}, ${currentLocation.lng}); } true;`);
    }
  }, [recenterTrigger, currentLocation]);

  if (!isConnected) {
    return (
      <View style={[styles.container, styles.offlinePlaceholder, style]}>
        <Text style={styles.offlineIcon}>&#x1F5FA;</Text>
        <Text style={styles.offlineText}>Map unavailable offline</Text>
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View style={[styles.container, style]}>
        <iframe
          ref={webViewRef}
          srcDoc={mapHtml}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            backgroundColor: '#ffffff',
          }}
          onLoad={() => {
            setIsLoaded(true);
          }}
        />
        {!isLoaded && (
          <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
            <ActivityIndicator size="large" color="#0F62FE" style={styles.spinner} />
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      <WebView
        ref={webViewRef}
        source={{ html: mapHtml, baseUrl: 'https://cdnjs.cloudflare.com' }}
        javaScriptEnabled
        domStorageEnabled
        originWhitelist={['*']}
        mixedContentMode="always"
        onLoadEnd={() => setIsLoaded(true)}
        style={styles.webview}
        onMessage={(event) => {
          // // console.log("WEBVIEW MESSAGE:", event.nativeEvent.data);
        }}
        onError={(event) => {
          // // console.log("WEBVIEW ERROR:", event.nativeEvent);
        }}
        onHttpError={(event) => {
          // // console.log("HTTP ERROR:", event.nativeEvent);
        }}
      />
      {/* Rapido parity: locate button — re-engages the follow camera after
          the captain pans away (the engine breaks follow on gestures). */}
      {isLoaded && (
        <TouchableOpacity
          style={styles.recenterFab}
          onPress={() => injectSafe('if (window.centerOnCaptain) { window.centerOnCaptain(); } true;')}
          activeOpacity={0.85}
        >
          <Text style={styles.recenterIcon}>🎯</Text>
        </TouchableOpacity>
      )}
      {!isLoaded && (
        <View style={StyleSheet.absoluteFillObject} pointerEvents="none">
          <ActivityIndicator size="large" color="#0F62FE" style={styles.spinner} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    backgroundColor: '#ffffff',
  },
  webview: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  recenterFab: {
    position: 'absolute',
    bottom: '42%',
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FFFFFFEE',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 6,
  },
  recenterIcon: {
    fontSize: 20,
  },
  spinner: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  offlinePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
  },
  offlineIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  offlineText: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '500',
  },
});