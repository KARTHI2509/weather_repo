/**
 * Favorite Cities Manager Module
 */

import { saveFavorites, loadFavorites } from './storage.js';
import { getWeatherIconEmoji } from './utils.js';
import { showToast } from './notifications.js';

let onFavSelectCallback = null;

/**
 * Register callback to trigger query when a favorite city is clicked
 */
export function registerFavSelectHandler(handler) {
  onFavSelectCallback = handler;
}

/**
 * Physics-based celebratory confetti burst
 */
function burstConfetti() {
  const count = 50;
  const container = document.body;
  const colors = ['#EF4444', '#3B82F6', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6'];

  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.style.position = 'fixed';
    el.style.width = `${6 + Math.random() * 8}px`;
    el.style.height = `${6 + Math.random() * 8}px`;
    el.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
    el.style.left = '50%';
    el.style.top = '40%';
    el.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    el.style.zIndex = '99999';
    el.style.pointerEvents = 'none';
    el.style.transform = `rotate(${Math.random() * 360}deg)`;

    const angle = Math.random() * Math.PI * 2;
    const velocity = 3 + Math.random() * 9;
    let x = window.innerWidth / 2;
    let y = window.innerHeight * 0.45;
    let vx = Math.cos(angle) * velocity;
    let vy = Math.sin(angle) * velocity - 3;
    const gravity = 0.25;

    container.appendChild(el);

    let frame = 0;
    function update() {
      x += vx;
      y += vy;
      vy += gravity;

      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.opacity = Math.max(0, 1 - frame / 80).toString();

      frame++;
      if (frame < 80) {
        requestAnimationFrame(update);
      } else {
        el.remove();
      }
    }
    requestAnimationFrame(update);
  }
}

/**
 * Add a city to favorites list
 */
export function addFavorite(cityName, temp, condition) {
  if (!cityName) return;

  let favs = loadFavorites();
  const exists = favs.some(f => f.name.toLowerCase() === cityName.toLowerCase());

  if (exists) {
    showToast(`${cityName} is already in your Favorites!`, 'warning');
    return;
  }

  const isFirst = favs.length === 0;

  // Save as object to render immediately without extra API fetches at startup
  favs.push({
    name: cityName,
    temp: Math.round(temp),
    cond: condition || 'Clear'
  });

  saveFavorites(favs);
  renderFavorites();

  if (isFirst) {
    burstConfetti();
    showToast(`🎉 First Favorite City added! Celebrating!`, 'success');
  } else {
    showToast(`❤️ Added ${cityName} to Favorites`, 'success');
  }
}

/**
 * Remove a city from favorites list
 */
export function removeFavorite(cityName) {
  let favs = loadFavorites();
  favs = favs.filter(f => f.name.toLowerCase() !== cityName.toLowerCase());
  
  saveFavorites(favs);
  renderFavorites();
  showToast(`❌ Removed ${cityName} from Favorites`, 'success');
}

/**
 * Render Favorite City cards on screen
 */
export function renderFavorites() {
  const container = document.getElementById('favoritesContainer');
  if (!container) return;

  const favs = loadFavorites();

  if (favs.length === 0) {
    container.innerHTML = `<span style="font-size: 13px; color: var(--subtext); font-style: italic;">No favorite cities added. Click "Add Current City" below!</span>`;
    return;
  }

  container.innerHTML = '';
  favs.forEach((fav, index) => {
    const card = document.createElement('div');
    card.className = 'favorite-city-card forecast-card-entry';
    card.style.animationDelay = `${index * 0.05}s`;

    const emoji = getWeatherIconEmoji(fav.cond);

    card.innerHTML = `
      <div class="fav-info" style="cursor: pointer; flex-grow: 1;">
        <div style="font-weight: 700; font-size: 0.95rem;">${fav.name}</div>
        <div style="font-size: 0.75rem; color: var(--subtext); text-transform: capitalize;">${fav.cond.toLowerCase()}</div>
      </div>
      <div style="display: flex; align-items: center; gap: 12px;">
        <span style="font-weight: 700; font-size: 1.1rem;" class="temp-val" data-temp="${fav.temp}">${fav.temp}°</span>
        <span style="font-size: 18px;">${emoji}</span>
        <button class="remove-fav-btn" style="color: #EF4444; opacity: 0.6; padding: 4px; border-radius: 4px;" aria-label="Remove favorite">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </div>
    `;

    // Click on details to search/load
    card.querySelector('.fav-info').addEventListener('click', () => {
      if (onFavSelectCallback) {
        onFavSelectCallback(fav.name);
      }
    });

    // Click on delete removes favorite
    card.querySelector('.remove-fav-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      removeFavorite(fav.name);
    });

    container.appendChild(card);
  });
}
