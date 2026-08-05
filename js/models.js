// models.js — default data, schema version, id helpers
// Everything the app starts with lives here so the store stays generic.

export const SCHEMA_VERSION = 1;
export const STORAGE_KEY = 'finance:v1';

export function uid() {
  // Short, collision-safe id (time + random).
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const cat = (name, subs = []) => ({ id: uid(), name, subcategories: subs });

export function defaultData() {
  return {
    version: SCHEMA_VERSION,
    settings: {
      defaultCurrency: 'MAD',
      currencies: ['MAD', 'EUR', 'USD'],
      pinHash: null,
      lastBackup: null,
      createdAt: new Date().toISOString(),
    },
    categories: {
      personal: [
        cat('Housing', ['Rent', 'Utilities', 'Internet', 'Maintenance']),
        cat('Groceries'),
        cat('Restaurants', ['Cafe', 'Delivery', 'Dining out']),
        cat('Family'),
        cat('Child expenses', ['School', 'Clothes', 'Activities']),
        cat('Transportation', ['Fuel', 'Taxi', 'Public transport', 'Parking']),
        cat('Health', ['Pharmacy', 'Doctor', 'Insurance']),
        cat('Shopping', ['Clothes', 'Electronics', 'Home']),
        cat('Entertainment'),
        cat('Travel', ['Flights', 'Hotels', 'Activities']),
        cat('Subscriptions'),
        cat('Other'),
      ],
      professional: [
        cat('Software and tools'),
        cat('Advertising', ['Meta', 'Google', 'YouTube', 'TikTok']),
        cat('Freelancers'),
        cat('Salaries'),
        cat('Content creation', ['Video', 'Design', 'Editing']),
        cat('Equipment'),
        cat('Hosting'),
        cat('Education', ['Courses', 'Books', 'Coaching']),
        cat('Banking fees'),
        cat('Taxes and accounting'),
        cat('Office expenses'),
        cat('Other'),
      ],
    },
    paymentMethods: ['Cash', 'Card', 'Bank transfer', 'PayPal', 'Wise', 'Stripe'],
    budgets: {
      personalMonthly: null,
      professionalMonthly: null,
      savingsTarget: null,
      categories: {}, // { categoryId: amount }
    },
    transactions: [],
  };
}
