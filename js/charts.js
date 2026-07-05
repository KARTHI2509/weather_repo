/**
 * Chart.js Weather Forecast Trends Visualizer
 */

import { formatLocalTime } from './utils.js';

let weatherChartInstance = null;
let currentHourlyData = null;
let currentUnit = 'C';
let currentTab = 'temp';

/**
 * Render multi-dataset trend graph
 */
export function initWeatherChart(hourlyData, unit = 'C') {
  currentHourlyData = hourlyData;
  currentUnit = unit;

  const canvas = document.getElementById('weatherChart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');

  // Clear previous instances
  if (weatherChartInstance) {
    weatherChartInstance.destroy();
    weatherChartInstance = null;
  }

  // Adjust theme variables dynamically
  const isDark = document.body.classList.contains('dark');
  const gridColor = isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.08)';
  const textColor = isDark ? 'rgba(255, 255, 255, 0.7)' : 'rgba(0, 0, 0, 0.7)';

  const chartConfig = getChartDataset(hourlyData, currentTab, unit);

  try {
    weatherChartInstance = new Chart(ctx, {
      type: 'line',
      data: {
        labels: hourlyData.map(h => formatLocalTime(h.dt, 19800)), // default display local format times
        datasets: [{
          label: chartConfig.label,
          data: chartConfig.data,
          borderColor: chartConfig.color,
          backgroundColor: chartConfig.bgColor,
          fill: true,
          tension: 0.4,
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 6,
          pointBackgroundColor: chartConfig.color
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (context) => `${context.dataset.label}: ${context.raw}${chartConfig.suffix}`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11 }
            }
          },
          y: {
            grid: { color: gridColor },
            ticks: {
              color: textColor,
              font: { family: 'Plus Jakarta Sans', size: 11 }
            }
          }
        }
      }
    });

    // Setup tab listeners
    setupChartTabs();
  } catch (e) {
    console.error('Failed to render Chart.js:', e);
  }
}

/**
 * Update chart units or data parameters without full redraws
 */
export function updateWeatherChart(hourlyData, unit = 'C') {
  currentHourlyData = hourlyData;
  currentUnit = unit;

  if (weatherChartInstance) {
    const config = getChartDataset(hourlyData, currentTab, unit);
    weatherChartInstance.data.datasets[0].label = config.label;
    weatherChartInstance.data.datasets[0].data = config.data;
    weatherChartInstance.data.datasets[0].borderColor = config.color;
    weatherChartInstance.data.datasets[0].backgroundColor = config.bgColor;
    weatherChartInstance.data.datasets[0].pointBackgroundColor = config.color;
    
    // Update labels formatting
    weatherChartInstance.data.labels = hourlyData.map(h => formatLocalTime(h.dt, 19800));

    weatherChartInstance.update();
  } else {
    initWeatherChart(hourlyData, unit);
  }
}

/**
 * Configure tabs events
 */
function setupChartTabs() {
  const container = document.getElementById('chartTabs');
  if (!container) return;

  const buttons = container.querySelectorAll('.chart-tab-btn');
  buttons.forEach(btn => {
    // Prevent duplicated event handlers
    const newBtn = btn.cloneNode(true);
    btn.parentNode.replaceChild(newBtn, btn);

    newBtn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      // Sync active classes (cloning node loses previous selections, let's select updated siblings)
      const updatedButtons = container.querySelectorAll('.chart-tab-btn');
      updatedButtons.forEach(b => b.classList.remove('active'));
      newBtn.classList.add('active');

      const target = newBtn.getAttribute('data-chart');
      currentTab = target;
      
      if (currentHourlyData) {
        updateWeatherChart(currentHourlyData, currentUnit);
      }
    });
  });
}

/**
 * Formulate metrics mapping configs
 */
function getChartDataset(hourlyData, type, unit) {
  let label = 'Temperature';
  let data = [];
  let color = '#3B82F6'; // default primary
  let bgColor = 'rgba(59, 130, 246, 0.1)';
  let suffix = '°' + unit;

  switch (type) {
    case 'temp':
      label = 'Temperature';
      data = hourlyData.map(h => {
        const temp = h.temp;
        return Math.round(unit === 'C' ? temp : (temp * 9 / 5) + 32);
      });
      color = '#10B981'; // accent
      bgColor = 'rgba(16, 185, 129, 0.08)';
      suffix = '°' + unit;
      break;
    case 'humidity':
      label = 'Humidity';
      data = hourlyData.map(h => h.humidity !== undefined ? h.humidity : h.rainChance); // fallback
      color = '#3B82F6';
      bgColor = 'rgba(59, 130, 246, 0.08)';
      suffix = '%';
      break;
    case 'wind':
      label = 'Wind Speed';
      data = hourlyData.map(h => Math.round(h.windSpeed));
      color = '#F59E0B'; // warn amber
      bgColor = 'rgba(245, 158, 11, 0.08)';
      suffix = ' km/h';
      break;
    case 'pressure':
      label = 'Air Pressure';
      data = hourlyData.map(h => h.pressure !== undefined ? h.pressure : 1013);
      color = '#8B5CF6'; // purple
      bgColor = 'rgba(139, 92, 246, 0.08)';
      suffix = ' hPa';
      break;
  }

  return { label, data, color, bgColor, suffix };
}
