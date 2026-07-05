/**
 * Authentication Module - Handles User Profiles and Hybrid Logins
 */

import { showToast } from './notifications.js';

let isSignUpMode = false;

/**
 * Initialize Authentication Event Handlers and Local Preferences
 */
export function initAuth() {
  const profileBtn = document.querySelector('.profile-avatar');
  const modal = document.getElementById('profileModal');
  const closeBtn = document.getElementById('closeProfileBtn');
  
  const guestState = document.getElementById('profileGuestState');
  const authState = document.getElementById('profileAuthState');
  const loginForm = document.getElementById('loginForm');
  const toggleBtn = document.getElementById('toggleSignUpBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  
  const modalTitle = document.getElementById('profileModalTitle');
  const authWelcomeName = document.getElementById('authWelcomeName');
  const authAvatarDisplay = document.getElementById('authAvatarDisplay');
  const loginUsernameInput = document.getElementById('loginUsername');

  if (!modal || !profileBtn) return;

  // Load user status on startup
  syncUserUI();

  // Open profile modal
  profileBtn.addEventListener('click', () => {
    modal.style.display = 'flex';
    void modal.offsetWidth;
    modal.classList.add('show');
    resetFormMode();
  });

  // Close profile modal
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

  // Toggle between Sign In / Sign Up
  if (toggleBtn) {
    toggleBtn.addEventListener('click', (e) => {
      e.preventDefault();
      isSignUpMode = !isSignUpMode;
      updateFormFields();
    });
  }

  // Handle Form Submission (Login/Signup Simulation)
  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const username = loginUsernameInput.value.trim();
      
      if (!username) {
        showToast('Please enter a username.', 'danger');
        return;
      }

      // Simulate successful auth action
      localStorage.setItem('loggedInUser', username);
      showToast(isSignUpMode ? `Account "${username}" created successfully!` : `Welcome back, ${username}!`, 'success');
      
      syncUserUI();
      closeModal();
    });
  }

  // Handle Logout action
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      const confirmed = confirm('Are you sure you want to log out?');
      if (confirmed) {
        localStorage.removeItem('loggedInUser');
        showToast('Logged out successfully.', 'info');
        syncUserUI();
        closeModal();
      }
    });
  }

  function resetFormMode() {
    isSignUpMode = false;
    if (loginForm) loginForm.reset();
    updateFormFields();
  }

  function updateFormFields() {
    if (!guestState || !modalTitle || !loginForm) return;

    const submitBtn = loginForm.querySelector('button[type="submit"]');

    if (isSignUpMode) {
      modalTitle.innerHTML = `<i class="fa-solid fa-user-plus"></i> Create Account`;
      submitBtn.innerHTML = `<i class="fa-solid fa-user-plus"></i> Sign Up`;
      toggleBtn.textContent = 'Already have an account? Sign In';
    } else {
      modalTitle.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
      submitBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Sign In`;
      toggleBtn.textContent = 'Create Account';
    }
  }

  function syncUserUI() {
    const user = localStorage.getItem('loggedInUser');
    
    if (user) {
      // User is Authenticated
      const letter = user.charAt(0).toUpperCase();
      profileBtn.textContent = letter;
      
      if (authAvatarDisplay) authAvatarDisplay.textContent = letter;
      if (authWelcomeName) authWelcomeName.textContent = `Welcome, ${user}!`;
      
      if (guestState) guestState.style.display = 'none';
      if (authState) authState.style.display = 'flex';
    } else {
      // Guest state
      profileBtn.textContent = 'K';
      if (guestState) guestState.style.display = 'flex';
      if (authState) authState.style.display = 'none';
    }
  }
}
