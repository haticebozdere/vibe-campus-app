import { PERMISSIONS, ROLES, can } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

const FILTERS = [
  ['all', 'Tümü'],
  ['lost', 'Kayıp'],
  ['found', 'Bulundu']
];

export function renderLostItemCard(item, actor) {
  const deleteAction = actionButton(
    actor, 'İlanı sil', 'delete-lost-found', item.id, true, PERMISSIONS.LOST_FOUND_DELETE_OWN, item
  );
  return card(`<div class="vibe-row"><h3>${escapeHtml(item.title)}</h3><span class="vibe-tag">${item.kind === 'lost' ? 'Kayıp' : 'Bulundu'}</span></div>
    <p class="vibe-meta">${escapeHtml(item.location)}</p>
    <p>${escapeHtml(item.detail)}</p>${deleteAction}`);
}

export function renderLostFoundView(state) {
  const filter = state.lostFoundFilter || 'all';
  const items = state.lostItems.filter((item) => filter === 'all' || item.kind === filter);
  const isFormOpen = state.form === 'lost-found';
  const filters = FILTERS.map(([value, label]) =>
    `<button type="button" class="${filter === value ? 'vibe-action' : 'vibe-secondary'}" data-lost-found-filter="${value}" aria-pressed="${filter === value}">${label}</button>`
  ).join('');
  const canCreate = can(state.actor, PERMISSIONS.LOST_FOUND_CREATE);
  const headerAction = state.form === 'lost-found' || state.actor?.role === ROLES.BUSINESS
    ? ''
    : canCreate
      ? actionButton(state.actor, 'İlan ekle', 'open-lost-found', '', false, PERMISSIONS.LOST_FOUND_CREATE)
      : '<button type="button" class="vibe-secondary" data-page="account">İlan vermek için giriş yap</button>';

  return `<div class="vibe-row"><h1>Kayıp Eşya</h1>${headerAction}</div>
    ${state.form === 'lost-found' && canCreate
      ? formCard(
          'lost-found',
          '<label>İlan türü<select name="kind" required><option value="lost">Eşyamı kaybettim</option><option value="found">Eşya buldum</option></select></label>'
          + field('Eşya adı', 'title', 'maxlength="60"')
          + field('Kaybolduğu veya bulunduğu yer', 'location', 'maxlength="80"')
          + field('Tarih ve kısa açıklama', 'detail', 'maxlength="140"'),
          'İlanı paylaş'
        )
      : ''}
    ${isFormOpen && canCreate ? '' : `
      <div class="vibe-filter-bar">
        <div class="vibe-filter-scroll" role="group" aria-label="İlan türüne göre filtrele">${filters}</div>
      </div>
      ${items.length
        ? items.map((item) => renderLostItemCard(item, state.actor)).join('')
        : '<p class="vibe-meta">Bu filtreye uygun ilan bulunmuyor.</p>'}
    `}`;
}
