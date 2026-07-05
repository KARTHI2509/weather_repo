/**
 * Settings Panel Module
 */

import { saveInterval, loadInterval, saveUnit, loadUnit, clearAll, loadTheme } from './storage.js';
import { applyTheme } from './theme.js';
import { showToast } from './notifications.js';

let onIntervalChangeCallback = null;
let onUnitChangeCallback = null;

export function registerIntervalChangeHandler(handler) {
  onIntervalChangeCallback = handler;
}

export function registerUnitChangeHandler(handler) {
  onUnitChangeCallback = handler;
}

/**
 * Initialize settings selector values from localStorage
 */
export function initSettingsPanel() {
  const modal = document.getElementById('settingsModal');
  const openBtn = document.getElementById('settingsBtn');
  const closeBtn = document.getElementById('closeSettingsBtn');
  
  const selectTheme = document.getElementById('settingTheme');
  const selectUnit = document.getElementById('settingUnit');
  const selectInterval = document.getElementById('settingInterval');
  const resetBtn = document.getElementById('resetAppBtn');

  if (!modal) return;

  // Set initial selected options from storage
  if (selectUnit) selectUnit.value = loadUnit();
  if (selectInterval) selectInterval.value = loadInterval().toString();

  // Open modal
  if (openBtn) {
    openBtn.addEventListener('click', () => {
      modal.style.display = 'flex';
      // Allow browser to render display: flex before adding transition class
      void modal.offsetWidth;
      modal.classList.add('show');
      showToast('Settings opened', 'info');
    });
  }

  // Close modal
  const closeModal = () => {
    modal.classList.remove('show');
    modal.addEventListener('transitionend', function handler() {
      modal.style.display = 'none';
      modal.removeEventListener('transitionend', handler);
    });
  };

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
  });

  // Listen to Escape key to close modal panels
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('show')) {
      closeModal();
      showToast('Settings closed', 'info');
    }
  });

  // Change Theme
  if (selectTheme) {
    selectTheme.addEventListener('change', (e) => {
      applyTheme(e.target.value);
      showToast('Theme updated successfully', 'success');
    });
  }

  // Change Unit
  if (selectUnit) {
    selectUnit.addEventListener('change', (e) => {
      const unit = e.target.value;
      saveUnit(unit);
      if (onUnitChangeCallback) {
        onUnitChangeCallback(unit);
      }
      showToast(`Temperature unit updated to °${unit}`, 'success');
    });
  }

  // Change Refresh Interval
  if (selectInterval) {
    selectInterval.addEventListener('change', (e) => {
      const minutes = parseInt(e.target.value, 10);
      saveInterval(minutes);
      if (onIntervalChangeCallback) {
        onIntervalChangeCallback(minutes);
      }
      showToast(`Refresh interval updated to ${minutes} minutes`, 'success');
    });
  }

  // Reset App
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      const confirmed = confirm('Are you sure you want to reset the dashboard? This will delete all favorites, history, and preferences.');
      if (confirmed) {
        clearAll();
        showToast('Dashboard reset successfully! Reloading...', 'success');
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      }
    });
  }
}
