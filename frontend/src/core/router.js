import { escapeHtml } from './utils/dom.js';
import { isAuthenticated } from './auth/rbac.js';

export function createRouter({ root, screen, accountEl, pages }) {
  let renderedPage = null;

  function render(state, message = '') {
    const actor = state.actor;
    accountEl.textContent = isAuthenticated(actor) ? actor.displayName : 'Misafir · Giriş yap';

    root.querySelectorAll('nav button').forEach((button) => {
      if (button.dataset.page === state.page) {
        button.setAttribute('aria-current', 'page');
      } else {
        button.removeAttribute('aria-current');
      }
    });

    const activeEl = document.activeElement;
    const wasSearching = activeEl?.id === 'vibe-plan-search';
    const cursorStart = wasSearching ? activeEl.selectionStart : null;
    const cursorEnd = wasSearching ? activeEl.selectionEnd : null;

    const viewRenderer = pages[state.page] || pages.home;
    const safeMessage = message ? escapeHtml(message) : '';
    const statusBanner = `<div role="status"${safeMessage ? ' class="vibe-message"' : ' hidden'}>${safeMessage}</div>`;
    screen.innerHTML = `${statusBanner}${viewRenderer(state)}`;

    if (wasSearching) {
      const searchInput = screen.querySelector('#vibe-plan-search');
      if (searchInput) {
        searchInput.focus();
        if (cursorStart !== null && cursorEnd !== null) {
          searchInput.setSelectionRange(cursorStart, cursorEnd);
        }
      }
    }

    if (
      renderedPage !== state.page &&
      typeof screen.animate === 'function' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: no-preference)').matches
    ) {
      screen.getAnimations().forEach((animation) => animation.cancel());
      screen.animate(
        [
          { opacity: 0.4, transform: 'translateY(4px)' },
          { opacity: 1, transform: 'translateY(0)' }
        ],
        { duration: 220, easing: 'ease-out' }
      );
    }

    renderedPage = state.page;
  }

  function showStatus(message) {
    const status = screen.querySelector('[role="status"]');
    if (!status) return;
    status.hidden = false;
    status.className = 'vibe-message';
    status.textContent = String(message ?? '');
  }

  function clearFormError(formEl) {
    const alertEl = formEl?.querySelector('.vibe-form-error[role="alert"]');
    if (!alertEl) return;
    alertEl.hidden = true;
    alertEl.textContent = '';
  }

  function showFormError(formEl, message, fieldName = null) {
    const text = String(message ?? '');
    showStatus(text);

    if (!formEl) return;
    const alertEl = formEl.querySelector('.vibe-form-error[role="alert"]');
    if (alertEl) {
      alertEl.hidden = false;
      alertEl.textContent = text;
      if (typeof alertEl.scrollIntoView === 'function') {
        alertEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }

    let targetInput = null;
    if (fieldName) {
      targetInput = formEl.querySelector(`[name="${fieldName}"]`);
    }
    if (!targetInput) {
      targetInput = Array.from(formEl.querySelectorAll('input[required], select[required], textarea[required]'))
        .find((el) => !String(el.value || '').trim()) || null;
    }
    if (targetInput && typeof targetInput.focus === 'function') {
      targetInput.focus();
    }
  }

  return { render, showStatus, clearFormError, showFormError };
}
