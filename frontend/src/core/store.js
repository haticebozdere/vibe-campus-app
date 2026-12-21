import { createGuestActor } from './auth/rbac.js';

export function createStore(initial = {}) {
  const state = {
    page: 'home',
    form: null,
    editingPlanId: null,
    editingOfferId: null,
    planFilter: 'Tümü',
    planSearchOpen: false,
    planSearch: '',
    openParticipants: {},
    isBusy: false,
    actor: createGuestActor(),
    plans: [],
    pulse: [],
    pulseUi: {
      selectedSpot: 'Biblion',
      filter: 'Tümü',
      query: '',
      formCategory: 'Ders Çalışma Yeri',
      formPlace: 'Biblion',
      formStatus: 'Ders çalışmaya elverişli',
      formNote: ''
    },
    lostItems: [],
    lostFoundFilter: 'all',
    events: [],
    offers: [],
    businesses: [],
    studentExtraPermissions: [],
    ...initial
  };

  return {
    getState() {
      return state;
    },
    patch(partial) {
      Object.assign(state, partial);
      return state;
    },
    toggleParticipants(planId) {
      if (!planId) return;
      state.openParticipants[planId] = !state.openParticipants[planId];
    },
    closeForms() {
      state.form = null;
      state.editingPlanId = null;
      state.editingOfferId = null;
    }
  };
}
