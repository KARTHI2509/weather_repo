/**
 * Search History Manager Module
 */

import { saveHistory, loadHistory } from './storage.js';

let onHistorySelectCallback = null;

/**
 * Register query trigger callback when a history chip is clicked
 */
export function registerHistorySelectHandler(handler) {
  onHistorySelectCallback = handler;
}

/**
 * Add a searched city to local history
 */
export function addSearchToHistory(city) {
  if (!city || city.trim() === '') return;
  
  const formattedCity = city.trim();
  let history = loadHistory();

  // Remove existing duplicate entry to shift it to the top
  history = history.filter(item => item.toLowerCase() !== formattedCity.toLowerCase());

  // Insert at top of stack
  history.unshift(formattedCity);

  // Restrict stack size to max 10
  if (history.length > 10) {
    history = history.slice(0, 10);
  }

  saveHistory(history);
  renderHistory();
}

/**
 * Render history chip indicators on screen
 */
export function renderHistory() {
  const container = document.getElementById('historyContainer');
  if (!container) return;

  const history = loadHistory();
  
  if (history.length === 0) {
    container.innerHTML = `<span style="font-size: 13px; color: var(--subtext); font-style: italic;">No recent searches</span>`;
    return;
  }

  container.innerHTML = '';
  history.forEach(city => {
    const chip = document.createElement('div');
    chip.className = 'recent-chip fade-up';
    chip.textContent = city;

    // Attach click listeners to trigger reloading search weather
    chip.addEventListener('click', () => {
      if (onHistorySelectCallback) {
        onHistorySelectCallback(city);
      }
    });

    container.appendChild(chip);
  });
}
