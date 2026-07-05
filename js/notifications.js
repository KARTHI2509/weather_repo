/**
 * Reusable Toast Notification System
 */

let onRetryHandler = null;

/**
 * Register global callback for retry requests
 */
export function registerRetryHandler(handler) {
  onRetryHandler = handler;
}

/**
 * Trigger dynamic toast messages in top-right screen space
 * @param {string} message - Alert text content
 * @param {string} type - success | danger | info | warning
 * @param {string} retryQuery - Optional target query to trigger retry button handler
 */
export function showToast(message, type = 'info', retryQuery = null) {
  const container = document.getElementById('toastContainer');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  let iconClass = 'fa-circle-info';
  if (type === 'success') iconClass = 'fa-circle-check';
  if (type === 'danger') iconClass = 'fa-triangle-exclamation';
  if (type === 'warning') iconClass = 'fa-circle-exclamation';

  let retryBtnHtml = '';
  if (retryQuery && onRetryHandler) {
    retryBtnHtml = `<button class="toast-retry-btn">Retry</button>`;
  }

  toast.innerHTML = `
    <div style="display: flex; flex-direction: column; gap: 4px;">
      <div style="display: flex; align-items: center; gap: 10px;">
        <i class="fa-solid ${iconClass}"></i>
        <span style="font-weight: 500;">${message}</span>
      </div>
      ${retryBtnHtml}
    </div>
  `;

  container.appendChild(toast);

  if (retryQuery && onRetryHandler) {
    const retryBtn = toast.querySelector('.toast-retry-btn');
    retryBtn.addEventListener('click', () => {
      onRetryHandler(retryQuery);
      toast.remove();
    });
  }

  // Fade in
  setTimeout(() => {
    toast.classList.add('show');
  }, 10);

  // Fade out and clean up
  setTimeout(() => {
    if (toast.parentNode) {
      toast.classList.remove('show');
      toast.addEventListener('transitionend', () => {
        toast.remove();
      });
    }
  }, 4000);
}
