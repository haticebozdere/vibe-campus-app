import { can, isAuthenticated } from '../auth/rbac.js';

export const CATEGORY_ICONS = {
  Spor: `<svg class="vibe-cat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 3a14.5 14.5 0 0 0 0 18M3 12a14.5 14.5 0 0 0 18 0"/></svg>`,
  Ders: `<svg class="vibe-cat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 18h16v2a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-2Z"/><path d="M5 13h14v5H5v-5Z"/><path d="M4 8h16v5H4V8Z"/></svg>`,
  Sosyal: `<svg class="vibe-cat-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V8Z"/><path d="M6 2v2m4-2v2m4-2v2"/></svg>`
};

export const SEARCH_ICON = `<svg class="vibe-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;

const ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ESCAPE_MAP[char]);
}

export function card(content) {
  return `<article class="vibe-card">${content}</article>`;
}

export function field(label, name, attributes = '') {
  return `<label>${label}<input name="${name}" required ${attributes}></label>`;
}

export function formCard(type, fieldsHtml, submitLabel) {
  return card(
    `<form data-form="${escapeHtml(type)}" novalidate>`
    + fieldsHtml
    + '<div class="vibe-form-error" role="alert" hidden></div>'
    + `<div><button class="vibe-action" type="submit">${escapeHtml(submitLabel)}</button></div>`
    + '</form>'
  );
}

export function pageButton(page, label) {
  return `<button type="button" class="vibe-secondary" data-page="${escapeHtml(page)}">${escapeHtml(label)}</button>`;
}

/**
 * RBAC kontrollü aksiyon butonu üretir.
 * `permission` verildiğinde `can(actor, permission, resource)` false ise boş dize döner.
 */
export function actionButton(
  actor,
  label,
  name,
  targetId = '',
  secondary = false,
  permission = null,
  resource = null
) {
  if (!isAuthenticated(actor)) return '';
  if (permission && !can(actor, permission, resource)) return '';
  const joinAttr = label.endsWith('katıl') ? ' data-join' : '';
  const idAttr = targetId !== '' && targetId !== undefined && targetId !== null
    ? ` data-id="${escapeHtml(targetId)}"`
    : '';
  return `<button type="button" class="${secondary ? 'vibe-secondary' : 'vibe-action'}" data-action="${escapeHtml(name)}"${idAttr}${joinAttr}>${escapeHtml(label)}</button>`;
}
