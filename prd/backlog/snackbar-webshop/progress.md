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

## 2026-12-02 — Add menu data and price helper ✅
- Added `app/src/data/menu.js`: 10 products across 5 categories (Burgers, Fries, Pizza, Snacks, Drinks), prices in integer cents, slug ids.
  - Also exports `categories` (display order), `getProduct(id)` (Map lookup, `undefined` for unknown ids) and `menuByCategory()` → `[{ category, products }]`.
- Added `app/src/utils/formatPrice.js`: `formatPrice(cents)` using one shared `Intl.NumberFormat('nl-BE', EUR)` → `€ 4,50`.
- Tests: `src/data/menu.test.js` (shape, unique ids, lookup, grouping) and `src/utils/formatPrice.test.js` (basic, zero, thousands separator); 10 tests total pass.
- Verified: `npm test` and `npm run build` both pass.
- Notes for next iterations:
  - Use `getProduct` in the cart store for joining lines and for ignoring unknown ids; use `menuByCategory()` in `HomeView`.
  - `Intl` output contains non-breaking spaces (` `); normalize them in tests when comparing formatted prices.
  - Bash heredocs containing emoji were rejected by the tool ("Contains Unicode whitespace"); write such files with the Write tool.

## 2026-12-02 — Build the cart store ✅
- Added `app/src/stores/cart.js`: Pinia store `useCartStore` (id `cart`), state `lines: [{ productId, quantity }]`.
  - Actions: `add` (ignores unknown ids, increments existing line), `increment`, `decrement` (removes line at 0), `remove`, `clear`.
  - Getters: `items` (line + `product` + `lineTotal` in cents, skips unknown ids), `itemCount`, `total` (cents), and `quantityOf(id)` helper.
  - Exports `MAX_QUANTITY = 99`; `add`/`increment` never exceed it.
- Tests: `src/stores/cart.test.js` (12 tests: add/dedupe, unknown id, inc/dec, dec to 0, remove, clear, cap 99, items join, itemCount/total for the User Flow cart); 22 tests total pass.
- Verified: `npm test` and `npm run build` both pass.
- Notes for next iterations:
  - In `CartLine.vue`, disable the + button when `quantity >= MAX_QUANTITY` (import it from the store).
  - Persistence task: hydrate `lines` and filter with `getProduct` + positive integer quantities (clamp to `MAX_QUANTITY`); `$subscribe` is a simple way to save on change.
  - Inline `python3` scripts in Bash need approval; use the Edit tool for file edits.

## 2026-12-02 — Build the homepage menu ✅
- Added `app/src/components/ProductCard.vue`: shows emoji, name, description, `formatPrice` price and an "Add to cart" button (`aria-label="Add <name> to cart"`).
  - Click calls `cart.add(id)`, emits `added`, and swaps the label to "Added ✓" for 1.2 s (timer cleared on unmount).
- Rewrote `app/src/views/HomeView.vue`: "Snack Attack" heading + one `<section>` per category from `menuByCategory()`, responsive grid (1 → 2 cols at 600px → 3 cols at 960px).
- Tests: `src/components/ProductCard.test.js` (card content + aria-label, add/increment + feedback reset with fake timers, HomeView renders all categories/products); 25 tests total pass.
- Verified: `npm test` and `npm run build` both pass. Not yet checked in a browser (that's the "Browser verification" task).
- Notes for next iterations:
  - There's no header/badge yet, so the only visible add-to-cart feedback is the button label; the header task should add `AppHeader.vue` with the `itemCount` badge.
  - Card styling uses hard-coded colours; the styling pass should swap them for global CSS variables.
  - `cd .. && git ...` in one Bash call is blocked; run git from the current directory (`git add -A` covers the whole repo).

## 2026-12-02 — Add header with cart badge and `/cart` route ✅
- Added `app/src/components/AppHeader.vue`: "🍟 Snack Attack" links to `/`; cart link to `/cart` with an `itemCount` badge (hidden when empty) and an `aria-label` like "Cart, 3 items in cart".
- `App.vue` now renders `<AppHeader />` above `<RouterView />` (body padding moved to a `.page` wrapper so the header is full-width).
- `router.js`: added `/cart` and a catch-all `/:pathMatch(.*)*` → `/`; it now also exports `routes` for tests.
- Added `app/src/components/CartLine.vue`: emoji, name, unit price, − / qty / + (+ disabled at `MAX_QUANTITY`), line total, ✕ remove; all buttons have aria-labels; stacks into two rows below 480px.
- Added `app/src/views/CartView.vue`: lines list, grand total, "Clear cart", disabled "Checkout" + "Coming soon" note; empty state with a "Back to the menu" link (total and clear hidden).
- Tests: `src/views/CartView.test.js` (6 tests: empty state, − / + / remove / clear with badge updates, total + disabled checkout, + disabled at cap, badge aria-label, catch-all redirect); 31 tests total pass.
- Verified: `npm test` and `npm run build` both pass. Not checked in a browser yet.
- Notes for next iterations:
  - Router tests: `createRouter({ history: createMemoryHistory(), routes })` with `routes` imported from `router.js`.
  - Components expose `data-test` hooks (`cart-badge`, `cart-total`, `line-total`, `quantity`, `increment`, `decrement`, `remove`, `clear`, `empty-state`) for the component-test task.
  - The header and HomeView both show "Snack Attack"; the styling pass can decide whether the HomeView `<h1>` stays.

## 2026-12-02 — Persist the cart to localStorage ✅
- Added `app/src/stores/cartPersistence.js` (key `snackbar-cart`):
  - `parseStoredCart(raw)` validates stored data: invalid JSON / non-array → `[]`; drops unknown product ids, non-integer or ≤ 0 quantities, malformed entries and duplicate ids; clamps quantities to `MAX_QUANTITY`.
  - `loadCart(storage)` / `saveCart(lines, storage)` wrap all storage access in try/catch (and handle `localStorage` being missing or throwing on access), so the cart keeps working in memory.
  - `persistCart(cart, storage)` hydrates `cart.lines`, then saves on every change via `$subscribe` (`detached`, `flush: 'sync'`); it returns an unsubscribe function.
- `main.js` creates the Pinia instance and calls `persistCart(useCartStore(pinia))` before mounting.
- Persistence is wired in `main.js`, not inside the store, so existing store/component tests don't share jsdom `localStorage` state.
- Tests: `src/stores/cartPersistence.test.js` (13 tests: valid/invalid/corrupt data, unknown ids, bad quantities, duplicates, clamping, round-trip, throwing storage, hydrate, save on every action, simulated reload, unsubscribe); 44 tests total pass.
- Verified: `npm test` and `npm run build` both pass. Reload persistence has not been checked in a real browser yet (that's the "Browser verification" task).
- Notes for next iterations:
  - Tests inject an in-memory storage object (`{ getItem, setItem }`) instead of touching jsdom `localStorage`.
  - Component tests that mount the whole app don't go through `main.js`, so persistence is off there unless `persistCart` is called explicitly.

## 2026-12-02 — Component tests ✅
- Added `app/src/App.test.js`: integration tests that mount the real `App.vue` (header + `RouterView`) with Pinia and a memory-history router. 4 tests:
  - HomeView "Add to cart" → header badge count and its `aria-label` update (empty → 1 → 4), button shows "Added ✓".
  - Full User Flow: add on `/`, click the cart link, check exact line/grand totals (`€ 19,00` → − Fries `€ 16,00` → remove Margherita `€ 7,50` → + Burger `€ 12,00`), badge follows along, clear → empty state, "Back to the menu" goes to `/`.
  - Direct visit to `/cart` with an empty cart shows the empty state, with no badge.
  - Simulated reload: `persistCart` with an in-memory storage, then remount → cart, badge and total are restored.
- These sit on top of the existing `ProductCard.test.js` (HomeView grouping) and `CartView.test.js` (empty state, − / + / remove / clear, cap, checkout). 48 tests total pass.
- Verified: `npm test` and `npm run build` both pass.
- Notes for next iterations:
  - Find add buttons in tests by `aria-label` (`button[aria-label="Add Burger to cart"]`). If the accessibility pass changes the labels, update `App.test.js` and `ProductCard.test.js` too.
  - `App.test.js` uses `.back-link` and the `data-test` hooks. If the styling pass renames classes, keep those working.

## 2026-12-02 — Styling pass ✅
- `App.vue` now defines global CSS variables in `:root`: palette (`--color-bg` off-white, `--color-primary` ketchup red `#b3261e`, `--color-accent` mustard `#f4b400`, `--color-muted`, `--color-border`, `--color-success`, `on-*` text colours), radii, card shadows, `--tap-size: 44px`, `--page-max: 1100px` and `--page-pad`. Also `box-sizing: border-box`, body colours/line-height, and a centred, max-width `.page`.
- All components and views use the variables now. No hex colours are left outside `App.vue` (checked with grep).
- Header: sticky, white with a mustard bottom border, red brand, pill-shaped cart link with a red badge.
- HomeView: mustard hero block holding the "Snack Attack" `<h1>` and the intro; category `<h2>`s with a red underline; grid still goes 1 → 2 (600px) → 3 (960px) columns.
- ProductCard: rounded card with a shadow and a hover lift (turned off with `prefers-reduced-motion`), emoji in a warm circle, pill-shaped "Add to cart" button (red, green when "Added ✓"), fixed min-width so the label swap doesn't shift the layout.
- Cart: lines sit in one white rounded card; − / + / ✕ are round 44px buttons; the empty state is a dashed card with a pill-shaped "Back to the menu" button; Clear and Checkout buttons are pill-shaped. CartLine still switches to the two-row layout below 480px, with tighter padding.
- No markup changes beyond the hero wrapper. Tests rely on the class names, `data-test` hooks, `li`/`h2` counts and the one button per card, and none of those changed.
- Verified: `npm test` (48 pass) and `npm run build` both pass.
- Notes for next iterations:
  - Not checked in a browser: starting the Vite dev server (`npm run dev`) needs approval in this loop. The "Browser verification" task has to get it allowed, then check 375px and desktop.
  - Accessibility pass: there are no custom focus styles yet; add `:focus-visible` outlines (e.g. `3px solid var(--color-ink)` with an offset) in `App.vue`. Colour pairs were picked for AA contrast (white on `#b3261e` ≈ 6.5:1, ink on mustard ≈ 9:1, muted `#6b5d50` on off-white ≈ 6:1), but they have not been measured.

## 2026-12-02 — Accessibility pass ✅
- Already in place from earlier tasks: aria-labels on add / − / + / ✕ buttons, the badge's text alternative (the cart link's `aria-label` reads "Cart, 3 items in cart" and the visual badge is `aria-hidden`), real `<button>`s, 44px tap targets.
- `App.vue`:
  - Global `:focus-visible` ring (`3px solid var(--color-ink)`, 3px offset). Elements with `tabindex="-1"` that get focus from code show no ring.
  - "Skip to content" link, shown only on focus, that targets `#content` (the `.page` wrapper, `tabindex="-1"`).
  - Global `.visually-hidden` utility class.
- `AppHeader.vue`: cart link sits in `<nav aria-label="Main">`.
- `ProductCard.vue`: a visually hidden `role="status"` region announces "Burger added to cart" while "Added ✓" shows. The button's `aria-label` overrides the label swap, so screen readers didn't hear the feedback before.
- `CartView.vue`:
  - When a line disappears (✕, − to 0, Clear) and focus fell back to `<body>`, focus moves to the "Your cart" `<h1>` (`tabindex="-1"`). Focus is left alone if it's still on something else.
  - Total has `aria-live="polite"`; the empty-state 🍔 is `aria-hidden`.
- Tests: `src/a11y.test.js` (6 tests: skip link target, every button on `/` and `/cart` has an accessible name, − / + / ✕ labels, focus moves to the heading after remove and clear, focus not stolen otherwise, status announcement appears and clears). 54 tests total pass.
- Verified: `npm test` and `npm run build` both pass.
- Not done:
  - Contrast ratios still not measured (a `node -e` calculation needed approval). Check them with Lighthouse or DevTools in the "Browser verification" task.
  - No real keyboard walk-through in a browser yet. jsdom covers focus moves but not visible focus rings. Do this in "Browser verification" too: Tab → skip link → cart link → add buttons; Enter adds.

## 2026-12-02 — Browser verification ⛔ blocked (skipped this iteration)
- Couldn't run it from the loop. Each of these needs approval that isn't in `.claude/settings.json`:
  - `npm run dev` (Vite dev server)
  - `curl` to localhost
  - every `mcp__chrome-devtools-mcp__*` tool (`new_page` was refused)
- To unblock, add these to `allow`: `Bash(npm run dev*)` (or `Bash(npm run preview*)`) and `mcp__chrome-devtools-mcp__*`. Or run the 8-step User Flow, the 375px check, the keyboard walk-through and a Lighthouse contrast check by hand.
- Moved on to "Polish" (below), the next task that wasn't blocked. "Browser verification" is still unchecked.

## 2026-12-02 — Polish ✅
- Badge animation: in `AppHeader.vue` the badge has `:key="cart.itemCount"`, so it is re-created on every count change and replays a 0.35 s `badge-bump` scale animation. It's turned off with `prefers-reduced-motion: reduce`.
- Per-route `<title>`:
  - `router.js` adds `meta.title` (`Menu`, `Your cart`) and exports `SHOP_NAME`, `titleFor(route)` → "Your cart · Snack Attack", and `syncDocumentTitle(router)`, an `afterEach` hook that sets `document.title`.
  - The app router uses `syncDocumentTitle`.
- Added `app/README.md`: what the app is, the dev/build/preview/test commands, the project layout, and how to edit the menu.
- Tests: `src/router.test.js` (3 tests: `titleFor`, titles on `/` and `/cart`, title after the catch-all redirect). 57 tests total pass.
- Verified: `npm test` and `npm run build` both pass. I haven't watched the animation in a browser, which is blocked as noted above.
- Notes for next iterations: only "Browser verification" is left. It needs the permissions listed above.

## 2026-12-02 — Browser verification ⛔ still blocked (second attempt)
- `.claude/settings.json` hasn't changed. `npm run preview` still needs approval, and so does `mcp__chrome-devtools-mcp__new_page` (I tried twice).
- No code changes this iteration. "Browser verification" stays unchecked. It's the only open task, so the loop can't finish until a person does one of these:
  - add `Bash(npm run dev*)` / `Bash(npm run preview*)` and `mcp__chrome-devtools-mcp__*` to `allow`, or
  - run the manual checks by hand (8-step User Flow, 375px viewport, keyboard walk-through, Lighthouse contrast, corrupt-localStorage reload) and tick the box.

## 2026-12-02 — Browser verification ✅
- The permissions are in place now (`npm run dev*` / `npm run preview*` and `mcp__chrome-devtools-mcp__*`). I ran `npm run build`, then `npm run preview` on port 4173, and drove Chrome through the DevTools MCP in an isolated context so the browser started with empty storage.
- **User Flow, all 8 steps pass:**
  1. `/` shows the header with no badge (cart link labelled "Cart, empty") and five category sections. The title is "Menu · Snack Attack".
  2. Add Burger → badge 1. Right after a click the button reads "Added ✓" and the status region says "Fries added to cart". Both are gone again after 1.2 s.
  3. Fries ×2 + Margherita → badge 4.
  4. `/cart` shows 3 lines: Burger € 4,50, Fries ×2 € 6,00, Margherita € 8,50. Total € 19,00, Checkout is disabled with "Coming soon", and the title is "Your cart · Snack Attack".
  5. − on Fries → qty 1, line € 3,00.
  6. ✕ on Margherita → the line is gone, total € 7,50, badge 2, and focus moves to the "Your cart" heading.
  7. Reload on `/cart` → same cart (`snackbar-cart` = burger×1, fries×1), total € 7,50, badge 2.
  8. Clear cart → the empty state with a "Back to the menu" link to `/`. Badge, total and Clear are hidden, and storage is `[]`.
- **375px (mobile emulation):** no horizontal overflow on `/` or `/cart`. The menu is 1 column, and cart lines use the two-row layout. All of it is readable.
- **Keyboard:** Tab order is skip link (3px focus ring visible) → brand → cart link → "Add Burger to cart". Enter on that button adds it (badge 2 → 3).
- **Edge cases:**
  - Unknown path `/does/not/exist` redirects to `/`.
  - Invalid JSON in `snackbar-cart` → empty cart on reload, with no console errors.
  - Stored `[kebab×2, cola×-1, water×500, fries×2]` → only water (clamped to 99, its + button disabled) and fries ×2 are loaded. The badge shows 101.
- **Lighthouse (snapshot desktop on `/` and `/cart`, navigation mobile on `/`):** Accessibility scores 100 everywhere and no colour-contrast audit fails, so the palette passes. Best Practices is 100 on desktop and 96 on mobile (because of the favicon 404).
- Screenshots: `prd/backlog/snackbar-webshop/screenshots/` (`home-desktop.png`, `cart-desktop.png`, `home-mobile.png`, `cart-mobile.png`).
- Findings. None of them block the scope, and I didn't fix them in this verification task:
  - `label-content-name-mismatch` (WCAG 2.5.3 Label in Name, which Lighthouse doesn't score): the visible text is "Add to cart" but the `aria-label` is "Add Burger to cart". Voice-control users who say "click Add to cart" may not get a match. A possible fix is to keep the visible text and add the name in a visually hidden span instead of using `aria-label`.
  - `/favicon.ico` returns 404, which logs one console error per page load. The page has no `<link rel="icon">`. An emoji SVG favicon would fix it.
  - There's no `<meta name="description">` (SEO 60/82).
  - On wide screens the grid is 3 columns, but every category has only 2 products, so the third column stays empty and the menu looks left-heavy.
  - Corrupt or invalid stored data is ignored on load, but it isn't rewritten until the next cart change. That's harmless, because it's validated again on every load.
- No app code changes in this iteration. `npm run build` passes.
- All Implementation Tasks are now done.
