# Harmony Haven — Room Booking App (GitHub Pages PWA + Offline Auto-Sync)

Harmony Haven is an offline-first room booking web app & installable Android PWA synced directly with your Google Sheets & Google Apps Script Web App.

## Host Directly on GitHub (Free GitHub-Only Web App)

1. Save/push this repository to GitHub.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, choose **GitHub Actions**.
4. GitHub automatically builds and publishes your live HTTPS web app at:
   `https://<your-username>.github.io/<your-repository-name>/`
5. Open that link on your Android phone in Chrome and tap **Install App** at the top-right corner to download it onto your home screen like a native app.

## Included in This Repository

- **GitHub-Ready Static PWA (`src/`, `public/`, `.github/workflows/deploy-pages.yml`)**:
  - Talks directly to your Google Apps Script `/exec` link from the browser (no Node server required when hosted on GitHub Pages).
  - Top-right **Install App** button lets staff install Harmony Haven on Android phones with one tap.
  - Stores rooms, bookings, and offline edits locally in **IndexedDB**.
  - Works with zero internet and automatically uploads saved changes when signal returns, while refreshing the calendar every 30 seconds when online.
- **Google Apps Script Bridge (`apps-script/doPost-bridge.gs`)**:
  - Paste once at the bottom of your existing `Code.gs` in Google Apps Script and deploy a new version so the app can read and write your Google Sheet via JSON.
- **Android Native Kotlin Starter (`android-native/`)**:
  - Optional reference `Room` database, `OkHttp` Apps Script client, and `WorkManager` background sync worker for building an APK in Android Studio later.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.
