import { PERMISSIONS, ROLES, can, isAuthenticated } from '../../core/auth/rbac.js';
import {
  actionButton,
  card,
  escapeHtml,
  field,
  formCard,
  pageButton
} from '../../core/utils/dom.js';

export function renderOfferCard(item, state) {
  const publisher = state.businesses.find((b) => b.id === item.businessId);
  const publisherName = publisher?.name || 'Kampüs İşletmesi';

  const saveBtn = actionButton(
    state.actor,
    item.saved ? 'Kaydı kaldır' : 'Kampanyayı kaydet',
    'business-offer',
    item.id,
    true,
    PERMISSIONS.OFFER_SAVE,
    item
  );
  const editBtn = actionButton(
    state.actor,
    'Kampanyayı düzenle',
    'edit-offer',
    item.id,
    true,
    PERMISSIONS.OFFER_EDIT_OWN,
    item
  );

  return card(`<p class="vibe-meta">${escapeHtml(publisherName)} · İşletme hesabı</p>
    <h3>${escapeHtml(item.title)}</h3>
    <p>${escapeHtml(item.detail)}</p>
    <div>${saveBtn}${editBtn}</div>`);
}

function renderCampaignForm(state) {
  const currentBiz = state.businesses.find((b) => b.id === state.actor?.businessId);
  const item = state.editingOfferId
    ? state.offers.find((offer) => offer.id === state.editingOfferId) || null
    : null;

  return formCard(
    'offer',
    `<div class="vibe-row">
      <p>${escapeHtml(currentBiz?.name || state.actor?.displayName || '')} adına</p>
      <button type="button" class="vibe-close-btn" data-close-form aria-label="Formu kapat">✕</button>
    </div>`
    + field('Kampanya başlığı', 'title', `maxlength="60" value="${escapeHtml(item?.title || '')}"`)
    + field('Koşullar ve son tarih', 'detail', `maxlength="140" value="${escapeHtml(item?.detail || '')}"`),
    item ? 'Değişiklikleri kaydet' : 'Kampanyayı paylaş'
  );
}

export function renderOffersView(state) {
  const canCreate = can(state.actor, PERMISSIONS.OFFER_CREATE);
  const headerControl = canCreate
    ? actionButton(state.actor, 'Kampanya oluştur', 'open-offer', '', false, PERMISSIONS.OFFER_CREATE)
    : state.actor?.role === ROLES.BUSINESS
      ? 'Yayın için uygulama sahibinin onayı bekleniyor.'
      : !isAuthenticated(state.actor)
        ? pageButton('business-login', 'İşletme girişi')
        : '';

  return `<h1>Kampanyalar</h1>
    <div>${headerControl}</div>
    ${canCreate && state.form === 'offer' ? renderCampaignForm(state) : ''}
    ${state.offers.length
      ? state.offers.map((item) => renderOfferCard(item, state)).join('')
      : '<p class="vibe-meta">Henüz aktif kampanya yok.</p>'}`;
}
