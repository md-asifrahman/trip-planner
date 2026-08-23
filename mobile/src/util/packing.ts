/**
 * Packing list vocabulary and starter templates.
 *
 * The categories match the web app's dropdown so an item added on the phone lands in the same
 * bucket after a sync. The templates exist because an empty packing list is the point at which
 * most people give up on the feature — one tap produces something worth editing.
 */

export const PACKING_CATEGORIES = [
  'general',
  'clothes',
  'toiletries',
  'electronics',
  'documents',
] as const;

export type PackingCategory = (typeof PACKING_CATEGORIES)[number];

export const PACKING_CATEGORY_LABELS: Record<string, string> = {
  general: 'General',
  clothes: 'Clothes',
  toiletries: 'Toiletries',
  electronics: 'Electronics',
  documents: 'Documents',
};

export function packingCategoryLabel(category?: string | null): string {
  if (!category) return 'General';
  return PACKING_CATEGORY_LABELS[category.toLowerCase()] ?? category;
}

export type PackingTemplate = {
  key: string;
  label: string;
  description: string;
  items: { name: string; category: PackingCategory }[];
};

export const PACKING_TEMPLATES: PackingTemplate[] = [
  {
    key: 'essentials',
    label: 'Essentials',
    description: 'The things you cannot buy on arrival',
    items: [
      { name: 'Passport', category: 'documents' },
      { name: 'Tickets / booking confirmations', category: 'documents' },
      { name: 'Travel insurance', category: 'documents' },
      { name: 'Wallet & cards', category: 'documents' },
      { name: 'Phone charger', category: 'electronics' },
      { name: 'Power bank', category: 'electronics' },
      { name: 'Medication', category: 'toiletries' },
      { name: 'Toothbrush & toothpaste', category: 'toiletries' },
    ],
  },
  {
    key: 'beach',
    label: 'Beach',
    description: 'Warm weather and water',
    items: [
      { name: 'Swimwear', category: 'clothes' },
      { name: 'Sunscreen', category: 'toiletries' },
      { name: 'Sunglasses', category: 'general' },
      { name: 'Hat', category: 'clothes' },
      { name: 'Flip flops', category: 'clothes' },
      { name: 'Beach towel', category: 'general' },
      { name: 'After-sun lotion', category: 'toiletries' },
    ],
  },
  {
    key: 'cold',
    label: 'Cold weather',
    description: 'Layers and warmth',
    items: [
      { name: 'Warm jacket', category: 'clothes' },
      { name: 'Thermal layers', category: 'clothes' },
      { name: 'Gloves', category: 'clothes' },
      { name: 'Scarf', category: 'clothes' },
      { name: 'Wool socks', category: 'clothes' },
      { name: 'Lip balm', category: 'toiletries' },
      { name: 'Waterproof boots', category: 'clothes' },
    ],
  },
  {
    key: 'work',
    label: 'Work trip',
    description: 'Meetings and laptops',
    items: [
      { name: 'Laptop & charger', category: 'electronics' },
      { name: 'Notebook & pen', category: 'general' },
      { name: 'Travel adapter', category: 'electronics' },
      { name: 'Business cards', category: 'documents' },
      { name: 'Formal outfit', category: 'clothes' },
      { name: 'Headphones', category: 'electronics' },
    ],
  },
];
