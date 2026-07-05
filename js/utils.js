/**
 * Weather Dashboard Helper Functions
 */

/**
 * Format Temperature based on Active Unit (C/F)
 */
export function formatTemperature(tempC, unit = 'C') {
  if (unit === 'F') {
    const tempF = (tempC * 9) / 5 + 32;
    return `${Math.round(tempF)}°F`;
  }
  return `${Math.round(tempC)}°C`;
}

/**
 * Format Wind Speed (converts m/s to km/h)
 */
export function formatWindSpeed(speedMs) {
  const speedKmh = speedMs * 3.6;
  return `${Math.round(speedKmh)} km/h`;
}

/**
 * Format Pressure (hPa)
 */
export function formatPressure(pressureHpa) {
  return `${pressureHpa} hPa`;
}

/**
 * Format Visibility (converts meters to km)
 */
export function formatVisibility(visibilityMeters) {
  const visibilityKm = visibilityMeters / 1000;
  return `${visibilityKm.toFixed(1)} km`;
}

/**
 * Format local time using UNIX timestamp and timezone offset
 */
export function formatLocalTime(unixTimestamp, timezoneOffsetSeconds) {
  const date = new Date(unixTimestamp * 1000);
  const utcMillis = date.getTime() + (date.getTimezoneOffset() * 60000);
  const localDate = new Date(utcMillis + (timezoneOffsetSeconds * 1000));
  return localDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
}

/**
 * Format probability as percentage
 */
export function formatProbability(probDec) {
  return `${Math.round(probDec * 100)}%`;
}

/**
 * Format volume in mm
 */
export function formatVolume(volumeMm) {
  if (!volumeMm) return '0 mm';
  return `${volumeMm.toFixed(1)} mm`;
}

/**
 * Calculate solar arc path degrees
 */
export function calculateSolarArcPosition(currentTime, sunriseTime, sunsetTime) {
  if (currentTime < sunriseTime) return 0; // Below horizon (East)
  if (currentTime > sunsetTime) return 180; // Below horizon (West)

  const dayLength = sunsetTime - sunriseTime;
  const timeElapsed = currentTime - sunriseTime;
  const percentage = timeElapsed / dayLength;
  
  return percentage * 180; // Returns 0 to 180 degrees
}

/**
 * Resolve weekday name from UNIX timestamp and timezone
 */
export function getWeekdayName(unixTimestamp, timezoneOffsetSeconds) {
  const date = new Date(unixTimestamp * 1000);
  const utcMillis = date.getTime() + (date.getTimezoneOffset() * 60000);
  const localDate = new Date(utcMillis + (timezoneOffsetSeconds * 1000));
  return localDate.toLocaleDateString('en-US', { weekday: 'long' });
}

/**
 * Map degrees to compass direction (e.g., 90 -> E)
 */
export function degToCompass(num) {
  const val = Math.floor((num / 22.5) + 0.5);
  const arr = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return arr[(val % 16)];
}

/**
 * Get dynamic emoji representation for weather types
 */
export function getWeatherIconEmoji(condition) {
  const cond = condition ? condition.toLowerCase() : '';
  if (cond.includes('clear')) return '☀️';
  if (cond.includes('cloud')) return '☁️';
  if (cond.includes('rain') || cond.includes('drizzle')) return '🌧️';
  if (cond.includes('thunder')) return '⛈️';
  if (cond.includes('snow')) return '❄️';
  if (cond.includes('mist') || cond.includes('fog') || cond.includes('haze')) return '🌫️';
  return '☀️';
}

/**
 * Map weather condition names to sleek dark backgrounds gradients
 */
export function getWeatherBackground(condition) {
  const cond = condition ? condition.toLowerCase() : '';
  if (cond.includes('clear')) {
    return 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 40%, #0369a1 100%)'; // Night/Clear
  }
  if (cond.includes('cloud')) {
    return 'linear-gradient(135deg, #0F172A 0%, #334155 50%, #1E293B 100%)'; // Cloudy slate
  }
  if (cond.includes('rain') || cond.includes('drizzle')) {
    return 'linear-gradient(135deg, #0F172A 0%, #0F1E36 50%, #071224 100%)'; // Dark Rain
  }
  if (cond.includes('thunder')) {
    return 'linear-gradient(135deg, #0F172A 0%, #1E1035 50%, #070014 100%)'; // Purple Thunder
  }
  if (cond.includes('snow')) {
    return 'linear-gradient(135deg, #0F172A 0%, #1e293b 40%, #38bdf8 100%)'; // Ice/Snow
  }
  if (cond.includes('mist') || cond.includes('fog') || cond.includes('haze')) {
    return 'linear-gradient(135deg, #0F172A 0%, #1F2937 60%, #111827 100%)'; // Foggy gray
  }
  return 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 40%, #581C87 75%, #0369a1 100%)';
}
