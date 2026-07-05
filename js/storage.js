/**
 * Local Storage State Manager
 */

const KEYS = {
  THEME: 'theme',
  UNIT: 'unit',
  FAVORITES: 'favorites',
  HISTORY: 'search_history',
  LAST_CITY: 'last_city',
  INTERVAL: 'refresh_interval'
};

export function saveTheme(theme) {
  try {
    localStorage.setItem(KEYS.THEME, theme);
  } catch (e) {
    console.error('Failed to save theme to localStorage:', e);
  }
}

export function loadTheme() {
  try {
    return localStorage.getItem(KEYS.THEME) || 'dark';
  } catch (e) {
    return 'dark';
  }
}

export function saveUnit(unit) {
  try {
    localStorage.setItem(KEYS.UNIT, unit);
  } catch (e) {
    console.error('Failed to save unit to localStorage:', e);
  }
}

export function loadUnit() {
  try {
    return localStorage.getItem(KEYS.UNIT) || 'C';
  } catch (e) {
    return 'C';
  }
}

export function saveFavorites(favorites) {
  try {
    localStorage.setItem(KEYS.FAVORITES, JSON.stringify(favorites));
  } catch (e) {
    console.error('Failed to save favorites to localStorage:', e);
  }
}

export function loadFavorites() {
  try {
    const raw = localStorage.getItem(KEYS.FAVORITES);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveHistory(history) {
  try {
    localStorage.setItem(KEYS.HISTORY, JSON.stringify(history));
  } catch (e) {
    console.error('Failed to save history to localStorage:', e);
  }
}

export function loadHistory() {
  try {
    const raw = localStorage.getItem(KEYS.HISTORY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

export function saveLastCity(city) {
  try {
    localStorage.setItem(KEYS.LAST_CITY, city);
  } catch (e) {
    console.error('Failed to save last city to localStorage:', e);
  }
}

export function loadLastCity() {
  try {
    return localStorage.getItem(KEYS.LAST_CITY) || '';
  } catch (e) {
    return '';
  }
}

export function saveInterval(minutes) {
  try {
    localStorage.setItem(KEYS.INTERVAL, minutes.toString());
  } catch (e) {
    console.error('Failed to save refresh interval to localStorage:', e);
  }
}

export function loadInterval() {
  try {
    return parseInt(localStorage.getItem(KEYS.INTERVAL) || '10', 10);
  } catch (e) {
    return 10;
  }
}

export function clearAll() {
  try {
    localStorage.clear();
    return true;
  } catch (e) {
    console.error('Failed to clear localStorage:', e);
    return false;
  }
}
