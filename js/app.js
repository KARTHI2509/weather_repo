/**
 * Weather Dashboard - app.js (Phase 8 Production Ready Orchestrator)
 */

import { CONFIG } from './config.js';
import { getWeather, getWeatherByCoords } from './api.js';
import {
  formatTemperature,
  formatWindSpeed,
  formatPressure,
  formatVisibility,
  formatLocalTime,
  formatProbability,
  formatVolume,
  getWeekdayName,
  degToCompass,
  getWeatherIconEmoji,
  getWeatherBackground
} from './utils.js';

import {
  loadLastCity,
  saveLastCity,
  loadUnit,
  loadInterval
} from './storage.js';

import {
  showToast,
  registerRetryHandler
} from './notifications.js';

import {
  initTheme,
  applyTheme,
  toggleTheme
} from './theme.js';

import {
  renderHistory,
  addSearchToHistory,
  registerHistorySelectHandler
} from './search.js';

import {
  renderFavorites,
  addFavorite,
  registerFavSelectHandler
} from './favorites.js';

import {
  initSettingsPanel,
  registerIntervalChangeHandler,
  registerUnitChangeHandler
} from './settings.js';

// Visual & Map Imports
import { initMap, updateMapLocation } from './map.js';
import { initWeatherChart, updateWeatherChart } from './charts.js';
import { renderWeatherTimeline, downloadWeatherReport } from './ui.js';
import { WeatherEffects } from './animation.js';
import { initAuth } from './auth.js';

let activeUnit = 'C';
let currentWeatherData = null;
let refreshTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  initializeApp();
});

function initializeApp() {
  // Initialize weather background particles canvas
  WeatherEffects.init('weatherEffectsCanvas');

  // 1. Register Cross-Module Event Hooks
  registerRetryHandler((query) => searchWeather(query));
  registerHistorySelectHandler((city) => searchWeather(city));
  registerFavSelectHandler((city) => searchWeather(city));
  
  registerUnitChangeHandler((unit) => {
    activeUnit = unit;
    updateUnitDisplay(unit);
    if (currentWeatherData) {
      updateWeatherChart(currentWeatherData.hourly, unit);
      renderWeatherTimeline(currentWeatherData, unit);
    }
  });
  
  registerIntervalChangeHandler((minutes) => {
    setupAutoRefresh(minutes);
  });

  // 2. Initialize UI Panels
  initSettingsPanel();
  
  // Set Active Temperature Unit
  activeUnit = loadUnit();
  const unitToggleBtn = document.getElementById('unitToggleBtn');
  if (unitToggleBtn) {
    unitToggleBtn.querySelector('span').textContent = `°${activeUnit}`;
  }

  // Load Saved Themes & Lists
  initTheme();
  renderHistory();
  renderFavorites();
  initAuth();
  
  bindEvents();
  
  // Update Header Greetings
  updateGreeting();
  setInterval(updateGreeting, 60000);
  
  // 3. Load Last Searched City (defaults to Geolocation prompt, fallback to Hyderabad)
  const lastCity = loadLastCity();
  if (lastCity) {
    searchWeather(lastCity);
  } else {
    if (navigator.geolocation) {
      showToast('Requesting location access to show local weather...', 'info');
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;
          try {
            const data = await getWeatherByCoords(lat, lon);
            currentWeatherData = data;
            saveLastCity(data.city);
            addSearchToHistory(data.city);
            showToast(`Loaded local weather for ${data.city}!`, 'success');
            updateUI(data);
          } catch (e) {
            searchWeather('Hyderabad');
          }
        },
        (err) => {
          console.warn('Geolocation access denied. Defaulting to Hyderabad.', err);
          searchWeather('Hyderabad');
        },
        { enableHighAccuracy: false, timeout: 15000 }
      );
    } else {
      searchWeather('Hyderabad');
    }
  }

  // 4. Start Auto-Refresh Schedule
  setupAutoRefresh(loadInterval());

  // 5. Setup Global Button Ripples
  setupGlobalButtonRipples();

  // 6. Register Service Worker for PWA compatibility
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js')
        .then(reg => console.log('Service Worker registered successfully!', reg.scope))
        .catch(err => console.error('Service Worker registration failed:', err));
    });
  }
}

/* ==========================================================================
   Event Listeners
   ========================================================================== */
function bindEvents() {
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const locateBtn = document.getElementById('locateBtn');
  const addFavoriteBtn = document.getElementById('addFavoriteBtn');
  const unitToggleBtn = document.getElementById('unitToggleBtn');
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  
  // Phase 6 Hooks
  const shareWeatherBtn = document.getElementById('shareWeatherBtn');
  const exportReportBtn = document.getElementById('exportReportBtn');

  // Submit Search form
  const suggestionsDropdown = document.getElementById('searchSuggestions');
  
  if (searchForm && searchInput && suggestionsDropdown) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const query = searchInput.value.trim();
      
      if (!query) {
        showToast('Please enter a location.', 'danger');
        return;
      }
      
      suggestionsDropdown.classList.add('hidden');
      searchWeather(query);
    });

    // Handle suggestion input autocomplete list (Debounced OSM Nominatim lookup)
    let suggestionDebounceTimer = null;

    searchInput.addEventListener('input', () => {
      const val = searchInput.value.trim();
      clearTimeout(suggestionDebounceTimer);

      if (val.length < 2) {
        suggestionsDropdown.classList.add('hidden');
        return;
      }

      suggestionDebounceTimer = setTimeout(async () => {
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(val)}&format=json&limit=5&featuretype=settlement`);
          if (!res.ok) return;

          const data = await res.json();
          if (!data || data.length === 0) {
            suggestionsDropdown.classList.add('hidden');
            return;
          }

          suggestionsDropdown.innerHTML = '';
          data.forEach(item => {
            const displayNameParts = item.display_name.split(',');
            const cityName = displayNameParts[0].trim();
            const countryName = displayNameParts[displayNameParts.length - 1].trim();

            const element = document.createElement('div');
            element.className = 'suggestion-item';
            element.innerHTML = `<i class="fa-solid fa-location-dot"></i> <span><strong>${cityName}</strong>, ${countryName}</span>`;
            
            element.addEventListener('click', () => {
              searchInput.value = cityName;
              suggestionsDropdown.classList.add('hidden');
              searchWeather(cityName);
            });
            suggestionsDropdown.appendChild(element);
          });

          suggestionsDropdown.classList.remove('hidden');
        } catch (e) {
          console.error('Failed to resolve search suggestions autocomplete:', e);
        }
      }, 300);
    });

    // Close on click outside
    document.addEventListener('click', (e) => {
      if (!searchForm.contains(e.target)) {
        suggestionsDropdown.classList.add('hidden');
      }
    });
  }

  // Locate current GPS coords
  if (locateBtn) {
    locateBtn.addEventListener('click', () => {
      detectUserLocation();
    });
  }

  // Add active city to favorites
  if (addFavoriteBtn) {
    addFavoriteBtn.addEventListener('click', () => {
      if (currentWeatherData) {
        addFavorite(currentWeatherData.city, currentWeatherData.temp, currentWeatherData.weatherMain);
      } else {
        showToast('No active weather data to save to favorites.', 'warning');
      }
    });
  }

  // Unit quick toggle
  if (unitToggleBtn) {
    unitToggleBtn.addEventListener('click', () => {
      const newUnit = activeUnit === 'C' ? 'F' : 'C';
      activeUnit = newUnit;
      
      // Sync settings unit selector dropdown
      const selectUnit = document.getElementById('settingUnit');
      if (selectUnit) selectUnit.value = newUnit;
      
      import('./storage.js').then(module => {
        module.saveUnit(newUnit);
        updateUnitDisplay(newUnit);
        if (currentWeatherData) {
          updateWeatherChart(currentWeatherData.hourly, newUnit);
          renderWeatherTimeline(currentWeatherData, newUnit);
        }
        showToast(`Temperature unit updated to °${newUnit}`, 'success');
      });
    });
  }

  // Theme quick toggle
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const cond = currentWeatherData ? currentWeatherData.weatherMain : null;
      toggleTheme(cond);
      showToast('Theme updated successfully', 'success');
      
      if (currentWeatherData) {
        updateWeatherChart(currentWeatherData.hourly, activeUnit);
      }
    });
  }

  // Share summary click
  if (shareWeatherBtn) {
    shareWeatherBtn.addEventListener('click', () => {
      shareWeather();
    });
  }

  // Export reports click
  if (exportReportBtn) {
    exportReportBtn.addEventListener('click', () => {
      if (currentWeatherData) {
        downloadWeatherReport(currentWeatherData, activeUnit);
      } else {
        showToast('No active weather report to export.', 'danger');
      }
    });
  }
}

/* ==========================================================================
   Weather Retrievers
   ========================================================================== */
async function searchWeather(query) {
  const searchForm = document.getElementById('searchForm');
  const searchInput = document.getElementById('searchInput');
  const searchBtn = document.getElementById('searchBtn');
  const dashboardContainer = document.getElementById('dashboardContainer');

  if (searchForm) searchForm.classList.add('search-loading');
  if (searchInput) searchInput.disabled = true;
  if (searchBtn) searchBtn.disabled = true;
  if (dashboardContainer) dashboardContainer.classList.add('loading-state');

  try {
    const data = await getWeather(query);
    currentWeatherData = data;
    
    // Save search context preferences
    saveLastCity(data.city);
    addSearchToHistory(data.city);

    if (CONFIG.USE_MOCK_FALLBACK) {
      showToast('Loaded local fallback weather data.', 'success');
    } else {
      showToast(`Weather for ${data.city} updated successfully!`, 'success');
    }

    updateUI(data);
  } catch (error) {
    handleErrors(error, query);
  } finally {
    if (searchForm) searchForm.classList.remove('search-loading');
    if (searchInput) searchInput.disabled = false;
    if (searchBtn) searchBtn.disabled = false;
    if (dashboardContainer) dashboardContainer.classList.remove('loading-state');
  }
}



function detectUserLocation() {
  const dashboardContainer = document.getElementById('dashboardContainer');
  
  if (!navigator.geolocation) {
    showToast('Geolocation is not supported by your browser.', 'danger');
    return;
  }

  showToast('Detecting current location...', 'info');
  if (dashboardContainer) dashboardContainer.classList.add('loading-state');

  const options = {
    enableHighAccuracy: false,
    timeout: 15000,
    maximumAge: 0
  };

  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;
      
      try {
        const data = await getWeatherByCoords(lat, lon);
        currentWeatherData = data;
        
        saveLastCity(data.city);
        addSearchToHistory(data.city);
        
        if (CONFIG.USE_MOCK_FALLBACK) {
          showToast('Location coordinates detected. Running local fallback details.', 'success');
        } else {
          showToast(`Weather for ${data.city} updated successfully!`, 'success');
        }
        
        updateUI(data);
      } catch (error) {
        handleErrors(error);
      } finally {
        if (dashboardContainer) dashboardContainer.classList.remove('loading-state');
      }
    },
    (error) => {
      if (dashboardContainer) dashboardContainer.classList.remove('loading-state');
      
      switch (error.code) {
        case error.PERMISSION_DENIED:
          showToast('Location access denied. Please search manually.', 'danger');
          break;
        case error.POSITION_UNAVAILABLE:
          showToast('Location details unavailable. Please search manually.', 'danger');
          break;
        case error.TIMEOUT:
          showToast('Location request timed out. Please try again.', 'danger');
          break;
        default:
          showToast('An error occurred during location detection.', 'danger');
          break;
      }
    },
    options
  );
}

/* ==========================================================================
   UI Updates
   ========================================================================== */
function updateUI(data) {
  const currentWeatherCard = document.getElementById('currentWeatherCard');
  if (currentWeatherCard) {
    currentWeatherCard.classList.remove('weather-changed');
    void currentWeatherCard.offsetWidth;
    currentWeatherCard.classList.add('weather-changed');
  }

  document.getElementById('currentCity').textContent = data.city;
  document.getElementById('currentCountry').textContent = data.country;
  
  document.getElementById('currentDate').textContent = getWeekdayName(data.dt, data.timezone);
  document.getElementById('currentTime').textContent = formatLocalTime(data.dt, data.timezone);
  
  document.getElementById('currentDescription').textContent = data.weatherDesc;
  document.getElementById('currentWeatherIcon').textContent = getWeatherIconEmoji(data.weatherMain);
  
  // Theme gradients check
  if (document.body.classList.contains('dark')) {
    document.body.style.background = getWeatherBackground(data.weatherMain);
  } else {
    document.body.style.background = '';
  }

  animateTemperature(data.temp, data.feelsLike, data.dewPoint);

  document.getElementById('highlightHumidity').textContent = `${data.humidity}%`;
  document.getElementById('highlightWindSpeed').textContent = formatWindSpeed(data.windSpeed);
  document.getElementById('highlightPressure').textContent = formatPressure(data.pressure);
  document.getElementById('highlightVisibility').textContent = formatVisibility(data.visibility);
  document.getElementById('highlightClouds').textContent = `${data.clouds}%`;
  
  document.getElementById('highlightDewPoint').textContent = formatTemperature(data.dewPoint, activeUnit);

  // Dynamic lists generators
  renderHourlyForecast(data.hourly, data.timezone);
  renderDailyForecast(data.daily);
  updateSunriseSolarProgress(data);

  // Rotate compass direction indicators
  const needle = document.getElementById('compassNeedle');
  if (needle) {
    needle.style.transform = `rotate(${data.windDeg}deg)`;
  }
  
  document.getElementById('windDirectionText').textContent = `${degToCompass(data.windDeg)} (${data.windDeg}°)`;
  document.getElementById('windSpeedText').textContent = formatWindSpeed(data.windSpeed);
  document.getElementById('windGustText').textContent = formatWindSpeed(data.windGust);

  updatePrecipitationCard(data);

  // Trigger cinematic weather background animation shifts
  const isNight = data.dt < data.sunrise || data.dt > data.sunset;
  WeatherEffects.setCondition(data.weatherMain, isNight);

  // Phase 6 Renderers
  updateEnvironmentalDials(data);
  updateSevereAlertsBanner(data);
  updateMapLocation(data.lat, data.lon, data.city);
  initWeatherChart(data.hourly, activeUnit);
  renderWeatherTimeline(data, activeUnit);
}

function animateTemperature(tempC, feelsC, dewC) {
  const tempEl = document.getElementById('currentTemp');
  const feelsEl = document.getElementById('currentFeelsLike');
  const dewEl = document.getElementById('highlightDewPoint');
  
  if (!tempEl) return;

  const duration = 800;
  const startTime = performance.now();

  function step(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    
    const currentTemp = Math.round(tempC * ease);
    const currentFeels = Math.round(feelsC * ease);
    const currentDew = Math.round(dewC * ease);

    if (activeUnit === 'C') {
      tempEl.textContent = `${currentTemp}°C`;
      if (feelsEl) feelsEl.textContent = `${currentFeels}°C`;
      if (dewEl) dewEl.textContent = `${currentDew}°C`;
    } else {
      const tempF = Math.round((currentTemp * 9/5) + 32);
      const feelsF = Math.round((currentFeels * 9/5) + 32);
      const dewF = Math.round((currentDew * 9/5) + 32);
      
      tempEl.textContent = `${tempF}°F`;
      if (feelsEl) feelsEl.textContent = `${feelsF}°F`;
      if (dewEl) dewEl.textContent = `${dewF}°F`;
    }

    tempEl.setAttribute('data-temp', tempC);
    if (feelsEl) feelsEl.setAttribute('data-temp', feelsC);
    if (dewEl) dewEl.setAttribute('data-temp', dewC);

    if (progress < 1) {
      requestAnimationFrame(step);
    }
  }

  requestAnimationFrame(step);
}

function renderHourlyForecast(hourlyData, timezoneOffset) {
  const container = document.getElementById('hourlyForecastContainer');
  if (!container || !hourlyData) return;

  container.innerHTML = '';
  hourlyData.forEach((hour, index) => {
    const card = document.createElement('div');
    card.className = 'hourly-card forecast-card-entry';
    card.style.animationDelay = `${index * 0.02}s`;

    const timeStr = formatLocalTime(hour.dt, timezoneOffset);
    const emoji = getWeatherIconEmoji(hour.weatherMain);
    const windSpeedStr = formatWindSpeed(hour.windSpeed);

    card.innerHTML = `
      <span style="font-size: 13px; font-weight: 600; color: var(--subtext); white-space: nowrap;">${timeStr}</span>
      <span style="font-size: 24px; display: inline-block;">${emoji}</span>
      <span style="font-weight: 700;" class="temp-val" data-temp="${hour.temp}">${formatTemperature(hour.temp, activeUnit)}</span>
      <span style="font-size: 11px; color: var(--secondary); white-space: nowrap;"><i class="fa-solid fa-droplet"></i> ${hour.rainChance}%</span>
      <span style="font-size: 11px; color: var(--subtext); white-space: nowrap;"><i class="fa-solid fa-wind"></i> ${windSpeedStr}</span>
    `;

    container.appendChild(card);
  });
}

function renderDailyForecast(dailyData) {
  const container = document.getElementById('dailyForecastContainer');
  if (!container || !dailyData) return;

  container.innerHTML = '';
  dailyData.forEach((day, index) => {
    const row = document.createElement('div');
    row.className = 'forecast-row forecast-card-entry';
    row.style.animationDelay = `${index * 0.04}s`;

    const emoji = getWeatherIconEmoji(day.weatherMain);

    row.innerHTML = `
      <span style="font-weight: 600;">${day.dayName}</span>
      <span style="font-size: 20px; display: inline-block;">${emoji}</span>
      <span style="color: var(--subtext); font-size: 13px; text-transform: capitalize;">${day.weatherDesc}</span>
      <div class="forecast-temp-range">
        <span class="forecast-temp-max temp-val" data-temp="${day.maxTemp}">${formatTemperature(day.maxTemp, activeUnit)}</span>
        <span class="forecast-temp-min temp-val" data-temp="${day.minTemp}">${formatTemperature(day.minTemp, activeUnit)}</span>
      </div>
    `;

    container.appendChild(row);
  });
}

function updateSunriseSolarProgress(data) {
  document.getElementById('sunriseTime').textContent = formatLocalTime(data.sunrise, data.timezone);
  document.getElementById('sunsetTime').textContent = formatLocalTime(data.sunset, data.timezone);

  const diffSeconds = data.sunset - data.sunrise;
  const hours = Math.floor(diffSeconds / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  document.getElementById('dayLength').textContent = `${hours}h ${minutes}m`;

  const solarSun = document.getElementById('solarSun');
  if (solarSun) {
    const currentUnix = data.dt;
    const sunrise = data.sunrise;
    const sunset = data.sunset;

    if (currentUnix >= sunrise && currentUnix <= sunset) {
      const progress = ((currentUnix - sunrise) / (sunset - sunrise)) * 100;
      const coords = calculateSolarArcPosition(progress);
      
      solarSun.style.left = coords.left;
      solarSun.style.bottom = coords.bottom;
      solarSun.style.display = 'block';
      solarSun.style.opacity = '1';
    } else {
      solarSun.style.display = 'none';
      solarSun.style.opacity = '0';
    }
  }
}

// Fixed solar arc positions calculation
function calculateSolarArcPosition(progressPercentage) {
  const angleRad = (progressPercentage / 100) * Math.PI;
  
  const r = 40; // Arc radius in percentage
  const x = 50 - r * Math.cos(angleRad); // Horizontal offset from left center (50%)
  const y = r * Math.sin(angleRad); // Vertical offset from horizon (bottom)

  return {
    left: `${x}%`,
    bottom: `${y}px`
  };
}

function updatePrecipitationCard(data) {
  const rainChance = data.rainChance || 0;
  const rainVol = data.rainVolume || 0;
  const snowVol = data.snowVolume || 0;

  document.getElementById('rainChanceValue').textContent = formatProbability(rainChance);
  document.getElementById('rainVolumeValue').textContent = formatVolume(rainVol);
  document.getElementById('snowVolumeValue').textContent = formatVolume(snowVol);

  const bar = document.getElementById('precipitationProgressBar');
  if (bar) {
    bar.style.width = `${rainChance}%`;
  }
}

function updateGreeting() {
  const greetingEl = document.getElementById('greetingText');
  if (!greetingEl) return;

  const hour = new Date().getHours();
  let text = 'Good Morning ☀️';

  if (hour >= 12 && hour < 17) {
    text = 'Good Afternoon 🌤';
  } else if (hour >= 17 && hour < 21) {
    text = 'Good Evening 🌇';
  } else if (hour >= 21 || hour < 5) {
    text = 'Good Night 🌙';
  }

  if (greetingEl.textContent !== text) {
    greetingEl.style.opacity = '0';
    setTimeout(() => {
      greetingEl.textContent = text;
      greetingEl.style.opacity = '1';
    }, 300);
  }
}

function handleErrors(error, query = 'Hyderabad') {
  console.error('Weather dashboard error:', error);
  const msg = error ? error.message : '';

  if (msg === 'OFFLINE') {
    showToast('No internet connection. Please verify your connection.', 'danger');
  } else if (msg === 'NOT_FOUND') {
    showToast(query ? `Location "${query}" not found. Verify spelling.` : 'Location coordinates not resolved.', 'danger');
  } else if (msg === 'API_KEY_INVALID') {
    // Graceful self-healing fallback to simulation mode
    CONFIG.USE_MOCK_FALLBACK = true;
    showToast('API Key is inactive/unauthorized. Falling back to offline Simulation Mode.', 'warning');
    setTimeout(() => {
      searchWeather(query);
    }, 800);
  } else {
    showToast('Failed to fetch live weather. Running local simulation details.', 'warning');
    CONFIG.USE_MOCK_FALLBACK = true;
    setTimeout(() => {
      searchWeather(query);
    }, 800);
  }
}

function updateUnitDisplay(unit) {
  const unitToggleBtn = document.getElementById('unitToggleBtn');
  if (unitToggleBtn) {
    unitToggleBtn.querySelector('span').textContent = `°${unit}`;
  }

  const tempElements = document.querySelectorAll('[data-temp]');
  tempElements.forEach(el => {
    const celsius = parseFloat(el.getAttribute('data-temp'));
    const fahrenheit = Math.round((celsius * 9 / 5) + 32);
    
    const isLarge = el.classList.contains('current-temp-large');
    const isSuffix = el.textContent.includes('C') || el.textContent.includes('F') || el.id === 'highlightDewPoint' || el.id === 'currentFeelsLike';
    
    if (unit === 'C') {
      el.textContent = (isLarge || isSuffix) ? `${celsius}°C` : `${celsius}°`;
    } else {
      el.textContent = (isLarge || isSuffix) ? `${fahrenheit}°F` : `${fahrenheit}°`;
    }
  });
}

function setupAutoRefresh(minutes) {
  if (refreshTimer) {
    clearInterval(refreshTimer);
    refreshTimer = null;
  }

  const ms = minutes * 60 * 1000;
  refreshTimer = setInterval(() => {
    if (currentWeatherData) {
      console.log(`Auto-refreshing: ${currentWeatherData.city}`);
      
      const themeBtn = document.getElementById('themeToggleBtn');
      if (themeBtn) {
        const icon = themeBtn.querySelector('i');
        if (icon) {
          icon.style.transform = 'rotate(360deg)';
          icon.style.transition = 'transform 1.2s ease-in-out';
          setTimeout(() => {
            icon.style.transform = '';
            icon.style.transition = '';
          }, 1200);
        }
      }
      
      searchWeather(currentWeatherData.city);
      showToast('Weather refreshed successfully', 'success');
    }
  }, ms);
}

/* ==========================================================================
   Phase 6 Advanced Feature Operations
   ========================================================================== */

function updateEnvironmentalDials(data) {
  // 1. AQI Radial Gauge Update
  const aqiVal = data.aqi || 42;
  const aqiGauge = document.getElementById('aqiGaugeFill');
  const aqiText = document.getElementById('highlightAQI');
  const aqiDesc = document.getElementById('aqiCategoryDesc');

  if (aqiText) aqiText.textContent = aqiVal;

  if (aqiGauge && aqiDesc) {
    const progress = Math.min(100, (aqiVal / 300) * 100);
    aqiGauge.setAttribute('stroke-dasharray', `${progress}, 100`);

    let category = 'Good';
    let color = '#10B981'; // Green
    
    if (aqiVal > 200) {
      category = 'Very Unhealthy';
      color = '#8B5CF6'; // Purple
    } else if (aqiVal > 150) {
      category = 'Unhealthy';
      color = '#EF4444'; // Red
    } else if (aqiVal > 100) {
      category = 'Unhealthy for Sensitive Groups';
      color = '#F97316'; // Orange
    } else if (aqiVal > 50) {
      category = 'Moderate';
      color = '#F59E0B'; // Yellow
    }

    aqiGauge.style.stroke = color;
    aqiDesc.textContent = category;
    aqiDesc.style.color = color;
  }

  // 2. UV Radial Gauge Update
  const uvVal = data.uvIndex || 2;
  const uvGauge = document.getElementById('uvGaugeFill');
  const uvText = document.getElementById('highlightUV');
  const uvDesc = document.getElementById('uvCategoryDesc');

  if (uvText) uvText.textContent = uvVal;

  if (uvGauge && uvDesc) {
    const progress = Math.min(100, (uvVal / 12) * 100);
    uvGauge.setAttribute('stroke-dasharray', `${progress}, 100`);

    let category = 'Low Risk';
    let color = '#10B981';

    if (uvVal > 10) {
      category = 'Extreme Risk';
      color = '#8B5CF6';
    } else if (uvVal > 7) {
      category = 'Very High Risk';
      color = '#EF4444';
    } else if (uvVal > 5) {
      category = 'High Risk';
      color = '#F97316';
    } else if (uvVal > 2) {
      category = 'Moderate Risk';
      color = '#F59E0B';
    }

    uvGauge.style.stroke = color;
    uvDesc.textContent = category;
    uvDesc.style.color = color;
  }
}

function updateSevereAlertsBanner(data) {
  const container = document.getElementById('alertsContainer');
  if (!container) return;

  container.innerHTML = '';

  let alertText = '';
  
  if (data.weatherMain === 'Thunderstorm') {
    alertText = '⚡ Severe Thunderstorm Warning in your area. Secure loose objects and stay indoors.';
  } else if (data.weatherMain === 'Rain' && data.rainVolume > 3.0) {
    alertText = '🌧️ Heavy Rainfall Advisory. Be cautious of localized street flooding and reduced visibility.';
  } else if (data.temp > 35) {
    alertText = '🥵 Extreme Heat Warning. Avoid direct sunlight between 11 AM - 3 PM and drink plenty of fluids.';
  } else if (data.windSpeed > 8.0) {
    alertText = '💨 High Wind Advisory. Gusts exceed normal levels. Exercise caution during outdoor activities.';
  }

  if (alertText) {
    const banner = document.createElement('div');
    banner.className = 'severe-alert-banner';

    banner.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <i class="fa-solid fa-triangle-exclamation" style="font-size: 16px; color: #EF4444;"></i>
        <strong>${alertText}</strong>
      </div>
      <button class="icon-btn close-alert-btn" style="color: var(--text); padding: 4px; font-size: 11px;">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;

    banner.querySelector('.close-alert-btn').addEventListener('click', () => {
      banner.remove();
    });

    container.appendChild(banner);
  }
}

function shareWeather() {
  if (!currentWeatherData) {
    showToast('No weather data loaded to share.', 'danger');
    return;
  }

  const unit = activeUnit;
  const tempVal = Math.round(activeUnit === 'C' ? currentWeatherData.temp : (currentWeatherData.temp * 9 / 5) + 32);
  const summary = `📍 ${currentWeatherData.city}, ${currentWeatherData.country}\n🌤 Condition: ${currentWeatherData.weatherDesc}\n🌡 Temperature: ${tempVal}°${unit}\n💧 Humidity: ${currentWeatherData.humidity}%\n💨 Wind: ${Math.round(currentWeatherData.windSpeed * 3.6)} km/h\nAQI Index: ${currentWeatherData.aqi}\nGenerated via Weatheria.`;

  if (navigator.share) {
    navigator.share({
      title: `Weather in ${currentWeatherData.city}`,
      text: summary
    }).then(() => {
      showToast('Weather shared successfully!', 'success');
    }).catch(() => {
      copyToClipboard(summary);
    });
  } else {
    copyToClipboard(summary);
  }
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('Weather summary copied to clipboard!', 'success');
  }).catch(() => {
    showToast('Failed to copy summary to clipboard.', 'danger');
  });
}

function setupGlobalButtonRipples() {
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.icon-btn, .glass, button, .recent-chip, .favorite-city-card, .chart-tab-btn, .layer-btn');
    if (!btn) return;

    if (getComputedStyle(btn).position === 'static') {
      btn.style.position = 'relative';
    }
    btn.style.overflow = 'hidden';

    const circle = document.createElement('span');
    circle.classList.add('ripple-effect');

    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    circle.style.width = circle.style.height = `${size}px`;

    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    circle.style.left = `${x}px`;
    circle.style.top = `${y}px`;

    btn.appendChild(circle);

    circle.addEventListener('animationend', () => {
      circle.remove();
    });
  });
}
