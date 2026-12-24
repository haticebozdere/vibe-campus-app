# VIBE Campus App — Final Project Demo Slides Outline

> **Team:** Team DART (Durmuş Yavuz Ceylan, Hatice Bozdere, Yusuf Berke Yılmaz, Furkan Egemen Piliç)  
> **Course:** SE 2001 – Software Engineering Concepts · Muğla Sıtkı Koçman University  
> **Target Duration:** 5 minutes (7 slides · ~40 seconds/slide)  
> **Rehearsal Checkpoint:** January 4, 2027 · **Demo Day:** January 8, 2027 (DevOps Lab)  

---

## Slide 1 — Title & Team (0:00 – 0:25)
- **Title:** VIBE — *Verified Information Bulletin for Events*
- **Tagline:** One verified campus hub for plans, live pulse, lost & found, club events, and student offers.
- **Team DART:** Durmuş Yavuz Ceylan · Hatice Bozdere · Yusuf Berke Yılmaz · Furkan Egemen Piliç
- **Live URL:** `https://vibe-campus-app.vercel.app`

---

## Slide 2 — Problem & HW 03 Personas (0:25 – 1:05)
- **Problem:** Campus information is scattered across ad-hoc WhatsApp groups, Instagram stories, and bulletin boards — students miss events, duplicate meetups, and cannot verify crowding or offers.
- **Target Personas (from HW 03):**
  1. **Campus Attendee & Information Consumer** (Student looking for spontaneous study/sports plans, live library status, verified club events, and local discounts).
  2. **Event Organizer & Bulletin Publisher** (Student club representative publishing verified schedules, tracking RSVP counts, and letting students sync events to their calendar).
  3. **Campus-Area Business / App Owner** (Local cafe offering student discounts after admin verification).

---

## Slide 3 — Solution & Architecture (1:05 – 1:45)
- **Stack:** Responsive Web (Vite + Vanilla ES Modules, zero UI framework) → **Vercel** · **Supabase** (PostgreSQL + RLS + Google OAuth 2.0 / OIDC PKCE).
- **Clean Layered Frontend:** `views → services → StorageAdapter` (supports both live Supabase and isolated `vibe_demo_*` fallback).
- **Security by Default:** No plaintext passwords in UI/repo, server-side JWT verification, `#hash` Auth Gate, PostgreSQL RLS (`auth.uid() = user_id`), and `escapeHtml()` everywhere.

---

## Slide 4 — HW 04 Core Scenarios Delivered (1:45 – 2:35)
- **Plans (`#plans`):** Create, edit, delete own plans; join/leave with live capacity & expiration pruning.
- **Campus Pulse (`#pulse`):** Live crowding/status reports with category filters and verification votes.
- **Lost & Found (`#lost-found`):** Filterable lost/found listings with owner-only deletion.
- **Club Events (`#events` · HW 04 S3.1 & S3.3):**
  - Schedule metadata saved by organizers (**S3.1**).
  - Live RSVP **`participantCount`** displayed per event (**S3.3**).
  - **One-Click Native Calendar Sync (`.ics`):** Zero-dependency RFC 5545 download directly from approved event cards.
- **Local Offers (`#offers`):** Admin-approved businesses publish student offers; students bookmark favorites.

---

## Slide 5 — Federated Identity & Data Isolation (HW 05) (2:35 – 3:15)
- **Provider:** Google OAuth 2.0 / OIDC via Supabase Auth (**PKCE** + `prompt: 'select_account'`).
- **Immutable Mapping:** `auth.users.id` UUID ↔ `public.profiles` trigger (`on_auth_user_created`).
- **Strict Isolation (T1–T5):**
  - Cancelled logins clean URL & show clear feedback (T3).
  - Logout clears state & locks every `#hash` route behind `#login` (T4).
  - *Kişisel Verilerim* card + `user_interactions` RLS guarantees Account A and Account B never see each other's personal data (T5).

---

## Slide 6 — Live Demo Script (3:15 – 4:15)
1. **Sign-In:** Open `https://vibe-campus-app.vercel.app` → click **Sign in with Google** → land on `#home`.
2. **Core Loop:** Join a campus plan on `#plans` and vote on a `#pulse` update.
3. **Club Events + `.ics` Sync:** Open `#events` → note RSVP `participantCount` → click **Takvime Ekle (.ics)** to download an RFC 5545 calendar file.
4. **Isolation & Gate:** Open `#account` → verify *Kişisel Verilerim* → sign out → try navigating to `#plans` (blocked back to `#login`).

---

## Slide 7 — Honest Scope: Not Completed & Roadmap (4:15 – 4:45)
- **Completed:** Modular responsive web app, Google OAuth 2.0/OIDC PKCE + RLS, Plans, Pulse, Lost & Found, Club Events with schedule + RSVP count + one-click `.ics` export, Local Offers, automated `node --test` suite.
- **Not Completed (Explicitly Out of Scope for v1):**
  - **HW 04 S6 — Moderation Queue:** Dedicated admin flagging/review workflow for reported posts and spam triage.
  - **Two-Way Calendar Sync:** Currently one-way RFC 5545 `.ics` export only (no automatic Google Calendar API push/update sync).
  - **Push Notifications:** Real-time browser/mobile push alerts for plan confirmations or event changes.
- **Next Steps:** Complete moderation queue, add automated E2E Playwright checks, and explore optional two-way Google Calendar API integration.

---

## Slide 8 — Q&A & Links (4:45 – 5:00)
- **Live App:** `https://vibe-campus-app.vercel.app`
- **Repository:** `https://github.com/haticebozdere/vibe-campus-website`
- **Thank you — Team DART (Questions?)**
