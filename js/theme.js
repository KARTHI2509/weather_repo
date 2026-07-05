/**
 * Theme Manager Module
 */

import { saveTheme, loadTheme } from './storage.js';
import { getWeatherBackground } from './utils.js';

export function initTheme(currentWeatherMain = null) {
  const theme = loadTheme();
  applyTheme(theme, currentWeatherMain);
}

export function toggleTheme(currentWeatherMain = null) {
  const isDark = document.body.classList.contains('dark');
  const newTheme = isDark ? 'light' : 'dark';
  applyTheme(newTheme, currentWeatherMain);
}

export function applyTheme(theme, currentWeatherMain = null) {
  const themeToggleBtn = document.getElementById('themeToggleBtn');
  const icon = themeToggleBtn ? themeToggleBtn.querySelector('i') : null;
  const selectTheme = document.getElementById('settingTheme');

  if (theme === 'light') {
    document.body.classList.remove('dark');
    document.body.classList.add('light');
    saveTheme('light');
    if (icon) icon.className = 'fa-solid fa-sun fa-spin-hover';
    if (selectTheme) selectTheme.value = 'light';
    
    // Light mode background gradient reset
    document.body.style.background = '';
  } else {
    document.body.classList.remove('light');
    document.body.classList.add('dark');
    saveTheme('dark');
    if (icon) icon.className = 'fa-solid fa-moon fa-spin-hover';
    if (selectTheme) selectTheme.value = 'dark';
    
    // Apply condition-aware background for dark theme
    if (currentWeatherMain) {
      document.body.style.background = getWeatherBackground(currentWeatherMain);
    } else {
      document.body.style.background = '';
    }
  }
}
