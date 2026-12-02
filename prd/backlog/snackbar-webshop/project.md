# Snackbar Webshop (Homepage + Cart)

## Overview
Turn the demo Vue 3 app in `app/` into a small webshop for a snackbar. The homepage lists the menu (burger, fries, pizza, …) and lets the visitor add items to a cart; a separate `/cart` page shows the cart's contents, lets the visitor change quantities or remove items, and shows the total. Before building, remove the leftover demo code (Hello Agent route, confetti, example files) so the shop starts from a clean base.

## Goals
- Remove all demo code so `app/` contains only what the shop needs.
- A homepage that shows the snackbar's menu and adds items to the cart in one click.
- A working cart: add, change quantity, remove, clear, see line totals and a grand total.
- The cart survives a page reload (localStorage).
- Small, reviewable steps that each fit one agent iteration (see Implementation Tasks).

## User Stories
- As a hungry visitor, I want to see the snackbar's menu with names, prices and short descriptions so that I can choose what to eat.
- As a visitor, I want to add an item to my cart with one click so that ordering is fast.
- As a visitor, I want to see how many items are in my cart from any page so that I know what I've added.
- As a visitor, I want to change quantities or remove items in my cart so that I can fix mistakes.
- As a visitor, I want to see the total price so that I know what I'll pay.
- As a visitor, I want my cart to still be there after a refresh so that I don't lose my order.

## Requirements

### Functional Requirements
1. **Cleanup**
   - `/hello-agent` route and `src/views/HelloAgentView.vue` are removed.
   - The confetti click handler is removed from the homepage, and `canvas-confetti` is removed from `app/package.json` and the lockfile.
   - `app/example.txt` (empty) and the repo-root `example.txt` are removed.
   - `index.html` `<title>` is changed from "Vue App" to the shop name.
   - Acceptance: `grep -ri "hello-agent\|confetti" app/src app/package.json` returns nothing; `npm run build` succeeds.
2. **Menu data**
   - A static menu module (`src/data/menu.js`) exports an array of products: `{ id, name, description, price, category, emoji }`.
   - `price` is stored in **integer cents** (e.g. `450` = €4.50) to avoid floating-point rounding errors.
   - At least 8 products across 3+ categories, e.g. Burgers (Burger, Cheeseburger), Fries (Fries, Large fries), Pizza (Margherita, Pepperoni), Snacks (Hot dog, Chicken nuggets), Drinks (Cola, Water).
   - `id` is a stable string slug (e.g. `"cheeseburger"`).
3. **Homepage (`/`)**
   - Shows the shop name and the menu grouped by category.
   - Each product card shows emoji, name, description, formatted price and an "Add to cart" button.
   - Clicking "Add to cart" adds one unit (or increments the quantity if already in the cart) and gives visible feedback (e.g. the button briefly reads "Added ✓" and the cart badge updates).
4. **Header (shown on every page)**
   - Shop name links to `/`.
   - Cart link to `/cart` with a badge showing the total **item count** (sum of quantities); the badge is hidden when the cart is empty.
5. **Cart store (Pinia)**
   - State: list of `{ productId, quantity }`.
   - Actions: `add(productId)`, `increment(productId)`, `decrement(productId)` (removes the line at 0), `remove(productId)`, `clear()`.
   - Getters: `items` (line joined with product data and `lineTotal`), `itemCount`, `total` (cents).
   - Unknown product IDs are ignored by `add`.
6. **Cart page (`/cart`)**
   - Lists each line: emoji, name, unit price, quantity with − / + buttons, line total, remove button.
   - Shows the grand total and a "Clear cart" button.
   - Empty state: friendly message plus a link back to the menu.
   - A "Checkout" button may be shown but is **disabled** with a "Coming soon" note (checkout is out of scope).
7. **Persistence**
   - The cart is saved to `localStorage` (key `snackbar-cart`) on every change and restored on app start.
   - Corrupt or outdated stored data (invalid JSON, unknown product IDs, non-positive quantities) is discarded silently instead of crashing the app.
8. **Price formatting**
   - One helper `formatPrice(cents)` using `Intl.NumberFormat` (`nl-BE`, `EUR` by default — see Open Questions) is used everywhere a price is shown.

### Non-Functional Requirements
- **Performance**: static data, no network calls; the page should load instantly in dev and from the production build.
- **Accessibility**: real `<button>` elements; each "Add to cart" button has an accessible label including the product name (e.g. `aria-label="Add Cheeseburger to cart"`); the cart badge has a text alternative ("3 items in cart"); − / + buttons have labels; sufficient color contrast; works with keyboard only.
- **Responsive**: menu grid goes from 1 column on mobile to 2–3 columns on desktop; cart page readable at 375px width.
- **Security**: no user input beyond button clicks; data read from localStorage is validated before use.
- **Simplicity**: plain CSS (scoped styles + a few global variables in `App.vue`); no UI framework.

## Technical Approach

### Affected Areas
- Models: none (no backend). Data lives in `src/data/menu.js`.
- Controllers: none.
- Frontend: `App.vue`, `main.js`, `router.js`, `views/HomeView.vue` (rewritten), new `views/CartView.vue`, new components, new Pinia store.
- Routes: `/` (menu), `/cart` (cart). Remove `/hello-agent`. Unknown paths redirect to `/`.

### Database Changes
- None. Client-side `localStorage` only (key `snackbar-cart`).

### API Endpoints
None — the menu is static and there is no backend.

### Frontend Components
Target structure in `app/src/`:

```
main.js                 # createApp + Pinia + router
App.vue                 # <AppHeader /> + <RouterView />, global styles/CSS variables
router.js               # '/', '/cart', catch-all redirect to '/'
data/menu.js            # product list (prices in cents)
stores/cart.js          # Pinia store + localStorage sync
utils/formatPrice.js    # Intl.NumberFormat helper
components/AppHeader.vue    # shop name + cart link with badge
components/ProductCard.vue  # one menu item + "Add to cart"
components/CartLine.vue     # one cart line with qty controls
views/HomeView.vue      # menu grouped by category (rewrite)
views/CartView.vue      # cart lines, total, empty state
```

- Existing to modify: `App.vue`, `main.js`, `router.js`, `views/HomeView.vue`, `index.html`, `package.json`.
- Existing to delete: `views/HelloAgentView.vue`, `app/example.txt`, root `example.txt`.
- New dependency: `pinia`. New dev dependencies: `vitest`, `@vue/test-utils`, `jsdom` (for tests).
- Persistence: in `main.js` (or the store), `watch` the store state deeply and write to localStorage; hydrate from localStorage when the store is created, validating against `menu.js`.

### Testing strategies
- **Unit (Vitest)**: cart store (add / increment / decrement to zero / remove / clear / itemCount / total / unknown ID ignored), localStorage hydration (valid, invalid JSON, unknown IDs, bad quantities), `formatPrice`.
- **Component (Vitest + @vue/test-utils)**: `ProductCard` emits/adds on click; `CartView` shows empty state and totals.
- **Browser**: run `npm run dev` and walk through the User Flow below (Chrome DevTools MCP is available for screenshots), including a reload to confirm persistence and a 375px-wide viewport check.
- Add `"test": "vitest run"` to `app/package.json`; `npm run build` and `npm test` must both pass after every task.

## UI/UX

### User Flow
1. Visitor opens `/` and sees the header (shop name, cart link without badge) and the menu grouped by category.
2. Visitor clicks "Add to cart" on Burger → button shows "Added ✓" briefly, badge shows 1.
3. Visitor adds Fries twice and a Pizza → badge shows 4.
4. Visitor clicks the cart link → `/cart` shows 3 lines (Burger ×1, Fries ×2, Pizza ×1), line totals and the grand total.
5. Visitor presses − on Fries → quantity 1, totals update, badge shows 3.
6. Visitor removes Pizza → line disappears, totals update.
7. Visitor reloads the page → cart is unchanged.
8. Visitor clicks "Clear cart" → empty state with "Back to the menu" link.

### Mockups/Wireframes
No designs yet. Rough layout:

```
┌──────────────────────────────────────────────┐
│ 🍟 Snackbar Name                  🛒 Cart (4) │
├──────────────────────────────────────────────┤
│ Burgers                                      │
│ ┌────────────┐ ┌────────────┐                │
│ │ 🍔 Burger  │ │ 🍔 Cheese… │                │
│ │ desc       │ │ desc       │                │
│ │ €4,50 [Add]│ │ €5,00 [Add]│                │
│ └────────────┘ └────────────┘                │
│ Fries …   Pizza …   Snacks …   Drinks …      │
└──────────────────────────────────────────────┘

/cart
│ 🍔 Burger      €4,50   [−] 1 [+]   €4,50  ✕ │
│ 🍟 Fries       €3,00   [−] 2 [+]   €6,00  ✕ │
│                              Total  €10,50  │
│ [Clear cart]            [Checkout – soon]   │
```

Warm, appetizing palette (e.g. mustard yellow / ketchup red on off-white), rounded cards, big tap targets.

## Edge Cases
- **Adding the same item repeatedly** → one line, quantity increments (no duplicate lines).
- **Decrementing to 0** → line is removed rather than showing quantity 0.
- **Empty cart** → badge hidden; cart page shows empty state; total not shown; "Clear cart" hidden.
- **Corrupt localStorage** (invalid JSON, wrong shape) → ignore and start with an empty cart; no console crash.
- **Stored product no longer on the menu** → drop that line on load.
- **localStorage unavailable** (private mode / quota) → wrap reads/writes in try/catch; cart still works in memory.
- **Very large quantities** → cap quantity per line at 99; + button disabled at the cap.
- **Direct visit / refresh on `/cart`** → works in dev and `vite preview` (web history); unknown paths redirect to `/`.
- **Price rounding** → all math in integer cents, formatting only at display time.

## Out of Scope
- Checkout, payment, order submission, delivery/pickup options.
- Backend, API, database, user accounts, login.
- Admin screen to edit the menu; product images (emoji only).
- Product options/extras (sauces, sizes beyond separate products), discounts, coupons, taxes/VAT breakdown.
- Multi-language support and currency switching.
- Deployment.

## Open Questions
- [ ] Shop name? (placeholder: "Snackbar" — the agent may pick a playful name like "Snack Attack" if not decided.)
- [ ] Currency/locale: EUR with `nl-BE` formatting (`€ 4,50`) assumed — confirm, or switch to `en`/`$`.
- [ ] Final menu items and prices — the agent will use reasonable placeholders.
- [ ] Should the PRD replace the root `PROJECT.md` that `PROMPT.md`/`ralph.sh` read, or will `ralph.sh` be pointed at this PRD's folder (`prd/backlog/snackbar-webshop/`) with its own `progress.md`?
- [ ] `.claude/settings.json` **denies `rm *` and `git rm *`**, so the cleanup task cannot delete files the usual way. Either temporarily allow `git rm` for the cleanup task, or do the deletions manually before the loop starts.

## Dependencies
- `pinia` (new runtime dependency).
- `vitest`, `@vue/test-utils`, `jsdom` (new dev dependencies).
- Existing: `vue@^3.5`, `vue-router@^4.6`, `vite@^6`, `@vitejs/plugin-vue@^5`.
- Permissions in `.claude/settings.json` (see Open Questions re: file deletion; `npm install *` and `npm run build` are already allowed, `npm test` / `npx vitest` are not yet).

## Testing Strategy
- **Unit tests**: `stores/cart.js` (all actions/getters, cap at 99, unknown IDs), persistence hydration/validation, `utils/formatPrice.js`.
- **Integration/component tests**: `HomeView` renders every menu item grouped by category; clicking "Add to cart" updates the header badge; `CartView` updates totals on − / + / remove and shows the empty state.
- **Manual scenarios**: the 8-step User Flow above; keyboard-only run-through (Tab to "Add to cart", Enter adds); 375px mobile viewport; reload persistence; manually corrupt `localStorage['snackbar-cart']` in DevTools and reload → empty cart, no errors.

## Implementation Tasks (Prioritized)

Each task should fit in one agent iteration and leave `npm run build` passing.

### High Priority
- [x] **Clean up the demo app**: delete `HelloAgentView.vue`, the `/hello-agent` route, the confetti code, `canvas-confetti` (via `npm uninstall`), `app/example.txt` and root `example.txt`; reset `HomeView.vue` to a placeholder; set the `<title>`. Verify with grep + `npm run build`.
- [ ] **Set up Pinia and Vitest**: `npm install pinia`, register it in `main.js`; install `vitest @vue/test-utils jsdom`, add `test` script and Vitest config (jsdom env); add one trivial passing test.
- [ ] **Add menu data and price helper**: `src/data/menu.js` (≥8 products, prices in cents, categories) and `src/utils/formatPrice.js`, with unit tests.
- [ ] **Build the cart store**: `src/stores/cart.js` with actions/getters from Requirement 5 and quantity cap 99, fully unit-tested.
- [ ] **Build the homepage menu**: `ProductCard.vue` + rewritten `HomeView.vue` grouped by category, "Add to cart" wired to the store with "Added ✓" feedback.
- [ ] **Add header with cart badge and `/cart` route**: `AppHeader.vue` in `App.vue`, `/cart` route + catch-all redirect, `CartView.vue` listing lines with `CartLine.vue`, − / + / remove, total, clear, empty state, disabled checkout button.

### Medium Priority
- [ ] **Persist the cart to localStorage**: save on change, hydrate on start with validation (invalid JSON, unknown IDs, bad quantities, storage unavailable), with unit tests.
- [ ] **Component tests**: `HomeView` add-to-cart → badge, `CartView` totals and empty state.
- [ ] **Styling pass**: global CSS variables, warm palette, responsive grid (1 → 2–3 columns), card and button styling, cart layout at 375px.

### Low Priority
- [ ] **Accessibility pass**: aria-labels on add / − / + / remove buttons, badge text alternative, focus styles, keyboard walk-through.
- [ ] **Browser verification**: run the full User Flow in Chrome (DevTools MCP), take screenshots of `/` and `/cart` (desktop + mobile), and note results in progress.
- [ ] **Polish**: small add-to-cart animation on the badge, page `<title>` per route, README section in `app/` on how to run dev/build/test.
