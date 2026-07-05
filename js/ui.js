/**
 * Weather Timeline & Exporter Module
 */

import { formatLocalTime } from './utils.js';
import { showToast } from './notifications.js';

/**
 * Render vertical timeline of significant weather markers
 */
export function renderWeatherTimeline(data, activeUnit = 'C') {
  const container = document.getElementById('timelineContainer');
  if (!container) return;

  container.innerHTML = '';

  // 1. Gather Sunrise and Sunset events
  const events = [
    {
      time: data.sunrise,
      label: 'Sunrise',
      desc: 'Daylight begins and solar energy rises.',
      icon: 'fa-sun',
      color: '#F59E0B'
    },
    {
      time: data.sunset,
      label: 'Sunset',
      desc: 'Night begins, solar progress resets.',
      icon: 'fa-moon',
      color: '#8B5CF6'
    }
  ];

  // 2. Identify Peak and Minimum Temp hours in forecast
  if (data.hourly && data.hourly.length > 0) {
    let peakHour = data.hourly[0];
    let coolHour = data.hourly[0];

    data.hourly.slice(0, 12).forEach(h => {
      if (h.temp > peakHour.temp) peakHour = h;
      if (h.temp < coolHour.temp) coolHour = h;
    });

    const displayPeakTemp = formatTemperatureVal(peakHour.temp, activeUnit);
    const displayCoolTemp = formatTemperatureVal(coolHour.temp, activeUnit);

    events.push({
      time: peakHour.dt,
      label: `Peak Temperature: ${displayPeakTemp}`,
      desc: `Highest temp registered in today's forecast list.`,
      icon: 'fa-temperature-high',
      color: '#EF4444'
    });

    events.push({
      time: coolHour.dt,
      label: `Coolest Temperature: ${displayCoolTemp}`,
      desc: `Lowest temp point in today's forecast list.`,
      icon: 'fa-temperature-low',
      color: '#3B82F6'
    });
  }

  // 3. Sort chronologically
  events.sort((a, b) => a.time - b.time);

  // 4. Render vertical timeline elements
  events.forEach((ev, index) => {
    const item = document.createElement('div');
    item.className = 'timeline-item fade-up';
    item.style.animationDelay = `${index * 0.05}s`;

    const timeStr = formatLocalTime(ev.time, data.timezone);

    item.innerHTML = `
      <div class="timeline-badge" style="background: ${ev.color}; color: #FFFFFF;">
        <i class="fa-solid ${ev.icon}"></i>
      </div>
      <div class="timeline-panel glass">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <h4 style="font-weight: 700; font-size: 0.95rem; margin: 0; color: var(--text);">${ev.label}</h4>
          <span style="font-size: 11px; font-weight: 600; color: ${ev.color}; background: rgba(0,0,0,0.1); padding: 2px 6px; border-radius: 4px;">${timeStr}</span>
        </div>
        <p style="margin: 0; font-size: 12px; color: var(--subtext);">${ev.desc}</p>
      </div>
    `;

    container.appendChild(item);
  });
}

/**
 * Download a TXT file containing weather summaries
 */
export function downloadWeatherReport(data, activeUnit = 'C') {
  if (!data) {
    showToast('No weather data loaded to export report.', 'danger');
    return;
  }

  const tempVal = formatTemperatureVal(data.temp, activeUnit);
  const feelsVal = formatTemperatureVal(data.feelsLike, activeUnit);

  let report = `================================================
          WEATHERIA DATA STATION REPORT
================================================
Generated on: ${new Date().toLocaleString()}
Target City:  ${data.city}, ${data.country}
Coordinates:  ${data.lat.toFixed(4)}, ${data.lon.toFixed(4)}

------------------------------------------------
CURRENT CONDITIONS
------------------------------------------------
Status:       ${data.weatherMain} (${data.weatherDesc})
Temperature:  ${tempVal}
Feels Like:   ${feelsVal}
Humidity:     ${data.humidity}%
Wind Speed:   ${formatWindSpeedVal(data.windSpeed)} (from ${data.windDeg} degrees)
Air Pressure: ${data.pressure} hPa
Visibility:   ${(data.visibility / 1000).toFixed(1)} km
Cloud Cover:  ${data.clouds}%

------------------------------------------------
ENVIRONMENTAL METRICS
------------------------------------------------
Air Quality:  AQI ${data.aqi} (${getAQICategory(data.aqi)})
UV Index:     UV ${data.uvIndex} (${getUVCategory(data.uvIndex)})
Dew Point:    ${formatTemperatureVal(data.dewPoint, activeUnit)}

------------------------------------------------
DAILY FORECAST (NEXT 7 DAYS)
------------------------------------------------
`;

  data.daily.forEach(d => {
    const max = formatTemperatureVal(d.maxTemp, activeUnit);
    const min = formatTemperatureVal(d.minTemp, activeUnit);
    report += `${d.dayName.padEnd(12)}: Max ${max.padEnd(8)} Min ${min.padEnd(8)} - ${d.weatherDesc}\n`;
  });

  report += `\n================================================
         Designed for Premium Weather Tracking
================================================`;

  try {
    const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    link.href = url;
    link.download = `weather_report_${data.city.toLowerCase().replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(link);
    
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast('TXT weather report downloaded successfully!', 'success');
  } catch (e) {
    showToast('Failed to download report.', 'danger');
  }
}

/**
 * Format helper for temperatures
 */
function formatTemperatureVal(tempC, unit) {
  if (unit === 'C') {
    return `${Math.round(tempC)}°C`;
  }
  const f = Math.round((tempC * 9/5) + 32);
  return `${f}°F`;
}

function formatWindSpeedVal(speed) {
  return `${Math.round(speed * 3.6)} km/h`;
}

function getAQICategory(aqi) {
  if (aqi <= 50) return 'Good';
  if (aqi <= 100) return 'Moderate';
  if (aqi <= 150) return 'Unhealthy for Sensitive Groups';
  if (aqi <= 200) return 'Unhealthy';
  if (aqi <= 300) return 'Very Unhealthy';
  return 'Hazardous';
}

function getUVCategory(uv) {
  if (uv <= 2) return 'Low';
  if (uv <= 5) return 'Moderate';
  if (uv <= 7) return 'High';
  if (uv <= 10) return 'Very High';
  return 'Extreme';
}
