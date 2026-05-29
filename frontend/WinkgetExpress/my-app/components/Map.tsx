import React from 'react';
import MapView, { Marker, Polyline } from 'react-native-maps';

interface MapProps {
  pickup: { lat: number; lng: number };
  drop: { lat: number; lng: number };
  currentLocation: { lat: number; lng: number } | null;
  style: any;
}

// Muted "Mono-Light" Luxury Map styling mapping Ivory Silk (#FDFDFB), Champagne Mist (#F7F5F0) and Taupe Gray (#8C8C8C)
const monoLightMapStyle = [
  {
    "elementType": "geometry",
    "stylers": [{ "color": "#FDFDFB" }]
  },
  {
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#8C8C8C" }]
  },
  {
    "elementType": "labels.text.stroke",
    "stylers": [{ "color": "#FDFDFB" }]
  },
  {
    "featureType": "administrative",
    "elementType": "geometry.stroke",
    "stylers": [{ "color": "#E3E1DC" }]
  },
  {
    "featureType": "landscape",
    "elementType": "geometry",
    "stylers": [{ "color": "#FDFDFB" }]
  },
  {
    "featureType": "poi",
    "elementType": "geometry",
    "stylers": [{ "color": "#F7F5F0" }]
  },
  {
    "featureType": "road",
    "elementType": "geometry",
    "stylers": [{ "color": "#FFFFFF" }]
  },
  {
    "featureType": "road.highway",
    "elementType": "geometry",
    "stylers": [{ "color": "#E8E6E0" }]
  },
  {
    "featureType": "water",
    "elementType": "geometry",
    "stylers": [{ "color": "#C4D4E4" }] // Muted soft slate-blue water
  }
];

export default function Map({ pickup, drop, currentLocation, style }: MapProps) {
  const showRoute = pickup && drop && (pickup.lat !== drop.lat || pickup.lng !== drop.lng);

  return (
    <MapView
      style={style}
      initialRegion={{
        latitude: pickup.lat,
        longitude: pickup.lng,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      }}
      customMapStyle={monoLightMapStyle}
      showsUserLocation
    >
      <Marker
        coordinate={{ latitude: pickup.lat, longitude: pickup.lng }}
        title="Pickup"
        pinColor="#2C3E50" // Slate Navy pin
      />
      <Marker
        coordinate={{ latitude: drop.lat, longitude: drop.lng }}
        title="Drop"
        pinColor="#B8860B" // Burnished Gold pin
      />
      {currentLocation && (
        <Marker
          coordinate={{ latitude: currentLocation.lat, longitude: currentLocation.lng }}
          title="Your Location"
          pinColor="#121212" // Deep Obsidian pin
        />
      )}
      {showRoute && (
        <Polyline
          coordinates={[
            { latitude: pickup.lat, longitude: pickup.lng },
            { latitude: drop.lat, longitude: drop.lng }
          ]}
          strokeColor="#2C3E50" // Slate Navy precise route path
          strokeWidth={3.5}
          lineDashPattern={[4, 4]} // Blueprint-like precise appearance
        />
      )}
    </MapView>
  );
}

