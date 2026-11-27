# ORIGINTRACE — From Farm to Trust.

**Problem Statement AG-02:** Farm-to-Plate Traceability for Genuine Organic Produce.

ORIGINTRACE is a React + Vite + Firebase traceability platform enabling transparent farm-to-plate produce tracking, QR verification, supply-chain batch management, explainable rule-based anomaly detection, and multilingual support across 8 languages.

---

## Core Capabilities

- **Role-Based Portals:** Isolated stakeholder dashboards for **Farmers**, **Distributors**, **Retailers**, and **Administrators** backed by Firebase Authentication and Cloud Firestore security rules.
- **Farm-Gate Batch Registration & QR Passports:** Atomic unique Batch ID generation (`ORG-YYYY-XXXX`), downloadable/printable QR codes, live camera/image QR scanning (`/scan`), and public verification (`/verify/:batchId`).
- **Supply-Chain Custody & Splitting:** Distributor receiving/dispatching, atomic parent-to-child batch splitting with lineage tracking, retailer acceptance, and quantity reconciliation.
- **Explainable Anomaly Intelligence:** Automated rule-based detection for quantity mismatches, missing supply-chain stages, invalid event sequences, suspicious location jumps, duplicate events, and unusual transit durations, paired with risk scoring (`0–100`) and admin investigation audit trails.
- **Multilingual Interface (8 Languages):** Instant switching with `localStorage` and Firestore user profile persistence across English (`en`), తెలుగు (`te`), हिन्दी (`hi`), தமிழ் (`ta`), ಕನ್ನಡ (`kn`), മലയാളം (`ml`), বাংলা (`bn`), and मराठी (`mr`).

---

## Prerequisites

- **Node.js** 18+ and **npm**
- A **Firebase project** with:
  - Firebase **Authentication** (**Email/Password** sign-in enabled)
  - **Cloud Firestore** database

---

## Local Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your Firebase Web App credentials (do **not** commit `.env`):

   ```bash
   cp .env.example .env
   ```

   Required variables in `.env`:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`

   Optional variable:
   - `VITE_PUBLIC_APP_URL` (set in production for QR verification URLs; omit locally to use active `window.location.origin`)

3. **Deploy Firebase Auth Providers & Firestore Rules**

   Update `.firebaserc` to point to your Firebase project ID, then deploy configuration and security rules:

   ```bash
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest deploy --only auth,firestore
   ```

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173` in your browser.

---

## Available Scripts

- `npm run dev` — Start the Vite development server
- `npm run build` — Build production assets into `dist/`
- `npm run preview` — Preview the production build locally
- `npm test` — Run unit & integration test suites (`tests/*.test.js`)

---

## Key Project Files

- [`src/firebase/config.js`](src/firebase/config.js) — Firebase Web SDK initialization & environment validation
- [`firestore.rules`](firestore.rules) — Role-strict Firestore security rules
- [`firestore.indexes.json`](firestore.indexes.json) — Firestore index definitions
- [`firebase.json`](firebase.json) — Firebase Auth & Firestore CLI configuration
- [`.env.example`](.env.example) — Safe placeholder environment template
- [`src/i18n/`](src/i18n/) — 8-language native-script dictionaries and localization helpers
- [`src/utils/anomalyEngine.js`](src/utils/anomalyEngine.js) — Explainable rule-based anomaly detection & risk scoring
