import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

interface VersionManifest {
  versionCode: number;
  versionName: string;
  notesEn?: string;
  notesMy?: string;
}

function readVersionManifest(): VersionManifest {
  try {
    const raw = fs.readFileSync(path.resolve(__dirname, 'public/version.json'), 'utf8');
    const parsed = JSON.parse(raw) as Partial<VersionManifest>;
    return {
      versionCode: typeof parsed.versionCode === 'number' ? parsed.versionCode : 1,
      versionName: typeof parsed.versionName === 'string' && parsed.versionName ? parsed.versionName : '1.0',
      notesEn: typeof parsed.notesEn === 'string' ? parsed.notesEn : '',
      notesMy: typeof parsed.notesMy === 'string' ? parsed.notesMy : '',
    };
  } catch {
    return {
      versionCode: 1,
      versionName: '1.0',
      notesEn: '',
      notesMy: '',
    };
  }
}

export default defineConfig(() => {
  const rawBase = process.env.VITE_BASE_PATH || '/';
  const basePath = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const versionMeta = readVersionManifest();
  const buildCommit = process.env.VITE_APP_COMMIT || '';
  const buildTimestampMs = Number(process.env.VITE_APP_BUILT_AT_MS || '') || Date.now();

  return {
    base: basePath,
    define: {
      'import.meta.env.VITE_APP_VERSION_CODE': JSON.stringify(String(versionMeta.versionCode)),
      'import.meta.env.VITE_APP_VERSION_NAME': JSON.stringify(versionMeta.versionName),
      'import.meta.env.VITE_APP_COMMIT': JSON.stringify(buildCommit),
      'import.meta.env.VITE_APP_BUILT_AT_MS': JSON.stringify(String(buildTimestampMs)),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: basePath,
          name: 'Harmony Haven',
          short_name: 'Harmony',
          description: 'Harmony Haven Resort room booking app with offline support and automatic Google Apps Script sync.',
          theme_color: '#3A3A3A',
          background_color: '#F2F1EE',
          display: 'standalone',
          orientation: 'any',
          start_url: basePath,
          scope: basePath,
          icons: [
            {
              src: `${basePath}pwa-192x192.png`,
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${basePath}pwa-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: `${basePath}pwa-maskable-512x512.png`,
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: `${basePath}index.html`,
          navigateFallbackDenylist: [/^\/api\//],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ and stamps dist/version.json with release metadata.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          if (fs.existsSync(distDir)) {
            const outManifest = {
              versionCode: versionMeta.versionCode,
              versionName: versionMeta.versionName,
              notesEn: versionMeta.notesEn || '',
              notesMy: versionMeta.notesMy || '',
              commit: buildCommit,
              builtAtMs: buildTimestampMs,
              apkUrl:
                process.env.VITE_ANDROID_APK_URL ||
                'https://github.com/harmonyhavenpolresort/demo/releases/download/latest-apk/HarmonyHaven-Android.apk',
              pageUrl:
                process.env.VITE_PAGES_SITE_URL ||
                'https://harmonyhavenpolresort.github.io/demo/',
            };
            fs.writeFileSync(
              path.resolve(distDir, 'version.json'),
              JSON.stringify(outManifest, null, 2),
              'utf8',
            );
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
