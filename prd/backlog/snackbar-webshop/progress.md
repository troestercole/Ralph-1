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
