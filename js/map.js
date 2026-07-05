/**
 * Leaflet Interactive Map Module
 */

import { CONFIG } from './config.js';
import { showToast } from './notifications.js';

let leafletMap = null;
let currentMarker = null;
let activeWeatherOverlay = null;

let currentLat = 17.3850;
let currentLon = 78.4867;
let currentCityName = 'Hyderabad';

/**
 * Initialize Leaflet Map instance
 */
export function initMap(lat, lon, cityName) {
  if (typeof L === 'undefined') {
    console.error('Leaflet library is not loaded on the window.');
    return;
  }

  currentLat = lat;
  currentLon = lon;
  currentCityName = cityName;

  // Recycle previous instances
  if (leafletMap) {
    leafletMap.remove();
    leafletMap = null;
  }

  try {
    leafletMap = L.map('mapElement', {
      zoomControl: true,
      scrollWheelZoom: false // Prevent accidental scrolling
    }).setView([lat, lon], 10);

    // Standard OpenStreetMap Tile Layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(leafletMap);

    // Drop Animated Marker
    updateMarker(lat, lon, cityName);

    // Bind custom recenter hook
    const recenterBtn = document.getElementById('mapRecenterBtn');
    if (recenterBtn) {
      recenterBtn.addEventListener('click', () => {
        leafletMap.flyTo([currentLat, currentLon], 10, { animate: true });
        showToast('Map centered to active station', 'info');
      });
    }

    // Bind custom fullscreen hook
    const fullscreenBtn = document.getElementById('mapFullscreenBtn');
    const container = document.getElementById('mapContainer');
    if (fullscreenBtn && container) {
      fullscreenBtn.addEventListener('click', () => {
        container.classList.toggle('map-fullscreen');
        const icon = fullscreenBtn.querySelector('i');
        if (icon) {
          icon.className = container.classList.contains('map-fullscreen') 
            ? 'fa-solid fa-compress' 
            : 'fa-solid fa-expand';
        }
        
        // Force Leaflet recalculation bounds after transitions
        setTimeout(() => {
          leafletMap.invalidateSize();
        }, 300);
      });
    }

    // Initialize layer switcher triggers
    initLayerSwitcher();
  } catch (e) {
    console.error('Failed to initialize Leaflet Map:', e);
  }
}

/**
 * Update active location on map
 */
export function updateMapLocation(lat, lon, cityName) {
  currentLat = lat;
  currentLon = lon;
  currentCityName = cityName;

  if (!leafletMap) {
    initMap(lat, lon, cityName);
    return;
  }

  leafletMap.flyTo([lat, lon], 10, { animate: true });
  updateMarker(lat, lon, cityName);
}

/**
 * Handle Marker updates
 */
function updateMarker(lat, lon, cityName) {
  if (!leafletMap) return;

  if (currentMarker) {
    currentMarker.remove();
  }

  // Bind custom popup
  currentMarker = L.marker([lat, lon]).addTo(leafletMap);
  currentMarker.bindPopup(`
    <div style="font-family: 'Plus Jakarta Sans', sans-serif; font-size: 13px;">
      <strong style="color: var(--primary); font-size: 14px;">${cityName}</strong><br>
      Active coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}
    </div>
  `).openPopup();
}

/**
 * Switch overlay layer (temp, precipitation, wind, clouds, pressure)
 */
export function switchMapLayer(layerType) {
  if (!leafletMap) return;

  // Clear previous layer
  if (activeWeatherOverlay) {
    leafletMap.removeLayer(activeWeatherOverlay);
    activeWeatherOverlay = null;
  }

  if (layerType === 'none') {
    showToast('Weather layer cleared', 'info');
    return;
  }

  // OpenWeather Map Layers check
  if (CONFIG.API_KEY && CONFIG.API_KEY !== 'YOUR_OPENWEATHERMAP_API_KEY') {
    const layerNameMap = {
      temp: 'temp_new',
      rain: 'precipitation_new',
      wind: 'wind_new',
      clouds: 'clouds_new',
      pressure: 'pressure_new'
    };

    const targetLayer = layerNameMap[layerType] || 'precipitation_new';
    const overlayUrl = `https://tile.openweathermap.org/map/${targetLayer}/{z}/{x}/{y}.png?appid=${CONFIG.API_KEY}`;
    
    activeWeatherOverlay = L.tileLayer(overlayUrl, {
      maxZoom: 18,
      opacity: 0.65,
      attribution: 'Weather Overlays &copy; OpenWeatherMap'
    });

    activeWeatherOverlay.addTo(leafletMap);
    showToast(`Loaded live ${layerType} overlay!`, 'success');
  } else {
    // Simulated overlay layer indicators (if offline or key missing)
    showToast(`Simulating ${layerType} weather overlay details. (API key is not configured)`, 'warning');
    
    // Simulate overlay by adding a colored tint tile layer or styled indicator
    const mockTintMap = {
      temp: 'https://maps.wikimedia.org/osm-intl/{z}/{x}/{y}.png', // placeholder or tint
      rain: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager_only_labels/{z}/{x}/{y}.png'
    };
    
    if (mockTintMap[layerType]) {
      activeWeatherOverlay = L.tileLayer(mockTintMap[layerType], {
        opacity: 0.3
      });
      activeWeatherOverlay.addTo(leafletMap);
    }
  }
}

/**
 * Sync layer switch buttons on click
 */
function initLayerSwitcher() {
  const container = document.getElementById('mapLayerControls');
  if (!container) return;

  const buttons = container.querySelectorAll('.layer-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      // Toggle active states
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      const layer = btn.getAttribute('data-layer');
      switchMapLayer(layer);
    });
  });
}
