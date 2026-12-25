import { isAuthenticated } from '../../core/auth/rbac.js';
import { card, escapeHtml } from '../../core/utils/dom.js';

function renderSectionList(title, items) {
  if (!items.length) return '';
  return `<div class="vibe-activity-group">
    <h3>${escapeHtml(title)} (${items.length})</h3>
    <ul>${items.join('')}</ul>
  </div>`;
}

function formatPlanMeta(plan) {
  const parts = [];
  if (plan?.place) parts.push(escapeHtml(plan.place));
  if (plan?.date) {
    parts.push(plan.time ? `${escapeHtml(plan.date)} · ${escapeHtml(plan.time)}` : escapeHtml(plan.date));
  }
  return parts.length ? ` (${parts.join(', ')})` : '';
}

/**
 * HW 05 R5 & T5: Giriş yapan kullanıcıya yalnızca kendi oluşturduğu planları
 * (creatorId === actor.id), katıldığı plan/etkinlikleri (joined === true) ve
 * kaydettiği kampanyaları (saved === true) izole olarak gösteren kart.
 */
export function renderMyActivitySection(state) {
  const actor = state?.actor;
  if (!isAuthenticated(actor) || !actor?.id) return '';

  const plans = Array.isArray(state?.plans) ? state.plans : [];
  const events = Array.isArray(state?.events) ? state.events : [];
  const offers = Array.isArray(state?.offers) ? state.offers : [];

  const createdPlans = plans.filter((plan) => plan && plan.creatorId === actor.id);
  const joinedPlans = plans.filter(
    (plan) => plan && plan.joined === true && plan.creatorId !== actor.id
  );
  const joinedEvents = events.filter((event) => event && event.joined === true);
  const savedOffers = offers.filter((offer) => offer && offer.saved === true);

  const createdPlanItems = createdPlans.map(
    (plan) => `<li><strong>Oluşturduğum plan:</strong> ${escapeHtml(plan.title)}${formatPlanMeta(plan)}</li>`
  );
  const joinedPlanItems = joinedPlans.map(
    (plan) => `<li><strong>Katıldığım plan:</strong> ${escapeHtml(plan.title)}${formatPlanMeta(plan)}</li>`
  );
  const joinedEventItems = joinedEvents.map((event) => {
    const clubText = event.club ? ` (${escapeHtml(event.club)})` : '';
    return `<li><strong>Katıldığım etkinlik:</strong> ${escapeHtml(event.title)}${clubText}</li>`;
  });
  const savedOfferItems = savedOffers.map((offer) => {
    const detailText = offer.detail ? ` — ${escapeHtml(offer.detail)}` : '';
    return `<li><strong>Kaydettiğim kampanya:</strong> ${escapeHtml(offer.title)}${detailText}</li>`;
  });

  const totalCount =
    createdPlanItems.length +
    joinedPlanItems.length +
    joinedEventItems.length +
    savedOfferItems.length;

  const accountLabel = actor.displayName && actor.email
    ? `${actor.displayName} (${actor.email})`
    : actor.email || actor.displayName;

  const bodyHtml = totalCount
    ? [
      renderSectionList('Oluşturduğum Planlar', createdPlanItems),
      renderSectionList('Katıldığım Planlar', joinedPlanItems),
      renderSectionList('Katıldığım Etkinlikler', joinedEventItems),
      renderSectionList('Kaydettiğim Kampanyalar', savedOfferItems)
    ].join('')
    : '<p>Henüz kişisel kaydın yok. Plan oluşturduğunda, plana/etkinliğe katıldığında veya kampanya kaydettiğinde yalnızca senin hesabında burada listelenir.</p>';

  return card(`
    <h2>Kişisel Verilerim (Sadece Bana Özel)</h2>
    <p class="vibe-meta">Hesap: ${escapeHtml(accountLabel)} · Toplam kişisel kayıt: ${totalCount}</p>
    ${bodyHtml}
  `);
}
