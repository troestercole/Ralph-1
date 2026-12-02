// Static menu for Snack Attack. Prices are integer cents (450 = €4.50).

export const categories = ['Burgers', 'Fries', 'Pizza', 'Snacks', 'Drinks']

export const menu = [
  { id: 'burger', name: 'Burger', description: 'Juicy beef patty, lettuce, tomato and our house sauce.', price: 450, category: 'Burgers', emoji: '🍔' },
  { id: 'cheeseburger', name: 'Cheeseburger', description: 'Our classic burger with a slice of melted cheddar.', price: 500, category: 'Burgers', emoji: '🍔' },
  { id: 'fries', name: 'Fries', description: 'Crispy Belgian fries, twice-fried.', price: 300, category: 'Fries', emoji: '🍟' },
  { id: 'large-fries', name: 'Large fries', description: 'A big cone of crispy fries for the really hungry.', price: 400, category: 'Fries', emoji: '🍟' },
  { id: 'margherita', name: 'Margherita', description: 'Tomato sauce, mozzarella and fresh basil.', price: 850, category: 'Pizza', emoji: '🍕' },
  { id: 'pepperoni', name: 'Pepperoni', description: 'Tomato sauce, mozzarella and spicy pepperoni.', price: 950, category: 'Pizza', emoji: '🍕' },
  { id: 'hot-dog', name: 'Hot dog', description: 'Grilled sausage in a soft bun with crispy onions.', price: 350, category: 'Snacks', emoji: '🌭' },
  { id: 'chicken-nuggets', name: 'Chicken nuggets', description: 'Six golden nuggets with a dip of your choice.', price: 450, category: 'Snacks', emoji: '🍗' },
  { id: 'cola', name: 'Cola', description: 'Ice-cold can, 33 cl.', price: 220, category: 'Drinks', emoji: '🥤' },
  { id: 'water', name: 'Water', description: 'Still mineral water, 50 cl.', price: 180, category: 'Drinks', emoji: '💧' },
]

const byId = new Map(menu.map((p) => [p.id, p]))

/** Look up a product by its id; returns undefined for unknown ids. */
export function getProduct(id) {
  return byId.get(id)
}

/** The menu as [{ category, products }] in `categories` order. */
export function menuByCategory() {
  return categories.map((category) => ({
    category,
    products: menu.filter((p) => p.category === category),
  }))
}
