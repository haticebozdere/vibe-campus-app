import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';

import { assertValidAdapter } from './adapters/storageAdapter.interface.js';
import { createLocalStorageAdapter } from './adapters/localStorageAdapter.js';
import { createSupabaseAdapter } from './adapters/supabaseAdapter.js';
import { createVibeSupabaseClient, isSupabaseConfigured } from './adapters/supabaseClient.js';
import { createStore } from './core/store.js';
import { createRouter } from './core/router.js';
import { PERMISSIONS, ROLES, can, createGuestActor, isAuthenticated } from './core/auth/rbac.js';

import { createPlanService } from './services/planService.js';
import { createPulseService } from './services/pulseService.js';
import { createLostFoundService } from './services/lostFoundService.js';
import { createEventService } from './services/eventService.js';
import { createOfferService } from './services/offerService.js';
import { createAuthService } from './services/authService.js';

import { renderHomeView } from './features/home/homeView.js';
import { renderPlansView } from './features/plans/plansView.js';
import { FORM_PRESETS, renderPulseView, renderPulseListHtml, renderStudySpotResultHtml } from './features/pulse/pulseView.js';
import { renderLostFoundView } from './features/lost-found/lostFoundView.js';
import { renderEventsView } from './features/events/eventsView.js';
import { renderOffersView } from './features/offers/offersView.js';
import {
  renderAccountView,
  renderAdminLoginView,
  renderBusinessApplyView,
  renderBusinessLoginView
} from './features/auth/accountView.js';

const OPEN_FORM_PERMISSION_MAP = Object.freeze({
  plan: PERMISSIONS.PLAN_CREATE,
  pulse: PERMISSIONS.PULSE_CREATE,
  'lost-found': PERMISSIONS.LOST_FOUND_CREATE,
  event: PERMISSIONS.EVENT_PUBLISH_CLUB,
  offer: PERMISSIONS.OFFER_CREATE
});

const PROTECTED_PAGES = new Set(['home', 'plans', 'pulse', 'lost-found', 'events', 'offers', 'account']);
const LOGIN_PAGES = new Set(['account', 'business-login', 'business-apply', 'admin-login']);
const GATE_MESSAGE = 'Bu sayfayÃ„Â± gÃƒÂ¶rÃƒÂ¼ntÃƒÂ¼lemek iÃƒÂ§in lÃƒÂ¼tfen giriÃ…Å¸ yapÃ„Â±n.';

function pageFromHash(hash) {
  const page = hash.slice(1);
  return PROTECTED_PAGES.has(page) ? page : page === 'login' ? 'account' : 'home';
}

async function bootstrap() {
  const root = document.getElementById('vibe-preview');
  const screen = root?.querySelector('#vibe-screen');
  const accountEl = root?.querySelector('#vibe-account-name');
  if (!root || !screen || !accountEl) return;

  const redirectLocation = {
    search: window.location.search,
    hash: window.location.hash,
    pathname: window.location.pathname
  };
  const env = import.meta.env;
  const configured = isSupabaseConfigured(env);
  const supabase = configured ? createVibeSupabaseClient({ env }) : null;
  const adapter = assertValidAdapter(configured ? createSupabaseAdapter({ supabase }) : createLocalStorageAdapter());
  const services = {
    plans: createPlanService(adapter),
    pulse: createPulseService(adapter),
    lostFound: createLostFoundService(adapter),
    events: createEventService(adapter),
    offers: createOfferService(adapter),
    auth: createAuthService(adapter)
  };

  const store = createStore({ page: 'account' });
  const viewRouter = createRouter({
    root,
    screen,
    accountEl,
    pages: {
      home: renderHomeView,
      plans: renderPlansView,
      pulse: renderPulseView,
      'lost-found': renderLostFoundView,
      events: renderEventsView,
      offers: renderOffersView,
      account: renderAccountView,
      'business-login': renderBusinessLoginView,
      'business-apply': renderBusinessApplyView,
      'admin-login': renderAdminLoginView
    }
  });

  let syncVersion = 0;

  function clearPrivateData(actor = createGuestActor()) {
    store.closeForms();
    store.patch({
      actor, loadWarning: '',
      plans: [], pulse: [], lostItems: [], events: [], offers: [], businesses: [],
      studentExtraPermissions: [], openParticipants: {}, planSearch: '', planSearchOpen: false,
      planFilter: 'TÃƒÂ¼mÃƒÂ¼'
    });
  }

  function setPage(page, message = '') {
    const loggedIn = isAuthenticated(store.getState().actor);
    if (!loggedIn && !LOGIN_PAGES.has(page)) {
      page = 'account';
      message = GATE_MESSAGE;
    }
    if (loggedIn && !PROTECTED_PAGES.has(page)) page = 'account';
    store.closeForms();
    store.patch({ page });
    router.render(store.getState(), message);
  }

  const router = {
    ...viewRouter,
    render(state, message = '') {
      const loggedIn = isAuthenticated(state.actor);
      if (!loggedIn && !LOGIN_PAGES.has(state.page)) {
        state = store.patch({ page: 'account' });
        message ||= GATE_MESSAGE;
      }
      const hash = loggedIn ? '#' + state.page : '#login';
      if (window.location.hash !== hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search + hash);
      }
      viewRouter.render(state, message || state.loadWarning);
    }
  };

  async function syncAllData() {
    const version = ++syncVersion;
    const actor = await services.auth.getCurrentUser();
    if (version !== syncVersion) return store.getState();
    if (!isAuthenticated(actor)) {
      clearPrivateData(actor);
      if (!LOGIN_PAGES.has(store.getState().page)) store.patch({ page: 'account' });
      return store.getState();
    }

    if (store.getState().actor?.id !== actor.id) clearPrivateData(actor);
    const results = await Promise.allSettled([
      services.plans.pruneExpired(),
      services.pulse.list(),
      services.lostFound.list(),
      services.events.list(),
      services.offers.list(),
      services.auth.listBusinesses(),
      String(actor.authProvider || '').startsWith('demo_')
        ? services.auth.getUserExtraPermissions()
        : Promise.resolve([])
    ]);

    if (version !== syncVersion) return store.getState();
    const fields = ['plans', 'pulse', 'lostItems', 'events', 'offers', 'businesses', 'studentExtraPermissions'];
    const labels = ['Planlar', 'Nabız', 'Kayıp Eşya', 'Etkinlikler', 'Kampanyalar', 'İşletmeler', 'Yetkiler'];
    const failed = [];
    const data = {};
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') data[fields[index]] = result.value;
      else {
        const reason = String(result.reason?.message || '');
        const detail = /schema cache|does not exist/i.test(reason) ? 'tablo veya sütun bulunamadı'
          : /permission denied|row-level security/i.test(reason) ? 'erişim izni yok'
          : /fetch|network/i.test(reason) ? 'bağlantı hatası' : 'sorgu hatası';
        failed.push(`${labels[index]} (${detail})`);
      }
    });
    const state = store.patch({
      actor, ...data,
      loadWarning: failed.length ? `Yüklenemeyen bölümler: ${failed.join(', ')}. Sayfayı yenileyip tekrar dene.` : ''
    });

    if (state.actor?.role !== ROLES.STUDENT && state.planFilter === 'KatÃ„Â±ldÃ„Â±klarÃ„Â±m') {
      store.patch({ planFilter: 'TÃƒÂ¼mÃƒÂ¼' });
    }
    return store.getState();
  }

  async function refreshAndRender(message = '') {
    await syncAllData();
    router.render(store.getState(), message);
  }

  async function runGuarded(taskFn, { triggerEl = null, formEl = null } = {}) {
    if (store.getState().isBusy) return;
    store.patch({ isBusy: true });
    if (triggerEl && 'disabled' in triggerEl) {
      triggerEl.disabled = true;
    }
    try {
      await taskFn();
    } catch (error) {
      const msg = error instanceof Error && error.message
        ? error.message
        : 'Ã„Â°Ã…Å¸lem sÃ„Â±rasÃ„Â±nda beklenmeyen bir hata oluÃ…Å¸tu.';
      const fieldName = error && typeof error === 'object' && 'field' in error ? error.field : null;
      if (formEl) {
        router.showFormError(formEl, msg, fieldName);
      } else {
        router.render(store.getState(), msg);
      }
    } finally {
      store.patch({ isBusy: false });
      if (triggerEl && triggerEl.isConnected && 'disabled' in triggerEl) {
        triggerEl.disabled = false;
      }
    }
  }

  function patchPulseUi(patch) {
    store.patch({ pulseUi: { ...store.getState().pulseUi, ...patch } });
  }

  function renderPulseSection(id, renderSection) {
    const section = screen.querySelector(id);
    if (section) section.innerHTML = renderSection(store.getState());
  }

  root.addEventListener('change', (event) => {
    const { id, value } = event.target;
    if (id === 'vibe-study-spot-select') {
      patchPulseUi({ selectedSpot: value });
      renderPulseSection('#vibe-study-spot-result', renderStudySpotResultHtml);
    }
    if (id === 'vibe-form-place-dropdown') {
      const place = value === '__custom__' ? '' : value;
      patchPulseUi({ formPlace: place });
      const input = screen.querySelector('#vibe-form-place-input');
      if (input) {
        input.value = place;
        if (!place) input.focus();
      }
    }
    if (id === 'vibe-form-status-dropdown') patchPulseUi({ formStatus: value });
  });

  root.addEventListener('input', (event) => {
    const { id, value } = event.target;
    if (id === 'vibe-pulse-search') {
      patchPulseUi({ query: value });
      renderPulseSection('#vibe-pulse-list', renderPulseListHtml);
    }
    if (id === 'vibe-form-place-input') patchPulseUi({ formPlace: value });
    if (id === 'vibe-form-note-input') patchPulseUi({ formNote: value });
    if (event.target.id === 'vibe-plan-search') {
      store.patch({ planSearch: event.target.value });
      router.render(store.getState());
    }
  });

  root.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.hasAttribute('data-close-form')) {
      store.closeForms();
      router.render(store.getState());
      return;
    }

    if (button.dataset.page) {
      setPage(button.dataset.page);
      return;
    }

    if (button.dataset.pulseFilter) {
      patchPulseUi({ filter: button.dataset.pulseFilter });
      router.render(store.getState());
      return;
    }

    if (button.dataset.formCat) {
      const category = button.dataset.formCat;
      const preset = FORM_PRESETS[category];
      if (preset) {
        patchPulseUi({
          formCategory: category,
          formPlace: preset.places[0],
          formStatus: preset.statuses[0],
          formNote: ''
        });
        router.render(store.getState());
      }
      return;
    }

    if (button.dataset.quickNote) {
      patchPulseUi({ formNote: button.dataset.quickNote });
      const input = screen.querySelector('#vibe-form-note-input');
      if (input) {
        input.value = button.dataset.quickNote;
        input.focus();
      }
      return;
    }

    if (button.dataset.lostFoundFilter) {
      store.patch({ lostFoundFilter: button.dataset.lostFoundFilter });
      router.render(store.getState());
      screen.querySelector('[data-lost-found-filter][aria-pressed="true"]')?.focus();
      return;
    }

    if (button.dataset.filter) {
      store.patch({ planFilter: button.dataset.filter });
      router.render(store.getState());
      return;
    }

    if (button.hasAttribute('data-toggle-search')) {
      const nextOpen = !store.getState().planSearchOpen;
      store.patch({
        planSearchOpen: nextOpen,
        planSearch: nextOpen ? store.getState().planSearch : ''
      });
      router.render(store.getState());
      if (nextOpen) screen.querySelector('#vibe-plan-search')?.focus();
      return;
    }

    if (button.dataset.toggleParticipants !== undefined) {
      store.toggleParticipants(button.dataset.toggleParticipants);
      router.render(store.getState());
      return;
    }

    const actionName = button.dataset.action;
    if (!actionName) return;
    const targetId = button.dataset.id || '';

    runGuarded(async () => {
      const state = store.getState();

      if (actionName === 'login-google') {
        if (!isAuthenticated(state.actor)) await services.auth.loginWithGoogle();
        return;
      }

      if (actionName === 'logout') {
        if (!isAuthenticated(state.actor)) return;
        await services.auth.logout();
        ++syncVersion;
        clearPrivateData();
        store.patch({ page: 'account' });
        router.render(store.getState());
        return;
      }

      if (!isAuthenticated(state.actor)) return;

      if (actionName === 'approve-business') {
        const res = await services.auth.toggleBusinessApproval(targetId, state.actor);
        await refreshAndRender(res.message);
        return;
      }

      if (actionName === 'grant-event') {
        const res = await services.auth.toggleEventPermission(state.actor, targetId || undefined);
        await refreshAndRender(res.message);
        return;
      }

      if (actionName === 'edit-offer') {
        const target = state.offers.find((o) => o.id === targetId);
        if (!target || !can(state.actor, PERMISSIONS.OFFER_EDIT_OWN, target)) return;
        store.patch({ editingOfferId: target.id, form: 'offer', page: 'offers' });
        router.render(store.getState());
        screen.querySelector('form input')?.focus();
        return;
      }

      if (actionName.startsWith('open-')) {
        const type = actionName.slice(5);
        const requiredPerm = OPEN_FORM_PERMISSION_MAP[type];
        if (!requiredPerm || !can(state.actor, requiredPerm)) return;
        if (state.form === type && !state.editingPlanId && !state.editingOfferId) {
          store.closeForms();
          router.render(store.getState());
          return;
        }
        store.patch({ editingPlanId: null, editingOfferId: null, form: type });
        router.render(store.getState());
        screen.querySelector('form input, form select')?.focus();
        return;
      }

      if (actionName === 'edit-plan') {
        const target = state.plans.find((p) => p.id === targetId);
        if (!target || !can(state.actor, PERMISSIONS.PLAN_EDIT_OWN, target)) return;
        store.patch({ editingPlanId: target.id, form: 'plan', page: 'plans' });
        router.render(store.getState());
        screen.querySelector('form input')?.focus();
        return;
      }

      if (actionName === 'plan') {
        const res = await services.plans.toggleJoin(targetId, state.actor);
        await refreshAndRender(res.message);
        return;
      }

      if (actionName === 'delete-plan') {
        await services.plans.remove(targetId, state.actor);
        if (state.editingPlanId === targetId) {
          store.closeForms();
        }
        await refreshAndRender('Plan silindi.');
        return;
      }

      if (actionName === 'delete-lost-found') {
        await services.lostFound.remove(targetId, state.actor);
        await refreshAndRender('Ã„Â°lan silindi.');
        return;
      }

      if (actionName === 'vote') {
        const res = await services.pulse.toggleVote(targetId, state.actor);
        await refreshAndRender(res.message);
        return;
      }

      if (actionName === 'event') {
        const res = await services.events.toggleJoin(targetId, state.actor);
        await refreshAndRender(res.message);
        return;
      }

      if (actionName === 'business-offer') {
        const res = await services.offers.toggleSave(targetId, state.actor);
        await refreshAndRender(res.message);
      }
    }, { triggerEl: button });
  });

  root.addEventListener('submit', (event) => {
    event.preventDefault();
    const formEl = event.target;
    const type = formEl?.dataset?.form;
    if (!type) return;

    router.clearFormError(formEl);
    const submitBtn = formEl.querySelector('button[type="submit"]');

    runGuarded(async () => {
      const state = store.getState();

      if (type === 'business-apply' || type === 'business-login') {
        if (isAuthenticated(state.actor) || state.page !== type) return;
        const fields = new FormData(formEl);
        if (type === 'business-apply') {
          const res = await services.auth.applyBusiness({
            name: fields.get('name'),
            location: fields.get('location'),
            email: fields.get('email'),
            password: fields.get('password')
          });
          store.patch({ page: res.approved ? 'offers' : 'account' });
          await refreshAndRender(res.message);
        } else {
          const res = await services.auth.loginBusiness(fields.get('email'), fields.get('password'));
          store.patch({ page: res.approved ? 'offers' : 'account' });
          await refreshAndRender(res.message);
        }
        return;
      }

      if (type === 'login') {
        if (isAuthenticated(state.actor) || !['account', 'admin-login'].includes(state.page)) return;
        const fields = new FormData(formEl);
        if (state.page === 'admin-login') {
          const res = await services.auth.loginAdmin(fields.get('identity'), fields.get('password'));
          store.patch({ page: 'account' });
          await refreshAndRender(res.message);
        } else {
          const res = await services.auth.loginStudent(fields.get('identity'), fields.get('email'));
          store.patch({ page: 'home' });
          await refreshAndRender(res.message);
        }
        return;
      }

      if (!isAuthenticated(state.actor) || type !== state.form) return;

      const data = Object.fromEntries(
        Array.from(new FormData(formEl), ([key, value]) => [key, String(value).trim()])
      );
      const requiredKeys = Object.keys(data).filter((key) => key !== 'description' && !(type === 'pulse' && key === 'note'));
      const missingKey = requiredKeys.find((key) => !data[key]);
      if (missingKey) {
        router.showFormError(formEl, 'Zorunlu alanlarÃ„Â± doldur.', missingKey);
        return;
      }

      if (type === 'plan') {
        if (state.editingPlanId) {
          await services.plans.update(state.editingPlanId, data, state.actor);
          store.closeForms();
          await refreshAndRender('Plan gÃƒÂ¼ncellendi.');
        } else {
          await services.plans.create(data, state.actor);
          store.closeForms();
          await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        }
        return;
      }

      if (type === 'pulse') {
        await services.pulse.create(data, state.actor);
        patchPulseUi({ formNote: '', filter: 'TÃƒÂ¼mÃƒÂ¼', query: '' });
        store.closeForms();
        await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        return;
      }

      if (type === 'lost-found') {
        await services.lostFound.create(data, state.actor);
        store.closeForms();
        store.patch({ lostFoundFilter: data.kind });
        await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        return;
      }

      if (type === 'event') {
        await services.events.createClubEvent(data, state.actor);
        store.closeForms();
        await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        return;
      }

      if (type === 'offer') {
        if (state.editingOfferId) {
          await services.offers.update(state.editingOfferId, data, state.actor);
          store.closeForms();
          await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        } else {
          await services.offers.create(data, state.actor);
          store.closeForms();
          await refreshAndRender('PaylaÃ…Å¸Ã„Â±ldÃ„Â±.');
        }
      }
    }, { triggerEl: submitBtn, formEl });
  });

  let redirectMessage = '';
  try {
    // Give the SDK time to exchange the PKCE code before cleaning the callback URL.
    if (supabase) await supabase.auth.getSession();
    const redirect = adapter.consumeOAuthRedirectResult?.(redirectLocation, window.history);
    redirectMessage = redirect?.message || '';
    const initialHash = window.location.hash;
    const actor = await services.auth.getCurrentUser();
    if (isAuthenticated(actor)) {
      clearPrivateData(actor);
      store.patch({ page: initialHash === '#login' ? 'home' : pageFromHash(initialHash) });
    } else if (!redirectMessage && initialHash && initialHash !== '#login') {
      redirectMessage = GATE_MESSAGE;
    }
    if (isAuthenticated(actor)) {
      try {
        await syncAllData();
      } catch (error) {
        const resource = error?.message?.match(/^Veriler yÃ¼klenemedi \(([a-z-]+)\)/)?.[1];
        redirectMessage = resource
          ? `Oturum aÃ§Ä±ldÄ± ancak ${resource} verileri yÃ¼klenemedi. SayfayÄ± yenileyip tekrar dene.`
          : 'Oturum aÃ§Ä±ldÄ± ancak kampÃ¼s verileri yÃ¼klenemedi. SayfayÄ± yenileyip tekrar dene.';
      }
    }
    router.render(store.getState(), redirectMessage);
  } catch {
    clearPrivateData();
    store.patch({ page: 'account' });
    router.render(store.getState(), redirectMessage || 'Veriler yÃƒÂ¼klenirken bir sorun oluÃ…Å¸tu.');
  }

  window.addEventListener('hashchange', () => {
    const hash = window.location.hash;
    const requested = pageFromHash(hash);
    if (!isAuthenticated(store.getState().actor)) {
      setPage('account', hash === '#login' ? '' : GATE_MESSAGE);
      return;
    }
    setPage(requested);
  });

  adapter.onAuthStateChange?.((event, actor) => {
    if (event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED') return;
    // Supabase callbacks must finish before starting another auth request.
    setTimeout(async () => {
      if (event === 'SIGNED_OUT' && !actor) {
        if (!isAuthenticated(store.getState().actor)) return;
        ++syncVersion;
        clearPrivateData();
        store.patch({ page: 'account' });
        router.render(store.getState());
        return;
      }
      if (!actor || store.getState().actor?.id === actor.id) return;
      clearPrivateData(actor);
      store.patch({ page: 'home' });
      router.render(store.getState());
      try {
        await refreshAndRender();
      } catch {
        router.render(store.getState(), 'Veriler yÃƒÂ¼klenirken bir sorun oluÃ…Å¸tu.');
      }
    }, 0);
  });
}

bootstrap();
