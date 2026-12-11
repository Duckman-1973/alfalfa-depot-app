# Alfalfa Inventory & Wholesale Orders

A web app with three kinds of logins:

| Who | What they can do |
|---|---|
| **You (Admin)** | See every order (with a live alert when a new one arrives), change order status, see inventory at every location, plan and track trucks, approve customers, set prices. |
| **Mexico partners (Partner)** | Enter inventory counts for the Mexico location (in Spanish or English), see the trucks scheduled to load, and mark them *Loading* / *Departed*. |
| **Customers** | Sign up, and once you approve them, see wholesale prices and live stock at St. Hedwig and Stephenville, then place orders (pickup or delivery). They can see their order history and cancel an order while it is still *New*. |

## How inventory moves

- **Partner count** → sets Mexico stock to what they typed (every change is logged).
- **Customer order** → deducts right away from the location they chose. If they order more than is on hand, the extra shows as a negative number (backorder) and the truck planner picks it up. You can turn backorders off in Setup.
- **Order cancelled** → the stock goes back.
- **Truck "Departed"** → load comes out of the origin (Mexico).
- **Truck "Delivered"** → load is added to the destination (St. Hedwig or Stephenville).
- **Truck planner** → for each Texas location it shows on hand, incoming trucks, your minimum level, and how much you need. The "Build truck for shortfall" button fills in a truck for you and shows the load weight against your truck capacity.

## Setup (about 20 minutes)

### 1. Supabase
1. Create a new project at supabase.com.
2. Go to **SQL Editor → New query**, paste everything in `supabase/schema.sql`, and click **Run**.
3. Go to **Project Settings → API** and copy the **Project URL** and the **anon public** key.
4. Open `config.js` and paste them in.

### 2. GitHub Pages (free hosting)
1. Create a new GitHub repository (e.g. `alfalfa-orders`) and upload all the files in this folder (keep the `supabase` folder too).
2. In the repo go to **Settings → Pages**, set **Source** to *Deploy from a branch*, branch `main`, folder `/ (root)`, then save. After a minute your site is live at `https://YOUR-USERNAME.github.io/alfalfa-orders/`.
3. Back in Supabase: **Authentication → URL Configuration**. Set **Site URL** to your GitHub Pages address and add it under **Redirect URLs** too. (This makes email confirmation and password-reset links come back to your site.)

### 3. Make yourself the admin
1. Open your site and **Create account**.
2. Confirm your email.
3. In Supabase **SQL Editor**, run (with your email):
   ```sql
   update public.profiles set role = 'admin', approved = true where email = 'you@example.com';
   ```
4. Reload the site. You'll see Orders, Inventory, Count, Trucks, Customers and Setup.

### 4. Finish setting it up
- **Products are grouped into Hay and Pellets.** "Add hay product" / "Add pellet product" puts the new one at the end of that section; use ▲ ▼ to move it where you want. Customers see the same order. **Delete** removes a product (if it's already on past orders or trucks it is hidden instead, so those records stay correct).
- **Pallet pricing (optional):** run `supabase-pallet-pricing.sql` once in the Supabase SQL Editor. A "Pallet rate (each)" column then appears in Setup: orders of a full pallet or more (e.g. 40+ bags) pay that rate on every bag; smaller orders pay the regular price.
- **Invoices:** every order has an **Invoice PDF** button (for you and the customer).
- **Invoice texts (optional):** run `supabase-invoice-texts.sql`, deploy `supabase/functions/send-invoice-text`, and add your Twilio keys (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM`) to the `app_secrets` table. Then enter the bookkeeper's cell in Setup. Marking an order **Completed** texts the customer and bookkeeper a link to the invoice; the **Text invoice** button resends it. Your Twilio number must be registered for business texting (A2P 10DLC).
- **Mexico count (optional):** run `supabase-mexico-count.sql` to get a "Mexico count" checkbox per product in Setup; unticked products (e.g. single 2-string bales) are hidden from the Mexico count. Mexico is always counted in whole pallets for bagged products.
- **Public front page:** shows every active product with a picture and its retail price (run `supabase-retail-prices.sql` to get a Retail column in Setup), plus Call / Text / Email buttons and your locations from `config.js` (CONTACT). Wholesale access is only through **Become an Ambassador** → you approve them on the Customers page → they see Ambassador pricing in the app.
- **Payments:** put your Venmo username, Cash App $cashtag and Zelle email/phone in `config.js` (PAYMENTS). Customers then see Pay with Venmo / Cash App buttons (amount filled in) and your Zelle address on their orders and invoices.
- **Setup page:** enter your wholesale prices (blank = "Call for price"), check the bale weights (3x4x8 is set to ~1,100 lb and 2-string to ~65 lb; change them to match your bales), and set your truck capacity (default 48,000 lb). If you sell 2-string bales by the bundle, rename the unit to "bundle" and set the weight per bundle.
- **Partners:** have each partner create an account, then on the **Customers** page set their role to **Partner** and click Save. They'll land on the inventory count screen and can switch to Spanish with the **ES** button.
- **Customers:** they sign up on the site; new sign-ups appear at the top of the **Customers** page. Tick **Approved** and click Save.
- **Inventory page:** set minimum stock levels for St. Hedwig and Stephenville so the truck planner knows what to suggest.

## Your daily routine
1. Open **Orders**. New orders are at the top, and the table shows the total each location needs for open orders.
2. Move each order along: New → Confirmed → Ready → Completed.
3. Open **Trucks**, look at the *Need* column, and build trucks for the shortfall. Partners in Mexico see them on their screen right away.

## Files
- `index.html`, `styles.css`, `app.js` — the website (no build step).
- `config.js` — your Supabase URL and public key.
- `schema.sql` — tables, security rules, and the order/inventory/truck logic.

## Security notes
- All the rules live in the database (Row Level Security), so even someone poking at the website code can't see other customers' orders, prices (unless approved), or change stock.
- The anon key in `config.js` is meant to be public. Never put the **service_role** key in this project.
- Customers place orders and partners enter counts only through database functions that check their role.
