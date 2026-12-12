// Paste your Supabase project values here (Supabase dashboard -> Project Settings -> API).
// The anon/public key is safe to put in a website: the database security rules
// in supabase/schema.sql decide what each logged-in person can see and do.
export const SUPABASE_URL = 'https://wyycmqivtfhejadfhhwl.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind5eWNtcWl2dGZoZWphZGZoaHdsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5MzExMTAsImV4cCI6MjExMjUwNzExMH0.KmVRHjBhLb_Tf7tDTfeZILDrX0Qj_OrpykYuQAKhZPA';

// How customers can pay. Leave any of these blank ('') to hide that option.
export const PAYMENTS = {
  venmo: 'David-Robertson-215',  // Venmo username, without the @  (e.g. 'Alfalfa-Depot')
  cashapp: 'Buildmodern',  // Cash App $cashtag, without the $ (e.g. 'AlfalfaDepot')
  zelle: 'AlfalfaDepot',  // email or phone your Zelle is registered to
};

// Shown on the public front page. Leave blank ('') to hide a line.
export const CONTACT = {
  phone: '(210) 889-4809',   // becomes Call and Text buttons
  email: 'david@buildmodern.com',
  locations: [
    { name: 'St. Hedwig, TX', address: '15110 New Berlin Rd, St. Hedwig, TX', hours: '' },
    { name: 'Stephenville, TX', address: '12233 W Lingleville Rd, Stephenville, TX', hours: '' },
  ],
};

// Product photos, by product code (SKU). Products without a photo show a simple drawing.
export const PRODUCT_PHOTOS = {
  'PEL-58-BAG': 'assets/products/nuggets-58-hand.jpg',
  'PEL-58-TOTE': 'assets/products/nuggets-58-hand.jpg',
  'PEL-14-BAG': 'assets/products/pellets-14-hand.jpg',
  'PEL-14-TOTE': 'assets/products/pellets-14-hand.jpg',
};

// Retail prices shown on the public page, by product code (SKU). Used until the
// Retail column in Setup is switched on; a price typed in Setup wins over these.
export const RETAIL_PRICES = {
  'PEL-58-BAG': 19,   // .625 Equine — 50 lb bag
  'PEL-14-BAG': 19,   // .250 Equine — 50 lb bag
  'PEL-58-TOTE': 620, // 5/8" 2,000 lb tote
  'PEL-14-TOTE': 620, // 1/4" 2,000 lb tote
  'HAY-2STRING': 18,  // 2-string bale
};
// Other pellet totes (e.g. the 1,540 lb tote) are priced at the same rate per pound: $620 / 2,000 lb = $0.31/lb.
export const RETAIL_TOTE_PER_LB = 0.31;
// Retail by words in the product name or unit, for products added in Setup (their codes vary).
export const RETAIL_BY_NAME = [
  { match: 'bundle', price: 325 },   // 2-string bundle of 21 bales (~$15.50 a bale)
];

// Product details shown when someone taps a product picture on the public page, by product code (SKU).
// Leave a field blank ('' or []) to hide it.
//   about: short description · analysis: [['Crude protein (min)', '18.0%'], ...] from the bag tag
//   guarantee: your product guarantee · feeding: feeding tips
export const PRODUCT_INFO = {
  'PEL-58-BAG': { about: '', analysis: [], guarantee: '', feeding: '' },
  'PEL-14-BAG': { about: '', analysis: [], guarantee: '', feeding: '' },
};
