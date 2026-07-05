/**
 * Weather Dashboard API Client Layer
 */

import { CONFIG } from './config.js';

/**
 * Fetch Current Weather, Forecast & AQI Data by Location Query
 */
/**
 * Map WMO codes to OpenWeather-style conditions and descriptions
 */
function mapWMOCode(code) {
  switch (code) {
    case 0:
      return ['Clear', 'clear sky'];
    case 1:
      return ['Clear', 'mainly clear'];
    case 2:
      return ['Clouds', 'partly cloudy'];
    case 3:
      return ['Clouds', 'overcast'];
    case 45:
    case 48:
      return ['Mist', 'foggy'];
    case 51:
    case 53:
    case 55:
      return ['Rain', 'drizzle'];
    case 56:
    case 57:
      return ['Snow', 'freezing drizzle'];
    case 61:
    case 63:
    case 65:
      return ['Rain', 'rain showers'];
    case 66:
    case 67:
      return ['Snow', 'freezing rain'];
    case 71:
    case 73:
    case 75:
      return ['Snow', 'snowfall'];
    case 77:
      return ['Snow', 'snow grains'];
    case 80:
    case 81:
    case 82:
      return ['Rain', 'rain showers'];
    case 85:
    case 86:
      return ['Snow', 'snow showers'];
    case 95:
    case 96:
    case 99:
      return ['Thunderstorm', 'thunderstorm'];
    default:
      return ['Clear', 'clear sky'];
  }
}

/**
 * Fetch Current Weather, Forecast & AQI Data by Location Query (Nominatim Geocoder)
 */
export async function getWeather(query) {
  if (CONFIG.USE_MOCK_FALLBACK) {
    return fetchMockWeather(query);
  }

  try {
    const geoUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`;
    const geoRes = await fetch(geoUrl, {
      headers: { 'Accept': 'application/json' }
    });
    if (!geoRes.ok) {
      throw new Error('API_ERROR');
    }
    const geoData = await geoRes.json();
    if (!geoData || geoData.length === 0) {
      throw new Error('NOT_FOUND');
    }

    const lat = parseFloat(geoData[0].lat);
    const lon = parseFloat(geoData[0].lon);
    
    const displayNameParts = geoData[0].display_name.split(',');
    const cityName = displayNameParts[0].trim();
    const countryCode = displayNameParts.length > 1 ? displayNameParts[displayNameParts.length - 1].trim().substring(0, 3).toUpperCase() : 'WLD';

    return await getWeatherByCoords(lat, lon, cityName, countryCode);
  } catch (error) {
    if (!navigator.onLine) {
      throw new Error('OFFLINE');
    }
    throw error;
  }
}

/**
 * Fetch Current Weather, Forecast & AQI Data by Coordinates (Open-Meteo API)
 */
export async function getWeatherByCoords(lat, lon, cityName = null, countryCode = null) {
  if (CONFIG.USE_MOCK_FALLBACK) {
    return fetchMockWeather(`${lat},${lon}`);
  }

  try {
    let resolvedCity = cityName;
    let resolvedCountry = countryCode;

    // Resolve coordinates display name if missing
    if (!resolvedCity || !resolvedCountry) {
      try {
        const revRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`, {
          headers: { 'Accept': 'application/json' }
        });
        if (revRes.ok) {
          const revData = await revRes.json();
          if (revData && revData.address) {
            resolvedCity = revData.address.city || revData.address.town || revData.address.village || revData.address.suburb || 'GPS Location';
            resolvedCountry = (revData.address.country_code || 'GPS').toUpperCase();
          }
        }
      } catch (e) {
        console.warn('Reverse geocoding lookup failed:', e);
      }
    }

    if (!resolvedCity) resolvedCity = 'GPS Location';
    if (!resolvedCountry) resolvedCountry = 'GPS';

    const weatherUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility&hourly=temperature_2m,relative_humidity_2m,pressure_msl,wind_speed_10m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max&timezone=auto`;
    const airQualityUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone`;

    const [weatherRes, airRes] = await Promise.all([
      fetch(weatherUrl),
      fetch(airQualityUrl).catch(() => null)
    ]);

    if (!weatherRes.ok) {
      throw new Error('API_ERROR');
    }

    const weatherData = await weatherRes.json();
    const current = weatherData.current;
    const [wMain, wDesc] = mapWMOCode(current.weather_code);

    // Parse Sunrise & Sunset Epoch values
    const sunriseStr = weatherData.daily.sunrise[0];
    const sunsetStr = weatherData.daily.sunset[0];
    const sunriseEpoch = Math.floor(new Date(sunriseStr).getTime() / 1000);
    const sunsetEpoch = Math.floor(new Date(sunsetStr).getTime() / 1000);

    // Open-Meteo returns wind in km/h, convert back to m/s for utils mapping
    const windSpeedMs = (current.wind_speed_10m || 0) / 3.6;
    const windGustMs = (current.wind_gusts_10m || 0) / 3.6;

    // Resolve Air Quality levels
    let aqi = 42;
    let pm25 = 8.2;
    let pm10 = 15.1;
    let no2 = 10.5;
    let o3 = 24.3;

    if (airRes && airRes.ok) {
      try {
        const airData = await airRes.json();
        if (airData && airData.current) {
          aqi = airData.current.us_aqi || 42;
          pm25 = airData.current.pm2_5 || 8.2;
          pm10 = airData.current.pm10 || 15.1;
          no2 = airData.current.nitrogen_dioxide || 10.5;
          o3 = airData.current.ozone || 24.3;
        }
      } catch (e) {
        console.error('Failed to parse air quality data:', e);
      }
    }

    // Process hourly metrics (using 3-hour intervals starting from current hour)
    const hourly = [];
    const hourlyTimes = weatherData.hourly.time;
    let startIdx = 0;
    const nowISO = new Date().toISOString().substring(0, 13) + ":00";
    for (let i = 0; i < hourlyTimes.length; i++) {
      if (hourlyTimes[i].startsWith(nowISO.substring(0, 13))) {
        startIdx = i;
        break;
      }
    }

    for (let k = 0; k < 24; k++) {
      const idx = startIdx + (k * 3);
      if (idx >= hourlyTimes.length) break;

      const timeStr = hourlyTimes[idx];
      const dt = Math.floor(new Date(timeStr).getTime() / 1000);
      const [hMain, hDesc] = mapWMOCode(weatherData.hourly.weather_code[idx]);

      hourly.push({
        dt: dt,
        temp: weatherData.hourly.temperature_2m[idx],
        humidity: weatherData.hourly.relative_humidity_2m[idx],
        pressure: weatherData.hourly.pressure_msl[idx],
        weatherMain: hMain,
        weatherDesc: hDesc,
        rainChance: weatherData.hourly.precipitation_probability[idx] || 0,
        windSpeed: (weatherData.hourly.wind_speed_10m[idx] || 0) / 3.6
      });
    }

    // Process 7 day forecast list
    const daily = [];
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    for (let i = 0; i < 7; i++) {
      const dateStr = weatherData.daily.time[i];
      const dateObj = new Date(dateStr);
      const dayName = days[dateObj.getDay()];
      const [dMain, dDesc] = mapWMOCode(weatherData.daily.weather_code[i]);

      daily.push({
        dayName: dayName,
        maxTemp: weatherData.daily.temperature_2m_max[i],
        minTemp: weatherData.daily.temperature_2m_min[i],
        weatherMain: dMain,
        weatherDesc: dDesc
      });
    }

    return {
      city: resolvedCity,
      country: resolvedCountry,
      temp: current.temperature_2m,
      feelsLike: current.apparent_temperature,
      humidity: current.relative_humidity_2m,
      windSpeed: windSpeedMs,
      windDeg: current.wind_direction_10m || 0,
      windGust: windGustMs,
      pressure: current.pressure_msl,
      visibility: current.visibility || 10000,
      sunrise: sunriseEpoch,
      sunset: sunsetEpoch,
      clouds: current.cloud_cover || 0,
      weatherMain: wMain,
      weatherDesc: wDesc,
      timezone: weatherData.utc_offset_seconds || 19800,
      dt: Math.floor(Date.now() / 1000),

      rainVolume: current.precipitation || 0,
      snowVolume: 0,
      rainChance: weatherData.hourly.precipitation_probability[startIdx] || 0,

      uvIndex: Math.round(weatherData.daily.uv_index_max[0] || 0),
      aqi,
      pm25,
      pm10,
      no2,
      o3,
      dewPoint: Math.round(current.temperature_2m - ((100 - current.relative_humidity_2m) / 5)),
      lat,
      lon,

      hourly,
      daily
    };
  } catch (error) {
    if (!navigator.onLine) {
      throw new Error('OFFLINE');
    }
    throw error;
  }
}

/**
 * Utility helper to get most frequent item in array
 */
function getMode(arr) {
  if (arr.length === 0) return '';
  const modeMap = {};
  let maxEl = arr[0], maxCount = 1;
  for (let i = 0; i < arr.length; i++) {
    const el = arr[i];
    if (modeMap[el] == null) modeMap[el] = 1;
    else modeMap[el]++;
    if (modeMap[el] > maxCount) {
      maxEl = el;
      maxCount = modeMap[el];
    }
  }
  return maxEl;
}

/**
 * Mock UV Index based on temperatures
 */
function getMockUVIndex(temp) {
  if (temp > 35) return 10;
  if (temp > 30) return 7;
  if (temp > 20) return 4;
  return 2;
}

/**
 * Latency-simulated local database for Phase 6 elements
 */
function fetchMockWeather(query) {
  return new Promise(async (resolve, reject) => {
    setTimeout(async () => {
      if (!navigator.onLine) {
        reject(new Error('OFFLINE'));
        return;
      }

      const isCoords = /^-?\d+(\.\d+)?, -?\d+(\.\d+)?$/.test(query) || /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(query);
      let q = query.toLowerCase().trim();
      let lat = 17.3850, lon = 78.4867;
      let resolvedCity = query.charAt(0).toUpperCase() + query.slice(1);
      let resolvedCountry = 'IN';

      if (isCoords) {
        const parts = query.split(',');
        lat = parseFloat(parts[0]);
        lon = parseFloat(parts[1]);
        resolvedCity = `GPS Location`;
        resolvedCountry = 'GPS';

        try {
          const revRes = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`, {
            headers: { 'Accept': 'application/json' }
          });
          if (revRes.ok) {
            const revData = await revRes.json();
            if (revData && revData.address) {
              resolvedCity = revData.address.city || revData.address.town || revData.address.village || revData.address.suburb || 'GPS Location';
              resolvedCountry = (revData.address.country_code || 'GPS').toUpperCase();
            }
          }
        } catch (e) {
          console.warn('Reverse geocoding lookup failed:', e);
        }

        match = {
          city: resolvedCity,
          country: resolvedCountry,
          temp: 26,
          feelsLike: 27,
          humidity: 60,
          windSpeed: 3.5,
          windDeg: 120,
          windGust: 5.0,
          pressure: 1012,
          visibility: 10000,
          sunrise: Math.floor(Date.now() / 1000) - 25000,
          sunset: Math.floor(Date.now() / 1000) + 20000,
          clouds: 15,
          weatherMain: 'Clear',
          weatherDesc: 'clear sky',
          lat: lat,
          lon: lon
        };
      }

      if (q === 'error') {
        reject(new Error('API_ERROR'));
        return;
      }
      if (q === 'offline') {
        reject(new Error('OFFLINE'));
        return;
      }
      if (q === 'invalid' || q === 'notfound') {
        reject(new Error('NOT_FOUND'));
        return;
      }

      const db = {
        hyderabad: { city: 'Hyderabad', country: 'IN', temp: 31, feelsLike: 33, humidity: 62, windSpeed: 4.1, windDeg: 45, windGust: 6.1, pressure: 1012, visibility: 10000, sunrise: 1780533600, sunset: 1780579800, clouds: 20, weatherMain: 'Clear', weatherDesc: 'sunny', lat: 17.3850, lon: 78.4867 },
        delhi: { city: 'Delhi', country: 'IN', temp: 28, feelsLike: 31, humidity: 85, windSpeed: 2.5, windDeg: 90, windGust: 3.5, pressure: 1008, visibility: 6000, sunrise: 1780533600, sunset: 1780579800, clouds: 80, weatherMain: 'Rain', weatherDesc: 'heavy intensity rain', lat: 28.6139, lon: 77.2090 },
        paris: { city: 'Paris', country: 'FR', temp: 18, feelsLike: 17, humidity: 72, windSpeed: 6.2, windDeg: 270, windGust: 8.5, pressure: 1016, visibility: 10000, sunrise: 1780533600, sunset: 1780579800, clouds: 90, weatherMain: 'Clouds', weatherDesc: 'overcast clouds', lat: 48.8566, lon: 2.3522 },
        london: { city: 'London', country: 'GB', temp: 15, feelsLike: 14, humidity: 78, windSpeed: 5.5, windDeg: 220, windGust: 7.2, pressure: 1010, visibility: 8000, sunrise: 1780533600, sunset: 1780579800, clouds: 75, weatherMain: 'Clouds', weatherDesc: 'broken clouds', lat: 51.5074, lon: -0.1278 },
        tokyo: { city: 'Tokyo', country: 'JP', temp: 26, feelsLike: 27, humidity: 68, windSpeed: 3.8, windDeg: 135, windGust: 5.0, pressure: 1013, visibility: 10000, sunrise: 1780533600, sunset: 1780579800, clouds: 40, weatherMain: 'Clear', weatherDesc: 'clear sky', lat: 35.6762, lon: 139.6503 },
        'new york': { city: 'New York', country: 'US', temp: 22, feelsLike: 21, humidity: 55, windSpeed: 4.8, windDeg: 315, windGust: 6.8, pressure: 1015, visibility: 10000, sunrise: 1780533600, sunset: 1780579800, clouds: 10, weatherMain: 'Clear', weatherDesc: 'clear sky', lat: 40.7128, lon: -74.0060 }
      };

      let match = null;
      for (const key in db) {
        if (q.includes(key)) {
          match = { ...db[key] };
          break;
        }
      }

      if (!match) {
        if (q.length < 2 && !/\d/.test(q)) {
          reject(new Error('NOT_FOUND'));
          return;
        }

        const isZip = /\d/.test(q);
        if (isZip) {
          lat = 40.7128 + (Math.random() - 0.5) * 5;
          lon = -74.0060 + (Math.random() - 0.5) * 5;
          resolvedCity = `Location (ZIP ${query})`;
          resolvedCountry = 'US';
        } else {
          try {
            const geoRes = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&limit=1`, {
              headers: { 'Accept': 'application/json' }
            });
            if (geoRes.ok) {
              const geoData = await geoRes.json();
              if (geoData && geoData.length > 0) {
                lat = parseFloat(geoData[0].lat);
                lon = parseFloat(geoData[0].lon);
                
                const addressParts = geoData[0].display_name.split(',');
                resolvedCity = addressParts[0].trim();
                resolvedCountry = addressParts[addressParts.length - 1].trim().toUpperCase().substring(0, 3);
              } else {
                lat = 34.0522;
                lon = -118.2437;
              }
            }
          } catch (e) {
            console.error('Nominatim lookup failed:', e);
            lat = 34.0522;
            lon = -118.2437;
          }
        }

        const isCold = Math.abs(lat) > 46;
        const isWarm = Math.abs(lat) < 23;
        let temp = 20;
        if (isCold) {
          temp = -5 + Math.floor(Math.random() * 12);
        } else if (isWarm) {
          temp = 28 + Math.floor(Math.random() * 8);
        } else {
          temp = 12 + Math.floor(Math.random() * 14);
        }

        const conditions = isCold ? ['Snow', 'Clouds', 'Clear'] : ['Clear', 'Clouds', 'Rain', 'Thunderstorm', 'Mist'];
        const cond = conditions[Math.floor(Math.random() * conditions.length)];

        match = {
          city: resolvedCity,
          country: resolvedCountry,
          temp: temp,
          feelsLike: temp + (Math.random() > 0.5 ? 2 : -2),
          humidity: 45 + Math.floor(Math.random() * 45),
          windSpeed: 2.0 + Math.random() * 8.0,
          windDeg: Math.floor(Math.random() * 360),
          windGust: 3.0 + Math.random() * 12.0,
          pressure: 1005 + Math.floor(Math.random() * 15),
          visibility: 7000 + Math.floor(Math.random() * 3000),
          sunrise: Math.floor(Date.now() / 1000) - 25000,
          sunset: Math.floor(Date.now() / 1000) + 20000,
          clouds: Math.floor(Math.random() * 100),
          weatherMain: cond,
          weatherDesc: cond.toLowerCase() + ' conditions',
          lat: lat,
          lon: lon
        };
      }

      const hourly = [];
      const baseTime = Math.floor(Date.now() / 1000);
      const conditionsPool = ['Clear', 'Clouds', 'Rain', 'Thunderstorm', 'Snow'];
      
      for (let i = 0; i < 24; i++) {
        const timeOffset = i * 3 * 3600;
        const tempVar = Math.sin(i / 3) * 4;
        const mainCond = i % 8 === 0 ? match.weatherMain : conditionsPool[Math.floor(Math.random() * conditionsPool.length)];

        hourly.push({
          dt: baseTime + timeOffset,
          temp: match.temp + tempVar,
          humidity: Math.max(30, Math.min(100, match.humidity + Math.round((Math.random() - 0.5) * 20))),
          pressure: match.pressure + Math.round((Math.random() - 0.5) * 6),
          weatherMain: mainCond,
          weatherDesc: mainCond.toLowerCase() + ' conditions',
          rainChance: Math.round(Math.random() * 100),
          windSpeed: Math.max(0, match.windSpeed + (Math.random() - 0.5) * 4)
        });
      }

      const daily = [];
      const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const todayIndex = new Date().getDay();

      for (let i = 0; i < 7; i++) {
        const dayName = days[(todayIndex + i) % 7];
        const maxVar = 2 + Math.random() * 4;
        const minVar = -(Math.random() * 4);
        const mainCond = i === 0 ? match.weatherMain : conditionsPool[Math.floor(Math.random() * conditionsPool.length)];

        daily.push({
          dayName,
          maxTemp: match.temp + maxVar,
          minTemp: match.temp + minVar,
          weatherMain: mainCond,
          weatherDesc: mainCond.toLowerCase() + ' description'
        });
      }

      resolve({
        city: match.city,
        country: match.country,
        temp: match.temp,
        feelsLike: match.feelsLike,
        humidity: match.humidity,
        windSpeed: match.windSpeed,
        windDeg: match.windDeg,
        windGust: match.windGust,
        pressure: match.pressure,
        visibility: match.visibility,
        sunrise: match.sunrise,
        sunset: match.sunset,
        clouds: match.clouds,
        weatherMain: match.weatherMain,
        weatherDesc: match.weatherDesc,
        timezone: 19800,
        dt: baseTime,
        
        rainVolume: match.weatherMain === 'Rain' ? 2.5 : 0,
        snowVolume: match.weatherMain === 'Snow' ? 1.0 : 0,
        rainChance: match.weatherMain === 'Rain' ? 85 : 10,
        
        uvIndex: getMockUVIndex(match.temp),
        aqi: 10 + Math.floor(Math.random() * 150),
        pm25: 5.2 + Math.random() * 20,
        pm10: 10.4 + Math.random() * 30,
        no2: 8.5 + Math.random() * 15,
        o3: 15.3 + Math.random() * 25,
        dewPoint: Math.round(match.temp - ((100 - match.humidity) / 5)),
        lat: match.lat || lat,
        lon: match.lon || lon,

        hourly,
        daily
      });
    }, 800);
  });
}
