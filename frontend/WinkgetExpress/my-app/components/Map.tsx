import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, ActivityIndicator, Platform } from 'react-native';
import { WebView } from 'react-native-webview';

interface MapProps {
  pickup?: { lat: number; lng: number } | null;
  drop?: { lat: number; lng: number } | null;
  currentLocation?: { lat: number; lng: number } | null;
  vehicleType?: string;
  theme?: 'light' | 'dark';
  style?: any;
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
      background-color: #ffffff;
    }
    /* premium dark mode theme filter */
    .dark-mode {
      filter: invert(1) hue-rotate(180deg) brightness(0.6) contrast(1.2);
    }
    .pulse-container {
      position: relative;
      display: flex;
      justify-content: center;
      align-items: center;
      width: 40px;
      height: 40px;
    }
    .pulse-ring {
      position: absolute;
      width: 32px;
      height: 32px;
      border: 3px solid #0F62FE;
      border-radius: 50%;
      animation: pulse 2.0s infinite ease-out;
      opacity: 0;
      box-sizing: border-box;
    }
    .vehicle-icon {
      font-size: 24px;
      z-index: 10;
      filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
    }
    @keyframes pulse {
      0% {
        transform: scale(0.5);
        opacity: 0.8;
      }
      70% {
        transform: scale(1.4);
        opacity: 0;
      }
      100% {
        opacity: 0;
      }
    }
    .pin-marker {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 30px;
      height: 30px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      box-shadow: 0 4px 8px rgba(0,0,0,0.35);
      border: 2px solid white;
    }
    .pin-marker-inner {
      transform: rotate(45deg);
      font-weight: 800;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      color: white;
    }
    .pin-pickup {
      background-color: #27AE60;
    }
    .pin-drop {
      background-color: #EB5757;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js"></script>
  <script>
    // Fallback script if cdnjs fails
    setTimeout(function() {
      if (typeof L === 'undefined') {
        // console.warn("Leaflet failed to load from cdnjs. Falling back to unpkg...");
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
    var currentMarker = null;
    var pickupMarker = null;
    var dropMarker = null;
    var routeLine = null;
    var pendingUpdate = null;

    function initMap() {
      if (typeof L === 'undefined') {
        setTimeout(initMap, 100);
        return;
      }

      map = L.map('map', {
        zoomControl: false,
        attributionControl: false
      }).setView([19.0760, 72.8777], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19
      }).addTo(map);

      // Trigger queued updates if any
      if (pendingUpdate) {
        updateMap(
          pendingUpdate.lat,
          pendingUpdate.lng,
          pendingUpdate.pLat,
          pendingUpdate.pLng,
          pendingUpdate.dLat,
          pendingUpdate.dLng,
          pendingUpdate.vehicle,
          pendingUpdate.isDark
        );
        pendingUpdate = null;
      }
    }

    function updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicle, isDark) {
      if (typeof L === 'undefined' || !map) {
        pendingUpdate = { lat: lat, lng: lng, pLat: pLat, pLng: pLng, dLat: dLat, dLng: dLng, vehicle: vehicle, isDark: isDark };
        return;
      }

      var mapContainer = document.getElementById('map');
      if (isDark) {
        mapContainer.classList.add('dark-mode');
      } else {
        mapContainer.classList.remove('dark-mode');
      }

      var boundsPoints = [];

      // Current Location
      if (lat && lng && lat !== 0 && lng !== 0) {
        var emoji = '🏍️';
        if (vehicle === 'cab') emoji = '🚗';
        else if (vehicle === 'truck') emoji = '🚚';

        var capIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="pulse-container"><div class="pulse-ring"></div><div class="vehicle-icon">' + emoji + '</div></div>',
          iconSize: [40, 40],
          iconAnchor: [20, 20]
        });

        if (currentMarker) {
          currentMarker.setLatLng([lat, lng]);
          currentMarker.setIcon(capIcon);
        } else {
          currentMarker = L.marker([lat, lng], { icon: capIcon }).addTo(map);
        }
        boundsPoints.push([lat, lng]);
      } else {
        if (currentMarker) {
          map.removeLayer(currentMarker);
          currentMarker = null;
        }
      }

      // Pickup
      if (pLat && pLng && pLat !== 0 && pLng !== 0) {
        var pIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="pin-marker pin-pickup"><div class="pin-marker-inner">P</div></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 30]
        });

        if (pickupMarker) {
          pickupMarker.setLatLng([pLat, pLng]);
        } else {
          pickupMarker = L.marker([pLat, pLng], { icon: pIcon }).addTo(map);
        }
        boundsPoints.push([pLat, pLng]);
      } else {
        if (pickupMarker) {
          map.removeLayer(pickupMarker);
          pickupMarker = null;
        }
      }

      // Drop
      if (dLat && dLng && dLat !== 0 && dLng !== 0) {
        var dIcon = L.divIcon({
          className: 'custom-div-icon',
          html: '<div class="pin-marker pin-drop"><div class="pin-marker-inner">D</div></div>',
          iconSize: [30, 30],
          iconAnchor: [15, 30]
        });

        if (dropMarker) {
          dropMarker.setLatLng([dLat, dLng]);
        } else {
          dropMarker = L.marker([dLat, dLng], { icon: dIcon }).addTo(map);
        }
        boundsPoints.push([dLat, dLng]);
      } else {
        if (dropMarker) {
          map.removeLayer(dropMarker);
          dropMarker = null;
        }
      }

      // Polyline route
      if (pLat && pLng && dLat && dLng && pLat !== 0 && pLng !== 0 && dLat !== 0 && dLng !== 0 && (pLat !== dLat || pLng !== dLng)) {
        var polylinePoints = [[pLat, pLng], [dLat, dLng]];
        if (routeLine) {
          routeLine.setLatLngs(polylinePoints);
        } else {
          routeLine = L.polyline(polylinePoints, {
            color: '#0F62FE',
            weight: 4,
            dashArray: '8, 8',
            opacity: 0.8
          }).addTo(map);
        }
      } else {
        if (routeLine) {
          map.removeLayer(routeLine);
          routeLine = null;
        }
      }

      // Center / Fit Bounds
      if (boundsPoints.length > 0) {
        map.fitBounds(boundsPoints, {
          padding: [50, 50],
          maxZoom: 16
        });
      }
    }

    // Run loader
    initMap();
  </script>
</body>
</html>
`;

export default function Map({ pickup, drop, currentLocation, vehicleType = 'bike', theme = 'light', style }: MapProps) {
  const webViewRef = useRef<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  const triggerUpdate = () => {
    const lat = currentLocation?.lat || 0;
    const lng = currentLocation?.lng || 0;
    const pLat = pickup?.lat || 0;
    const pLng = pickup?.lng || 0;
    const dLat = drop?.lat || 0;
    const dLng = drop?.lng || 0;
    const isDark = theme === 'dark';

    if (Platform.OS === 'web') {
      if (webViewRef.current && webViewRef.current.contentWindow) {
        try {
          if (webViewRef.current.contentWindow.updateMap) {
            webViewRef.current.contentWindow.updateMap(lat, lng, pLat, pLng, dLat, dLng, vehicleType, isDark);
          } else {
            // Queue update if not fully initialized yet
            setTimeout(triggerUpdate, 200);
          }
        } catch (e) {
          // console.warn("Failed to update web map directly:", e);
        }
      }
    } else {
      if (webViewRef.current) {
        const js = `if (window.updateMap) { window.updateMap(${lat}, ${lng}, ${pLat}, ${pLng}, ${dLat}, ${dLng}, "${vehicleType}", ${isDark}); } true;`;
        webViewRef.current.injectJavaScript(js);
      }
    }
  };

  useEffect(() => {
    if (isLoaded) {
      triggerUpdate();
    }
  }, [currentLocation?.lat, currentLocation?.lng, pickup?.lat, pickup?.lng, drop?.lat, drop?.lng, vehicleType, theme, isLoaded]);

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
});
