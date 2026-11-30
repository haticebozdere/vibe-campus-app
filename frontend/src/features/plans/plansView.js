import { formatPlanDateTime, localDateStr } from '../../core/utils/date.js';
import { PERMISSIONS, ROLES, can } from '../../core/auth/rbac.js';
import {
  CATEGORY_ICONS,
  SEARCH_ICON,
  actionButton,
  card,
  escapeHtml,
  field,
  formCard
} from '../../core/utils/dom.js';

export function renderPlanCard(item, state, isPlansScreen = false) {
  const remaining = item.minimum - item.count;
  const confirmed = remaining <= 0;
  const isLastOne = isPlansScreen && remaining === 1;

  const status = confirmed
    ? 'Kesinleşti'
    : isLastOne
      ? 'Son 1 kişi'
      : `${remaining} kişi daha gerekiyor`;
  const tagClass = isLastOne ? 'vibe-tag-urgent' : 'vibe-tag';

  const updatedTag = item.updated ? '<span class="vibe-tag-muted">Güncellendi</span>' : '';
  const creatorName = item.creator || 'Kampüs Öğrencisi';
  const dtText = formatPlanDateTime(item.date, item.time);
  const locationText = dtText && item.place
    ? `${dtText} · ${escapeHtml(item.place)}`
    : escapeHtml(item.place || '');
  const catName = item.category || 'Genel';
  const catIcon = CATEGORY_ICONS[catName] || '';

  const ownerControls =
    actionButton(state.actor, 'Düzenle', 'edit-plan', item.id, true, PERMISSIONS.PLAN_EDIT_OWN, item)
    + actionButton(state.actor, 'Sil', 'delete-plan', item.id, true, PERMISSIONS.PLAN_DELETE_OWN, item);

  const joinBtn = confirmed && !item.joined
    ? '<span class="vibe-meta"><strong>Kontenjan doldu</strong></span>'
    : actionButton(
        state.actor,
        item.joined ? 'Plandan ayrıl' : 'Plana katıl',
        'plan',
        item.id,
        Boolean(item.joined),
        PERMISSIONS.PLAN_JOIN,
        item
      );

  const descHtml = item.description ? `<p class="vibe-desc">${escapeHtml(item.description)}</p>` : '';

  const list = Array.isArray(item.participants) ? item.participants : [];
  const isListOpen = Boolean(state.openParticipants[item.id]);
  const toggleListBtn = list.length > 0
    ? `<button type="button" class="vibe-link-btn" data-toggle-participants="${escapeHtml(item.id)}">${isListOpen ? 'Katılımcıları gizle' : 'Katılımcıları gör'}</button>`
    : '';
  const participantsPanel = isListOpen && list.length > 0
    ? `<div class="vibe-participants">${list.map((name) => `<span class="vibe-participant-chip">${escapeHtml(name)}</span>`).join('')}</div>`
    : '';

  const progressValue = Math.min(Math.max(0, item.count), item.minimum);

  return card(`
    <div class="vibe-row">
      <div class="vibe-row" style="gap:6px;">
        <h3>${escapeHtml(item.title)}</h3>
        ${updatedTag}
      </div>
      <span class="${tagClass}">${status}</span>
    </div>
    <p class="vibe-meta"><span class="vibe-cat-badge">${catIcon}#${escapeHtml(catName)}</span> · ${locationText}</p>
    <p class="vibe-meta">Oluşturan: <strong>${escapeHtml(creatorName)}</strong></p>
    ${descHtml}
    <progress class="vibe-meter" max="${item.minimum}" value="${progressValue}" aria-label="Katılımcı sayısı"></progress>
    <div class="vibe-row">
      <div class="vibe-row" style="gap:8px;">
        <span class="vibe-meta">${item.count} / ${item.minimum} kişi</span>
        ${toggleListBtn}
      </div>
      <div class="vibe-row" style="gap:6px;">${ownerControls}${joinBtn}</div>
    </div>
    ${participantsPanel}
  `);
}

function renderPlanForm(state) {
  const item = state.editingPlanId
    ? state.plans.find((plan) => plan.id === state.editingPlanId) || null
    : null;
  const cat = item?.category || 'Spor';
  const minDate = localDateStr(0);
  const minRequired = item ? Math.max(1, item.count) : 1;

  return formCard(
    'plan',
    `<div class="vibe-row">
      <p class="vibe-meta"><strong>${item ? 'Planı düzenle' : 'Yeni plan oluştur'}</strong></p>
      <button type="button" class="vibe-close-btn" data-close-form aria-label="Formu kapat">✕</button>
    </div>`
    + `<label>Kategori<select name="category" required>
        <option value="Spor"${cat === 'Spor' ? ' selected' : ''}>Spor</option>
        <option value="Ders"${cat === 'Ders' ? ' selected' : ''}>Ders</option>
        <option value="Sosyal"${cat === 'Sosyal' ? ' selected' : ''}>Sosyal</option>
        <option value="Diğer"${cat === 'Diğer' ? ' selected' : ''}>Diğer</option>
      </select></label>`
    + field('Plan adı', 'title', `maxlength="60" value="${escapeHtml(item?.title || '')}"`)
    + `<div class="vibe-form-grid">
        ${field('Etkinlik tarihi', 'date', `type="date" min="${minDate}" value="${escapeHtml(item?.date || minDate)}"`)}
        ${field('Etkinlik saati', 'time', `type="time" value="${escapeHtml(item?.time || '')}"`)}
      </div>`
    + field('Etkinliğin yapılacağı yer', 'place', `maxlength="60" value="${escapeHtml(item?.place || '')}"`)
    + field('Kaç kişi gerekiyor?', 'minimum', `type="number" min="${minRequired}" max="100" value="${item?.minimum || ''}"`)
    + `<label>Detaylı açıklama<textarea name="description" maxlength="250">${escapeHtml(item?.description || '')}</textarea></label>`,
    item ? 'Değişiklikleri kaydet' : 'Planı paylaş'
  );
}

export function renderPlansView(state) {
  const categories = ['Tümü', 'Spor', 'Ders', 'Sosyal', 'Diğer'];
  if (state.actor?.role === ROLES.STUDENT) categories.push('Katıldıklarım');

  const filterButtons = categories.map((cat) => {
    const icon = CATEGORY_ICONS[cat] || '';
    return `<button type="button" class="${state.planFilter === cat ? 'vibe-action' : 'vibe-secondary'}" data-filter="${escapeHtml(cat)}">${icon}${escapeHtml(cat)}</button>`;
  }).join('');

  const query = state.planSearch.trim().toLowerCase();
  const filteredPlans = state.plans.filter((item) => {
    const isCreator = Boolean(state.actor?.id && item.creatorId === state.actor.id);
    const matchesCat = state.planFilter === 'Tümü'
      ? true
      : state.planFilter === 'Katıldıklarım'
        ? Boolean(item.joined || isCreator)
        : item.category === state.planFilter;
    const dtLabel = formatPlanDateTime(item.date, item.time).toLowerCase();
    const matchesSearch = !query ||
      item.title.toLowerCase().includes(query) ||
      (item.place && item.place.toLowerCase().includes(query)) ||
      dtLabel.includes(query) ||
      (item.description && item.description.toLowerCase().includes(query));
    return matchesCat && matchesSearch;
  });

  const canOpenPlanForm = state.editingPlanId
    ? can(state.actor, PERMISSIONS.PLAN_EDIT_OWN, state.plans.find((p) => p.id === state.editingPlanId) || null)
    : can(state.actor, PERMISSIONS.PLAN_CREATE);

  return `<h1>Yeterli Kişi Olursa</h1><p>Hedef katılımcı sayısına ulaşıldığında plan kesinleşir.</p>
    <div class="vibe-filter-bar">
      <div class="vibe-filter-scroll">${filterButtons}</div>
      <button type="button" class="vibe-icon-btn ${state.planSearchOpen ? 'active' : ''}" data-toggle-search aria-label="Plan ara">${SEARCH_ICON}</button>
    </div>
    ${state.planSearchOpen ? `<input type="search" id="vibe-plan-search" placeholder="Plan, yer veya açıklama ara..." value="${escapeHtml(state.planSearch)}" aria-label="Plan ara">` : ''}
    <div>${actionButton(state.actor, 'Plan oluştur', 'open-plan', '', false, PERMISSIONS.PLAN_CREATE)}</div>
    ${state.form === 'plan' && canOpenPlanForm ? renderPlanForm(state) : ''}
    ${filteredPlans.length
      ? filteredPlans.map((item) => renderPlanCard(item, state, true)).join('')
      : '<p class="vibe-meta">Bu filtreye uygun plan bulunamadı.</p>'}`;
}
