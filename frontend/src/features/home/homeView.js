import { escapeHtml } from '../../core/utils/dom.js';
import { renderPlanCard } from '../plans/plansView.js';
import { renderEventCard } from '../events/eventsView.js';
import { renderOfferCard } from '../offers/offersView.js';

export function renderHomeView(state) {
  const topPulse = state.pulse[0];
  const heroSubtitle = topPulse
    ? `${escapeHtml(topPulse.place)} · ${escapeHtml(topPulse.note)}`
    : 'Kampüsten en güncel durumları keşfet.';

  const featuredEvent = state.events.find((e) => e.featured) || state.events[0] || null;
  const topOffer = state.offers[0] || null;

  return `<div class="vibe-hero">
      <span class="vibe-kicker">Kampüs Nabzı</span>
      <h1>Şu an kampüste</h1>
      <p>${heroSubtitle}</p>
      <button type="button" class="vibe-action" data-page="pulse">Nabzı gör →</button>
    </div>
    <div class="vibe-row">
      <h2>Yeterli Kişi Olursa</h2>
      <button type="button" class="vibe-secondary" data-page="plans">Tüm planlar</button>
    </div>
    ${state.plans.length ? renderPlanCard(state.plans[0], state, false) : '<p class="vibe-meta">Henüz aktif plan yok.</p>'}
    <div class="vibe-row">
      <h2>Etkinlikler</h2>
      <button type="button" class="vibe-secondary" data-page="events">Tüm etkinlikler</button>
    </div>
    ${featuredEvent ? renderEventCard(featuredEvent, state.actor) : '<p class="vibe-meta">Henüz etkinlik yok.</p>'}
    <div class="vibe-row">
      <h2>Kampanyalar</h2>
      <button type="button" class="vibe-secondary" data-page="offers">Tüm kampanyalar</button>
    </div>
    ${topOffer ? renderOfferCard(topOffer, state) : '<p class="vibe-meta">Henüz kampanya yok.</p>'}`;
}
