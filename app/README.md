# Snack Attack — snackbar webshop

A small Vue 3 + Pinia webshop: the homepage (`/`) lists the menu and the cart page (`/cart`) lets you change quantities, remove items and see the total. The cart is saved in `localStorage` (key `snackbar-cart`). There's no backend, and checkout is not built yet.

## Requirements

- Node.js 18+ and npm

## Commands

Run these from the `app/` folder:

```sh
npm install       # install dependencies
npm run dev       # start the dev server (http://localhost:5173)
npm run build     # production build into dist/
npm run preview   # serve the production build locally
npm test          # run the Vitest unit and component tests once
```

## Project layout

```
src/
  main.js                  # creates the app, Pinia, router; turns on cart persistence
  App.vue                  # header + page, global CSS variables and focus styles
  router.js                # routes, page titles, catch-all redirect to /
  data/menu.js             # menu items (prices in integer cents)
  utils/formatPrice.js     # formats cents as € (nl-BE)
  stores/cart.js           # cart store (add / increment / decrement / remove / clear)
  stores/cartPersistence.js# localStorage load/save with validation
  components/              # AppHeader, ProductCard, CartLine
  views/                   # HomeView (menu), CartView (cart)
```

Tests live next to the code as `*.test.js` and run in jsdom.

## Editing the menu

Change `src/data/menu.js`. Each product needs a unique slug `id`, a `name`, `description`, `price` in cents (`450` = €4,50), a `category` from `categories`, and an `emoji`. Saved carts that contain ids no longer on the menu drop those lines on the next load.
