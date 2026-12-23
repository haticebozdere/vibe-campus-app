<div align="center">
  <img src="frontend/public/favicon.svg" alt="VIBE logo" width="88" height="88" />
  <h1>VIBE Campus</h1>
  <p><strong>Verified Information Bulletin for Events</strong></p>
  <p>Your campus, connected. Discover what is happening, make plans, and connect with your university community.</p>
  <p><strong><a href="https://vibe-campus-app.vercel.app/">Explore the live app ↗</a></strong> · <a href="#getting-started">Get started</a> · <a href="#features">Features</a></p>
  <p>SE 2001 – Software Engineering Concepts · Muğla Sıtkı Koçman University</p>
</div>

---

## About VIBE

VIBE is a responsive campus community web application developed by **Team DART**. It brings student activities, club announcements, lost and found listings, and local business offers into a single university-focused experience. The application runs in desktop and mobile browsers and provides Google sign-in through Supabase Auth.

## Features

| Module | What you can do |
| --- | --- |
| 🔎 Discovery | Explore campus activity from one central dashboard. |
| 📅 Plans | Create, join and manage student meetups and activities. |
| 📣 Campus Pulse | Share campus updates and vote to confirm information. |
| 🔑 Lost & Found | Report lost or found items, filter listings and manage your own posts. |
| 🎉 Club Events | Discover club announcements and participate in events. |
| 🏷️ Local Offers | Browse campus-area business campaigns and save offers. |
| 👤 Account | Sign in with Google, view your profile and sign out securely. |

## Technology & Architecture

| Layer | Technology |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript ES modules, Vite |
| Authentication | Supabase Auth, Google OAuth 2.0 / PKCE |
| Database | Supabase PostgreSQL, Row Level Security (RLS) |
| Testing | Node.js native test runner |
| Deployment | Vercel, GitHub |

```mermaid
flowchart LR
    U[Student browser] --> F[VIBE web app · Vercel]
    F --> A[Supabase Auth]
    A <--> G[Google OAuth]
    F --> D[Supabase PostgreSQL · RLS]
    A --> D
```

The frontend uses separate view, service, adapter and application state modules. Role-based access control governs application actions, while PostgreSQL RLS enforces database permissions and per-user interaction ownership.

## Getting Started

**Prerequisites:** Node.js 20+ and npm.

```bash
git clone https://github.com/haticebozdere/vibe-campus-app.git
cd vibe-campus-app
npm --prefix frontend install
npm --prefix frontend run dev
```

Open [http://localhost:5173](http://localhost:5173). On Windows PowerShell, use `npm.cmd` in the commands if `npm.ps1` is blocked.

### Supabase configuration

To enable Google sign-in for a local instance, create `frontend/.env.local` using the [environment template](frontend/.env.example):

```dotenv
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-key
```

Configure Google as an identity provider and allow the local and production redirect URLs in your Supabase project. Follow the [database setup guide](database/README.md) to initialize the schema and seed data. Keep server-side credentials out of the frontend and out of Git.

## Testing & Deployment

```bash
npm --prefix frontend test
npm --prefix frontend run build
```

The OAuth and authentication-gate release passed **27 unit tests** and the production build. The live application redirects unauthenticated users to the sign-in screen and opens the Google account chooser. Full live sign-in, sign-out and multi-account isolation tests remain part of HW05 acceptance testing.

The production frontend is deployed from the `main` branch on Vercel with `frontend` as the root directory. The Vite production output is `dist/`.

## Project Structure

```text
vibe-campus-app/
├── frontend/       # Browser app, modular JavaScript, styles and tests
│   ├── public/     # Static assets
│   ├── src/        # Views, services, adapters and application core
│   └── tests/      # Automated unit tests
├── database/       # PostgreSQL schema, RLS policies and seed data
├── backend/        # Backend notes and future extension point
└── docs/           # Technical documentation and project reports
```

## Documentation

- [Frontend architecture guide](docs/VIBE-TEAM-AI-GUIDE.md)
- [Database setup](database/README.md)
- [Team handoff and delivery status](HANDOFF.md)

## Team DART

| Team member | Contribution area |
| --- | --- |
| Durmuş Yavuz Ceylan | Database architecture, Supabase and federated identity infrastructure |
| Hatice Bozdere | Frontend authentication, OAuth UI, access control and deployment |
| Yusuf Berke Yılmaz | Personal activity, quality assurance and demo testing |
| Furkan Egemen Piliç | Calendar integration, club events and project documentation |

---

<div align="center">
  <strong>Built for the campus community by Team DART.</strong>
</div>
