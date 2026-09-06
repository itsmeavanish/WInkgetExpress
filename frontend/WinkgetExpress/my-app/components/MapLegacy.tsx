import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, Text, ActivityIndicator, Platform } from 'react-native';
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
}

const mapHtml = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css" />
  <style>
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      background-color: #f8f9fa;
    }
    /* Native dark mode map tiles used instead of CSS filter */
    .captain-marker {
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
      width: 48px;
      height: 48px;
    }
    .captain-dot {
      width: 20px;
      height: 20px;
      background: #000000;
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 8px rgba(0,0,0,0.4);
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .captain-dot-inner {
      font-size: 10px;
    }
    .captain-pulse {
      position: absolute;
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.12);
      animation: captainPulse 2s infinite ease-out;
    }
    @keyframes captainPulse {
      0% { transform: scale(0.4); opacity: 0.7; }
      100% { transform: scale(1); opacity: 0; }
    }
    .pickup-pin {
      width: 12px;
      height: 12px;
      background: #22C55E;
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(34,197,94,0.5);
    }
    .pickup-label {
      position: absolute;
      top: -28px;
      left: 50%;
      transform: translateX(-50%);
      background: #22C55E;
      color: white;
      font-size: 10px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 10px;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .drop-pin {
      width: 12px;
      height: 12px;
      background: #EF4444;
      border-radius: 50%;
      border: 3px solid #FFFFFF;
      box-shadow: 0 2px 6px rgba(239,68,68,0.5);
    }
    .drop-label {
      position: absolute;
      top: -28px;
      left: 50%;
      transform: translateX(-50%);
      background: #EF4444;
      color: white;
      font-size: 10px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 10px;
      white-space: nowrap;
      box-shadow: 0 2px 4px rgba(0,0,0,0.2);
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    }
    .pin-container {
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>
    setTimeout(function() {
      if (typeof L === 'undefined') {
        var link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        var script = document.createElement('script');
        script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
        document.body.appendChild(script);
      }
    }, 1200);

    var map = null;
    var tileLayer = null;
    var currentTheme = null;
    var currentMarker = null;
    var pickupMarker = null;
    var dropMarker = null;
    var routeLine = null;
    var pendingUpdate = null;
    var hasFramedRoute = false;

    function initMap() {
      if (typeof L === 'undefined') {
        setTimeout(initMap, 100);
        return;
      }

      map = L.map('map', {
        zoomControl: false,
        attributionControl: false
      }).setView([19.0760, 72.8777], 14);

      var initialIsDark = pendingUpdate ? pendingUpdate.isDark : false;
      currentTheme = initialIsDark ? 'dark' : 'light';
      var tileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';

      tileLayer = L.tileLayer(tileUrl, {
        maxZoom: 19,
        subdomains: 'abcd'
      }).addTo(map);

      if (pendingUpdate) {
        updateMap(
          pendingUpdate.lat, pendingUpdate.lng,
          pendingUpdate.pLat, pendingUpdate.pLng,
          pendingUpdate.dLat, pendingUpdate.dLng,
          pendingUpdate.vehicle, pendingUpdate.isDark
        );
        pendingUpdate = null;
      }
    }

    function getCurvedPoints(p1, p2, numPoints) {
      var points = [];
      var midLat = (p1[0] + p2[0]) / 2;
      var midLng = (p1[1] + p2[1]) / 2;
      var dx = p2[1] - p1[1];
      var dy = p2[0] - p1[0];
      var dist = Math.sqrt(dx*dx + dy*dy);
      var offset = dist * 0.15;
      var controlLat = midLat + (dx * offset / dist);
      var controlLng = midLng - (dy * offset / dist);

      for (var i = 0; i <= numPoints; i++) {
        var t = i / numPoints;
        var lat = (1-t)*(1-t)*p1[0] + 2*(1-t)*t*controlLat + t*t*p2[0];
        var lng = (1-t)*(1-t)*p1[1] + 2*(1-t)*t*controlLng + t*t*p2[1];
        points.push([lat, lng]);
      }
      return points;
    }

    function updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark) {
      if (typeof L === 'undefined' || !map) {
        pendingUpdate = { lat: lat, lng: lng, pLat: pLat, pLng: pLng, dLat: dLat, dLng: dLng, vehicle: vehicle, isDark: isDark };
        return;
      }

      var newTheme = isDark ? 'dark' : 'light';
      if (currentTheme !== newTheme && tileLayer) {
        currentTheme = newTheme;
        var newTileUrl = 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png';
        tileLayer.setUrl(newTileUrl);
      }

      if (isDark) {
        document.body.classList.add('dark-mode');
      } else {
        document.body.classList.remove('dark-mode');
      }

      var boundsPoints = [];

      // Captain location marker (Rapido-style solid black dot)
      if (lat && lng && lat !== 0 && lng !== 0) {
        var vehicleEmoji = '🏍️';
        if (vehicle === 'cab') vehicleEmoji = '🚗';
        else if (vehicle === 'truck') vehicleEmoji = '🚚';

        var capIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="captain-marker"><div class="captain-pulse"></div><div class="captain-dot"><span class="captain-dot-inner">' + vehicleEmoji + '</span></div></div>',
          iconSize: [48, 48],
          iconAnchor: [24, 24]
        });

        if (currentMarker) {
          currentMarker.setLatLng([lat, lng]);
          currentMarker.setIcon(capIcon);
        } else {
          currentMarker = L.marker([lat, lng], { icon: capIcon }).addTo(map);
        }
        boundsPoints.push([lat, lng]);
      } else {
        if (currentMarker) { map.removeLayer(currentMarker); currentMarker = null; }
      }

      // Pickup marker
      if (pLat && pLng && pLat !== 0 && pLng !== 0) {
        var pIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="pin-container"><div class="pickup-label">PICKUP</div><div class="pickup-pin"></div></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });
        if (pickupMarker) { pickupMarker.setLatLng([pLat, pLng]); }
        else { pickupMarker = L.marker([pLat, pLng], { icon: pIcon }).addTo(map); }
        boundsPoints.push([pLat, pLng]);
      } else {
        if (pickupMarker) { map.removeLayer(pickupMarker); pickupMarker = null; }
      }

      // Drop marker
      if (dLat && dLng && dLat !== 0 && dLng !== 0) {
        var dIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="pin-container"><div class="drop-label">DROP</div><div class="drop-pin"></div></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9]
        });
        if (dropMarker) { dropMarker.setLatLng([dLat, dLng]); }
        else { dropMarker = L.marker([dLat, dLng], { icon: dIcon }).addTo(map); }
        boundsPoints.push([dLat, dLng]);
      } else {
        if (dropMarker) { map.removeLayer(dropMarker); dropMarker = null; }
      }

      // Route line - use real route coordinates if available, else fallback to Bezier curve
      if (window._routeCoords && window._routeCoords.length > 1) {
        var routeColor = isDark ? '#60A5FA' : '#2563EB';
        if (routeLine) {
          routeLine.setLatLngs(window._routeCoords);
          routeLine.setStyle({ color: routeColor });
        } else {
          routeLine = L.polyline(window._routeCoords, {
            color: routeColor,
            weight: 4,
            opacity: 0.85,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(map);
        }
      } else if (pLat && pLng && dLat && dLng && pLat !== 0 && pLng !== 0 && dLat !== 0 && dLng !== 0 && (pLat !== dLat || pLng !== dLng)) {
        var curvedPoints = getCurvedPoints([pLat, pLng], [dLat, dLng], 30);
        var routeColor = isDark ? '#60A5FA' : '#000000';
        if (routeLine) {
          routeLine.setLatLngs(curvedPoints);
          routeLine.setStyle({ color: routeColor });
        } else {
          routeLine = L.polyline(curvedPoints, {
            color: routeColor,
            weight: 3,
            opacity: 0.8,
            lineCap: 'round',
            lineJoin: 'round'
          }).addTo(map);
        }
      } else {
        if (routeLine) { map.removeLayer(routeLine); routeLine = null; }
      }

      // Do not fit on every GPS marker update: it makes the map jump and
      // prevents a captain from inspecting the route. Reframe only initially
      // or when the route itself changes.
      if (!hasFramedRoute && boundsPoints.length > 1) {
        map.fitBounds(boundsPoints, { padding: [60, 60], maxZoom: 15 });
        hasFramedRoute = true;
      } else if (!hasFramedRoute && boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 15);
        hasFramedRoute = true;
      }
    }

    function updateRoute(coordsJson) {
      try {
        hasFramedRoute = false;
        var coords = typeof coordsJson === 'string' ? JSON.parse(coordsJson) : coordsJson;
        if (coords && coords.length > 1) {
          window._routeCoords = coords.map(function(c) { return [c.lat, c.lng]; });
        } else {
          window._routeCoords = null;
        }
        // Re-draw the route line if map is ready
        if (map && window._routeCoords) {
          var isDark = currentTheme === 'dark';
          var routeColor = isDark ? '#60A5FA' : '#2563EB';
          if (routeLine) {
            routeLine.setLatLngs(window._routeCoords);
            routeLine.setStyle({ color: routeColor });
          } else {
            routeLine = L.polyline(window._routeCoords, {
              color: routeColor,
              weight: 4,
              opacity: 0.85,
              lineCap: 'round',
              lineJoin: 'round'
            }).addTo(map);
          }
        }
      } catch(e) {
        window._routeCoords = null;
      }
    }

    initMap();
  </script>
</body>
</html>
`;

export default function Map({ pickup, drop, currentLocation, vehicleType = 'bike', theme = 'light', style, routeCoordinates }: MapProps) {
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
  }, [routeCoordinates, isLoaded]);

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
