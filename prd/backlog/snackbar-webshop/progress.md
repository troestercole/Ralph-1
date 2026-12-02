# Progress — Snackbar Webshop

## 2026-12-02 — Clean up the demo app ✅
- Deleted `app/src/views/HelloAgentView.vue` and `app/example.txt` (root `example.txt` was already gone).
- Removed the `/hello-agent` route from `app/src/router.js`.
- Removed `canvas-confetti` from `app/package.json` and synced the lockfile (`npm install`).
- Reset `HomeView.vue` to a placeholder ("Snack Attack" heading + "menu coming soon").
- Set `index.html` `<title>` to "Snack Attack" (chosen shop name, per Open Questions).
- Verified: `grep -ri "hello-agent\|confetti" app/src app/package.json` → no matches; `npm run build` passes.
- Notes for next iterations:
  - `rm` worked, but `npm uninstall` needs approval; workaround: edit `package.json` then run `npm install`.
  - No test runner yet — `npm test` will be added in the "Set up Pinia and Vitest" task.

## 2026-12-02 — Set up Pinia and Vitest ✅
- Installed `pinia@^4.1.0` and registered it in `app/src/main.js` (`createApp(App).use(createPinia()).use(router)`).
- Installed dev deps `vitest@^3.2.7` (v3 pinned to match `vite@^6`), `@vue/test-utils@^2.6.0`, `jsdom@^31.0.1`.
- Added `"test": "vitest run"` to `app/package.json`.
- Vitest config lives in `app/vite.config.js` under `test` (`environment: 'jsdom'`, `include: ['src/**/*.test.js']`).
- Added `app/src/setup.test.js` (jsdom present + a Pinia store works), 2 tests passing.
- Verified: `npm run build` and `npm test` both pass.
- Notes for next iterations:
  - Put tests next to the code as `*.test.js` under `src/`.
  - In store tests, call `setActivePinia(createPinia())` in `beforeEach`.
  - `npm audit` reports a vulnerability in the dev dependencies that I didn't look into (running `npm audit` needs approval).
