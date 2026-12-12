import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import * as CFG from './config.js?v=202612120930';
const { SUPABASE_URL, SUPABASE_ANON_KEY } = CFG;
const PAY = CFG.PAYMENTS || {};
const CONTACT = CFG.CONTACT || {};
const PHOTOS = CFG.PRODUCT_PHOTOS || {};
const RETAIL = CFG.RETAIL_PRICES || {};
const INFO = CFG.PRODUCT_INFO || {};
const retailOf = p => {
  if (p?.retail_price != null && p.retail_price !== '') return Number(p.retail_price);
  if (RETAIL[p?.sku] != null) return Number(RETAIL[p.sku]);
  const text = `${p?.name || ''} ${p?.unit || ''}`.toLowerCase();
  const rule = (CFG.RETAIL_BY_NAME || []).find(r => r && r.match && text.includes(String(r.match).toLowerCase()));
  if (rule && Number(rule.price) > 0) return Number(rule.price);
  const rate = Number(CFG.RETAIL_TOTE_PER_LB) || 0, lb = Number(p?.lbs_per_unit) || 0;
  if (rate && lb && (p.category || '') === 'pellets' && /tote|super saco/i.test(`${p.unit} ${p.name}`)) return Math.round(rate * lb * 100) / 100;
  return null;
};
// Photo by product code first; otherwise pick by name for pellets ("1/4" → pellet photo, "5/8"/"nugget" → nugget photos).
const photoOf = p => {
  let u = PHOTOS[p?.sku];
  if (!u && (p?.category || '') === 'pellets') {
    const n = String(p.name || '').toLowerCase();
    if (/1\/4|quarter|\.25\b|\.250/.test(n)) u = 'assets/products/pellets-14-hand.jpg';
    else if (/5\/8|nugget|\.625/.test(n)) u = 'assets/products/nuggets-58-hand.jpg';
  }
  return u && /^assets\/[\w\/.-]+$/.test(u) ? u : null;
};

const notConfigured = SUPABASE_URL.includes('YOUR-PROJECT');
const sb = notConfigured ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const main = document.getElementById('main');
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
             set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

const S = { rcart: {}, rinfo: {}, user: null, profile: null, settings: {}, products: [], prices: {}, locations: [],
  lang: ls.get('lang') || 'en', tok: 0, authMode: 'signin', recovery: false, cart: {}, newOrders: 0,
  orderLoc: null, countLoc: null, invLoc: null, ordFilter: 'open', ordLoc: '', truckForm: null, channel: null };

// ---------------------------------------------------------------- i18n
const T = {
  en: {
    signin: 'Sign in', signup: 'Create account', become_amb: 'Become an Ambassador', email: 'Email', password: 'Password', business: 'Business name',
    contact: 'Contact name', phone: 'Phone', address: 'Delivery address', forgot: 'Forgot password?', signout: 'Sign out',
    nav_order: 'Place order', nav_my: 'My orders', nav_account: 'Account', nav_welcome: 'Welcome', nav_count: 'Count',
    nav_loads: 'Trucks', nav_orders: 'Orders', nav_inventory: 'Inventory', nav_trucks: 'Trucks', nav_customers: 'Customers', nav_followups: 'Check-ins', nav_setup: 'Setup',
    count_title: 'Inventory count', count_help: 'Type what you have on hand right now. Leave a row blank if it didn’t change — only rows you fill in are saved.',
    location: 'Location', product: 'Product', current: 'In stock now', newcount: 'New count', pallets: 'pallets', loose: 'loose',
    save_counts: 'Save counts', saved: 'Saved', nochange: 'Nothing to save — fill in at least one new count.', updated: 'updated',
    recent: 'Recent changes', loads_title: 'Trucks from Mexico',
    loads_help: 'Tap “Loading” while you load a truck and “Departed” when it leaves. Departed takes that load out of Mexico stock.',
    mark_loading: 'Loading', mark_departed: 'Departed', departed_confirm: 'Mark truck #{id} as departed? Its load will be removed from Mexico stock.',
    no_loads: 'No trucks scheduled right now.', ship: 'Ship date', eta: 'ETA', to: 'To', from: 'From', weight: 'Weight', status: 'Status',
    note: 'Note (optional)', per_pallet: '1 pallet = {n}', change: 'Change', when: 'When', reason: 'Reason', carrier: 'Carrier',
    none_yet: 'Nothing yet.', loading: 'Loading…', retry: 'Could not load data', new_qty: 'New qty',
    st_planned: 'Planned', st_loading: 'Loading', st_in_transit: 'On the road', st_delivered: 'Delivered', st_cancelled: 'Cancelled',
    st_new: 'New', st_confirmed: 'Confirmed', st_ready: 'Ready', st_completed: 'Completed',
    mx_bulk: 'Mexico is counted in bulk: pallets for bagged pellets, bundles and big bales.',
    r_count: 'Count', r_order: 'Order', r_order_cancel: 'Order cancelled', r_truck_out: 'Truck left', r_truck_in: 'Truck arrived', r_truck_return: 'Truck cancelled',
  },
  es: {
    signin: 'Iniciar sesión', signup: 'Crear cuenta', become_amb: 'Hazte Embajador', email: 'Correo', password: 'Contraseña', business: 'Nombre del negocio',
    contact: 'Nombre de contacto', phone: 'Teléfono', address: 'Dirección de entrega', forgot: '¿Olvidaste tu contraseña?', signout: 'Salir',
    nav_order: 'Hacer pedido', nav_my: 'Mis pedidos', nav_account: 'Cuenta', nav_welcome: 'Bienvenido', nav_count: 'Conteo',
    nav_loads: 'Camiones', nav_orders: 'Pedidos', nav_inventory: 'Inventario', nav_trucks: 'Camiones', nav_customers: 'Clientes', nav_followups: 'Seguimiento', nav_setup: 'Configuración',
    count_title: 'Conteo de inventario', count_help: 'Escribe lo que tienes ahora mismo. Deja en blanco lo que no cambió — solo se guardan las filas que llenes.',
    location: 'Ubicación', product: 'Producto', current: 'En existencia', newcount: 'Nuevo conteo', pallets: 'tarimas', loose: 'sueltos',
    save_counts: 'Guardar conteo', saved: 'Guardado', nochange: 'Nada que guardar — llena al menos un conteo nuevo.', updated: 'actualizado',
    recent: 'Cambios recientes', loads_title: 'Camiones desde México',
    loads_help: 'Toca “Cargando” mientras cargas un camión y “Salió” cuando se vaya. “Salió” descuenta la carga del inventario de México.',
    mark_loading: 'Cargando', mark_departed: 'Salió', departed_confirm: '¿Marcar el camión #{id} como salido? Su carga se descontará del inventario de México.',
    no_loads: 'No hay camiones programados por ahora.', ship: 'Fecha de salida', eta: 'Llegada estimada', to: 'Destino', from: 'Origen', weight: 'Peso', status: 'Estado',
    note: 'Nota (opcional)', per_pallet: '1 tarima = {n}', change: 'Cambio', when: 'Cuándo', reason: 'Motivo', carrier: 'Transportista',
    none_yet: 'Nada todavía.', loading: 'Cargando…', retry: 'No se pudieron cargar los datos', new_qty: 'Nueva cant.',
    st_planned: 'Programado', st_loading: 'Cargando', st_in_transit: 'En camino', st_delivered: 'Entregado', st_cancelled: 'Cancelado',
    st_new: 'Nuevo', st_confirmed: 'Confirmado', st_ready: 'Listo', st_completed: 'Completado',
    mx_bulk: 'México se cuenta a granel: tarimas para el pellet en saco, paquetes y pacas grandes.',
    r_count: 'Conteo', r_order: 'Pedido', r_order_cancel: 'Pedido cancelado', r_truck_out: 'Salió camión', r_truck_in: 'Llegó camión', r_truck_return: 'Camión cancelado',
  },
};
const t = (k, vars = {}) => (T[S.lang][k] ?? T.en[k] ?? k).replace(/\{(\w+)\}/g, (_, v) => vars[v] ?? '');

// ---------------------------------------------------------------- helpers
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const loc = () => (S.lang === 'es' ? 'es-MX' : 'en-US');
const num = n => Number(n || 0).toLocaleString(loc(), { maximumFractionDigits: 2 });
const money = n => (n == null || n === '' ? '—' : '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const day = d => (d ? new Date(String(d).length === 10 ? d + 'T00:00' : d).toLocaleDateString(loc(), { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
const stamp = d => (d ? new Date(d).toLocaleString(loc(), { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—');
const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const prod = id => S.products.find(p => p.id === Number(id));
const pname = p => (p ? (S.lang === 'es' && p.name_es ? p.name_es : p.name) : '?');
const punit = p => (p ? (S.lang === 'es' && p.unit_es ? p.unit_es : p.unit) : '');
const lname = id => S.locations.find(l => l.id === Number(id))?.name || '—';
const badge = s => `<span class="badge b-${esc(s)}">${esc(t('st_' + s))}</span>`;
const weightOf = items => Object.entries(items).reduce((a, [pid, q]) => a + (Number(q) || 0) * Number(prod(pid)?.lbs_per_unit || 0), 0);
const unitsWord = (p, q) => { const u = punit(p); return Number(q) === 1 || !u ? u : u.replace(/(\S+)$/, w => w + 's'); };
const qtyText = (p, q) => `${num(q)} ${esc(unitsWord(p, q))}${p?.units_per_pallet && q >= p.units_per_pallet ? ` <span class="muted small">(${num(q / p.units_per_pallet)} ${esc(q / p.units_per_pallet === 1 ? (S.lang === 'es' ? 'tarima' : 'pallet') : t('pallets'))})</span>` : ''}`;
// Price for q units. Buying a full pallet's worth or more (e.g. 40+ bags) gets the pallet rate on EVERY unit;
// fewer than that pay the regular unit price. Returns { amount, unpriced }.
function linePrice(p, q) {
  const n = Number(p?.units_per_pallet) || 0, rate = S.pallet[p?.id], unit = S.prices[p?.id];
  if (n && rate != null && q >= n) return { amount: q * Number(rate), unpriced: false };
  return { amount: q * Number(unit || 0), unpriced: q > 0 && unit == null };
}
const CATS = [['pellets', 'Pellets', 'Pellet'], ['hay', 'Hay', 'Heno']];   // display order: pellets first
const ICONS = {
  hay: '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><rect x="3" y="9" width="26" height="15" rx="2.5" fill="#e8c25a"/><path d="M3 14h26M3 19h26" stroke="#b8902e" stroke-width="1.2"/><path d="M11 9v15M21 9v15" stroke="#6b4f16" stroke-width="2"/></svg>',
  pellets: '<svg class="ico" viewBox="0 0 32 32" aria-hidden="true"><path d="M8 7h16l2 5v14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V12z" fill="#7fae5c"/><path d="M6 12h20" stroke="#4d7a35" stroke-width="1.5"/><circle cx="13" cy="19" r="1.6" fill="#2f5a22"/><circle cx="18" cy="17" r="1.6" fill="#2f5a22"/><circle cx="17" cy="22" r="1.6" fill="#2f5a22"/></svg>',
};
const catIcon = k => ICONS[k] || '';
// Products in display order: grouped by section (hay, then pellets), then by their sort number.
function groupedProducts(list) {
  return CATS.map(([key, en, es]) => [key, S.lang === 'es' ? es : en, list.filter(p => (p.category || 'hay') === key)]).filter(g => g[2].length);
}
const ordered = list => groupedProducts(list).flatMap(g => g[2]);
function priceLabel(p) {
  const unit = S.prices[p.id], pal = S.pallet[p.id];
  const a = unit == null ? '<span class="muted small">Call for price</span>' : `${money(unit)}<span class="muted small">/${esc(punit(p))}</span>`;
  return a + (p.units_per_pallet && pal != null ? `<div class="small">${money(pal)}<span class="muted">/${esc(punit(p))} for ${num(p.units_per_pallet)}+</span></div>` : '');
}
const role = () => S.profile?.role;
const isAdmin = () => role() === 'admin';
const smsConsentText = () => `Text me order updates and invoices from ${S.settings.company_name || 'us'}. About one text per order. Msg &amp; data rates may apply. Reply STOP to opt out, HELP for help. Optional — you can order without it.`;
const smsTermsLink = () => `<a href="/terms/#sms" target="_blank" rel="noopener">Terms &amp; Conditions</a> · <a href="/privacy/" target="_blank" rel="noopener">Privacy Policy</a>`;
const hasTexts = () => 'bookkeeper_phone' in (S.settings || {});
const fresh = tok => tok === S.tok;
const errText = e => {
  const m = e?.message || e?.error_description || String(e), c = e?.code || e?.error_code || '';
  const phone = CONTACT.phone || '(210) 889-4809';
  if (c === 'over_email_send_rate_limit' || /rate limit|only request this after/i.test(m)) return `Our sign-up system is busy right now. Please wait a few minutes and try again, or call or text us at ${phone}.`;
  if (c === 'email_not_confirmed' || /email not confirmed/i.test(m)) return 'Please confirm your email first: open the email we sent you and tap the link, then sign in. No email? Check spam, or call us.';
  if (c === 'invalid_credentials' || /invalid login credentials/i.test(m)) return 'That email and password don’t match. Check for typos, or tap “Forgot password?”.';
  if (c === 'user_already_exists' || /already registered/i.test(m)) return 'That email already has an account. Sign in instead, or tap “Forgot password?”.';
  if (c === 'weak_password' || /password should be/i.test(m)) return 'Please choose a longer password (at least 6 characters).';
  if (c === 'email_address_invalid' || /email address .* is invalid/i.test(m)) return 'That email address doesn’t look right. Please check it.';
  return m;
};
let toastTimer;
function toast(msg, bad = false) {
  const el = document.getElementById('toast');
  el.textContent = msg; el.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.className = ''), bad ? 6000 : 3200);
}
function labelStacks() {
  main.querySelectorAll('table.stack').forEach(tb => {
    const heads = [...(tb.tHead?.rows[0]?.cells || [])].map(c => c.textContent.trim());
    tb.querySelectorAll('tbody tr').forEach(tr => [...tr.cells].forEach((c, i) => (c.dataset.l = heads[i] || '')));
  });
}
async function must(q) { const { data, error } = await q; if (error) throw error; return data; }
function failBox(e) { return `<div class="err">${esc(t('retry'))}: ${esc(errText(e))}</div>`; }
async function busy(btn, fn) {
  if (btn) btn.disabled = true;
  try { await fn(); } catch (e) { toast(errText(e), true); } finally { if (btn && btn.isConnected) btn.disabled = false; }
}

// ---------------------------------------------------------------- boot & session
let lastUid;
async function boot() {
  document.getElementById('langBtn').onclick = () => { S.lang = S.lang === 'en' ? 'es' : 'en'; ls.set('lang', S.lang); render(); };
  document.getElementById('signOutBtn').onclick = async () => { await sb.auth.signOut(); location.hash = ''; };
  document.getElementById('wholesaleBtn').onclick = () => document.getElementById('wholesale')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (notConfigured) {
    main.innerHTML = `<div class="card auth"><h2>Almost there</h2><p>Open <b>config.js</b> and paste your Supabase project URL and anon key, then reload. See README.md for the full setup.</p></div>`;
    return;
  }
  window.addEventListener('hashchange', render);
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') S.recovery = true;
    setTimeout(() => onSession(session, ev), 0);
  });
}

async function onSession(session, ev) {
  const uid = session?.user?.id || null;
  if (uid === lastUid && ev !== 'USER_UPDATED' && ev !== 'PASSWORD_RECOVERY') return;
  lastUid = uid; S.user = session?.user || null;
  try { await loadCommon(); } catch (e) { main.innerHTML = failBox(e); return; }
  watchOrders();
  render();
}

async function loadCommon() {
  const [st, pr] = await Promise.all([
    sb.from('settings').select('*').eq('id', 1).maybeSingle(),
    sb.from('products').select('*').order('sort').order('id'),
  ]);
  if (pr.error) throw pr.error;
  S.settings = st.data || {}; S.products = pr.data || [];
  S.profile = null; S.prices = {}; S.pallet = {}; S.hasPallet = false; S.locations = [];
  if (S.user) {
    const [pf, pp, lo] = await Promise.all([
      sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle(),
      sb.from('product_prices').select('*'),
      sb.from('locations').select('*').order('sort').order('id'),
    ]);
    S.profile = pf.data; S.locations = lo.data || [];
    (pp.data || []).forEach(r => { S.prices[r.product_id] = r.wholesale_price; S.pallet[r.product_id] = r.pallet_price ?? null; if ('pallet_price' in r) S.hasPallet = true; });
  }
  document.getElementById('brandName').textContent = S.settings.company_name || 'Alfalfa Depot';
  document.title = S.settings.company_name || 'Alfalfa Wholesale';
}

async function countPending() {
  try {
    const { count } = await sb.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'customer').eq('approved', false).eq('archived', false);
    const was = S.pendingSignups; S.pendingSignups = count || 0;
    if (S.route === 'orders' && was !== S.pendingSignups) render(); else renderTop();
  } catch {}
}
function watchOrders() {
  if (S.channel) { sb.removeChannel(S.channel); S.channel = null; }
  if (!isAdmin()) return;
  countPending();
  S.channel = sb.channel('new-orders')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'profiles' }, payload => {
      toast(`New Ambassador sign-up: ${payload.new.business_name || payload.new.contact_name || payload.new.email || ''} — see Customers`);
      countPending();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, payload => {
      S.newOrders++; toast(`New order #${payload.new.id}`);
      if (S.route === 'orders') render(); else renderTop();
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'retail_requests' }, payload => {
      S.newOrders++; toast(`New retail order from ${payload.new.name || 'a customer'}`);
      if (S.route === 'orders') render(); else renderTop();
    }).subscribe();
}

// ---------------------------------------------------------------- routing
function routesFor() {
  if (!S.profile) return [];
  if (role() === 'admin') return ['orders', 'followups', 'inventory', 'count', 'trucks', 'customers', 'setup', 'order'];
  if (role() === 'partner') return ['count', 'loads'];
  if (S.profile.approved) return ['order', 'my', 'account'];
  return ['welcome'];
}
const VIEWS = {};
const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TAB_ICONS = {
  order: ic('<path d="M3 4h2l2.4 11h11L21 7H6.2"/><circle cx="9" cy="19.5" r="1.4"/><circle cx="17" cy="19.5" r="1.4"/>'),
  my: ic('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
  account: ic('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  welcome: ic('<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>'),
  orders: ic('<path d="M4 13l2-8h12l2 8v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h5l1 2h4l1-2h5"/>'),
  inventory: ic('<path d="M3 8l9-5 9 5-9 5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>'),
  count: ic('<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 11l2 2 4-4M9 17h6"/>'),
  trucks: ic('<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  loads: ic('<path d="M2 6h11v10H2zM13 9h4l4 4v3h-8"/><circle cx="6" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  followups: ic('<path d="M6 3h12v18l-6-4-6 4z"/><path d="M9 8h6M9 12h4"/>'),
  customers: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5c2.5 0 4.5 1.3 5.5 4"/>'),
  setup: ic('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'),
};
function renderTop() {
  document.getElementById('langBtn').textContent = S.lang === 'en' ? 'ES' : 'EN';
  const sub = !S.profile ? '' : role() === 'admin' ? 'Admin' : role() === 'partner' ? (S.lang === 'es' ? 'Socio' : 'Partner') : S.profile.approved ? 'Ambassador Pricing' : 'Ambassador application pending';
  const bs = document.getElementById('brandSub'); bs.textContent = sub; bs.hidden = !sub;
  const so = document.getElementById('signOutBtn'); so.hidden = !S.user; so.textContent = t('signout');
  const wl = document.getElementById('wholesaleBtn'); if (wl) wl.hidden = !!S.user || notConfigured;
  document.getElementById('whoName').textContent = S.profile ? (S.profile.business_name || S.profile.contact_name || S.profile.email || '') : '';
  const routes = routesFor();
  const label = r => r === 'order' && isAdmin() ? 'Test order' : t('nav_' + r);
  document.getElementById('tabbar').innerHTML = routes.length > 1 ? routes.map(r => `<a href="#${r}" class="${r === S.route ? 'on' : ''}">${TAB_ICONS[r] || ''}<span>${esc(label(r))}</span>${r === 'orders' && S.newOrders ? `<i class="dot"></i>` : ''}${r === 'customers' && S.pendingSignups ? `<i class="num" aria-label="${S.pendingSignups} waiting for approval">${S.pendingSignups > 99 ? '99+' : S.pendingSignups}</i>` : ''}</a>`).join('') : '';
  document.body.classList.toggle('has-tabs', routes.length > 1);
  document.getElementById('nav').innerHTML = routes.map(r =>
    `<a href="#${r}" class="${r === S.route ? 'on' : ''}">${esc(r === 'order' && isAdmin() ? 'Test order' : t('nav_' + r))}${r === 'orders' && S.newOrders ? ` <span class="badge b-new">${S.newOrders}</span>` : ''}${r === 'customers' && S.pendingSignups ? ` <span class="badge b-new">${S.pendingSignups}</span>` : ''}</a>`).join('');
}
function render() {
  S.tok++; main.onclick = main.oninput = main.onchange = main.onsubmit = null;
  if (notConfigured) return;
  if (new URLSearchParams(location.search).get('terms') === 'sms') { S.route = ''; renderTop(); return viewSmsTerms(); }
  const invTok = new URLSearchParams(location.search).get('invoice');
  if (invTok) { S.route = ''; renderTop(); return viewPublicInvoice(invTok); }
  if (S.recovery) { S.route = ''; renderTop(); return viewReset(); }
  if (!S.user) { S.route = ''; renderTop(); return viewAuth(); }
  if (!S.profile) {
    renderTop();
    main.innerHTML = `<div class="card auth"><h2>Account not set up</h2><p>Your login worked but no profile was found. Make sure supabase/schema.sql was run before you signed up, then ask the admin to add your profile.</p></div>`;
    return;
  }
  const routes = routesFor(); const want = location.hash.slice(1);
  S.route = routes.includes(want) ? want : routes[0];
  if (S.route === 'orders') S.newOrders = 0;
  renderTop();
  Promise.resolve(VIEWS[S.route]()).catch(e => { main.innerHTML = failBox(e); });
}

// ---------------------------------------------------------------- auth
function catalogHtml(showPrices) {
  return `<ul class="cat">${ordered(S.products.filter(p => p.active)).map(p => `<li>${catIcon(p.category || 'hay')}<b>${esc(pname(p))}</b>
    <span class="muted small"> · ${esc(punit(p))}${p.lbs_per_unit ? ` · ~${num(p.lbs_per_unit)} lb` : ''}${p.units_per_pallet ? ` · ${num(p.units_per_pallet)} per pallet` : ''}</span>
    ${showPrices ? `<span style="float:right">${money(S.prices[p.id])}</span>` : ''}</li>`).join('') || `<li class="muted">—</li>`}</ul>`;
}
const HERO_ART = `<svg class="hero-art" viewBox="0 0 420 300" aria-hidden="true">
  <defs><linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d77f"/><stop offset="1" stop-color="#d9b04c"/></linearGradient>
  <g id="hbale"><rect width="120" height="56" rx="8" fill="url(#hb)"/><path d="M38 0v56M82 0v56" stroke="#8a6a24" stroke-width="3.5" opacity=".8"/></g></defs>
  <ellipse cx="210" cy="268" rx="190" ry="14" fill="#1d3b24" opacity=".12"/>
  <use href="#hbale" x="20" y="196"/><use href="#hbale" x="150" y="196"/><use href="#hbale" x="280" y="196"/>
  <use href="#hbale" x="85" y="132"/><use href="#hbale" x="215" y="132"/><use href="#hbale" x="150" y="68"/>
</svg>`;

// Product thumbnails: clean drawings picked by product type.
function thumb(p) {
  if (photoOf(p)) return `<img class="thumb photo" src="${photoOf(p)}" alt="${esc(pname(p))}" loading="lazy">`;
  const u = String(p.unit || '').toLowerCase(), lb = Number(p.lbs_per_unit) || 0, hay = (p.category || 'hay') === 'hay';
  const g = `<defs><linearGradient id="tg${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3d77f"/><stop offset="1" stop-color="#d6ab45"/></linearGradient>
    <linearGradient id="tp${p.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f1e6"/><stop offset="1" stop-color="#ddd6c0"/></linearGradient>
    <pattern id="th${p.id}" patternContentUnits="objectBoundingBox" width="1" height="1"><image href="assets/products/alfalfa-hay.jpg" width="1" height="1" preserveAspectRatio="xMidYMid slice"/></pattern></defs>`;
  const bale = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(10, h / 5)}" fill="url(#th${p.id})" stroke="#4d5c2a" stroke-opacity=".35" stroke-width="1.5"/><path d="M${x + w * .32} ${y}v${h}M${x + w * .68} ${y}v${h}" stroke="#f1e6c4" stroke-width="${h < 40 ? 2 : 3}" opacity=".9"/>`;
  let art;
  if (hay && /bundle|paquete/.test(u + ' ' + (p.name || '').toLowerCase())) art = [0, 1, 2].map(r => [0, 1, 2].map(c => bale(28 + c * 50 - (r % 2) * 0, 108 - r * 30, 46, 26)).join('')).join('') + '<path d="M24 140h160" stroke="#8a6a24" stroke-width="2" opacity=".3"/>';
  else if (hay && lb >= 400) art = bale(26, 62, 160, 84);
  else if (hay) art = bale(56, 84, 100, 52);
  else if (/tote|saco/.test(u) && lb >= 1000) art = `<path d="M44 60h124l8 86a8 8 0 0 1-8 9H44a8 8 0 0 1-8-9z" fill="url(#tp${p.id})"/><path d="M64 60c0-22 12-30 18-30M148 60c0-22-12-30-18-30" stroke="#b8ae92" stroke-width="5" fill="none"/><rect x="72" y="92" width="68" height="34" rx="6" fill="#1f6f3a"/><text x="106" y="114" font-size="15" font-weight="700" fill="#fff" text-anchor="middle" font-family="Inter,sans-serif">${num(lb)} lb</text>`;
  else art = `<path d="M70 44h72l10 22v82a8 8 0 0 1-8 8H68a8 8 0 0 1-8-8V66z" fill="url(#tp${p.id})"/><path d="M60 66h92" stroke="#b8ae92" stroke-width="2"/><rect x="76" y="90" width="60" height="30" rx="6" fill="#1f6f3a"/><text x="106" y="110" font-size="14" font-weight="700" fill="#fff" text-anchor="middle" font-family="Inter,sans-serif">${num(lb || 50)} lb</text>`;
  return `<svg class="thumb" viewBox="0 0 212 170" aria-hidden="true">${g}<rect width="212" height="170" rx="16" fill="${hay ? '#eef4e6' : '#eaf2ec'}"/><ellipse cx="106" cy="152" rx="80" ry="7" fill="#1d3b24" opacity=".1"/>${art}</svg>`;
}
function productSheet(p) {
  const info = INFO[p.sku] || {}, r = retailOf(p);
  const pic = photoOf(p) ? `<img class="sheet-img" src="${photoOf(p)}" alt="${esc(pname(p))}">` : thumb(p);
  const rows = (info.analysis || []).filter(x => x && x[0]);
  return `<div class="sheet-back" data-close="1"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(pname(p))}">
    <button type="button" class="sheet-x" data-close="1" aria-label="Close">×</button>
    ${pic}
    <div class="sheet-body">
      <h2>${esc(pname(p))}</h2>
      <p class="muted">${p.lbs_per_unit ? `About ${num(p.lbs_per_unit)} lb per ${esc(punit(p))}` : ''}${p.units_per_pallet ? ` · ${num(p.units_per_pallet)} per pallet` : ''}</p>
      <p class="pitem-price">${r != null ? `<span class="price">${money(r)}</span><span class="muted"> per ${esc(punit(p))} retail</span>` : '<span class="muted">Call for retail pricing</span>'}</p>
      ${info.about ? `<p>${esc(info.about)}</p>` : ''}
      ${rows.length ? `<h3>Guaranteed analysis</h3><table class="analysis"><tbody>${rows.map(x => `<tr><td>${esc(x[0])}</td><td class="n">${esc(x[1] || '')}</td></tr>`).join('')}</tbody></table>` : `<p class="muted small">Call or text ${esc(CONTACT.phone || 'us')} for the full feed analysis.</p>`}
      ${info.guarantee ? `<h3>Our guarantee</h3><p>${esc(info.guarantee)}</p>` : ''}
      ${info.feeding ? `<h3>Feeding</h3><p>${esc(info.feeding)}</p>` : ''}
      <button type="button" class="big wide" data-addone="${p.id}">Add to order</button>
    </div></div></div>`;
}

function storefront() {
  const prods = ordered(S.products.filter(p => p.active));
  const telDigits = String(CONTACT.phone || '').replace(/[^\d+]/g, '');
  const locs = (CONTACT.locations || []).filter(l => l.name);
  const retail = p => retailOf(p) != null ? `<span class="price">${money(retailOf(p))}</span><span class="muted"> per ${esc(punit(p))}</span>` : '<span class="muted">Call for retail pricing</span>';
  return `<section id="products" class="store">
      <h2 class="store-title">Our products</h2>
      ${groupedProducts(prods).map(([key, label, list]) => `<h3 class="grp-title">${catIcon(key)}${esc(label)}</h3>
        <div class="pgrid">${list.map(p => `<article class="pitem"><button type="button" class="pitem-open" data-info="${p.id}" aria-label="Details for ${esc(pname(p))}">${thumb(p)}<span class="pitem-more">Details</span></button><div class="pitem-body"><h3>${esc(pname(p))}</h3>
          <p class="muted small">${p.lbs_per_unit ? `About ${num(p.lbs_per_unit)} lb per ${esc(punit(p))}` : ''}${p.units_per_pallet ? ` · ${num(p.units_per_pallet)} per pallet` : ''}</p>
          <p class="pitem-price">${retail(p)}</p>
          <div class="pitem-qty">${stepper('rq', S.rcart[p.id] || '', `${punit(p)}s of ${pname(p)}`).replace('class="rq"', `class="rq" data-pid="${p.id}"`)}</div></div></article>`).join('')}</div>`).join('') || '<p class="muted">Products coming soon.</p>'}
    </section>
    <section id="request" class="card request">
      <h2>Order for pickup</h2>
      <p class="muted">Use the − / + buttons on the products above, fill this in, and tap <b>Send order request</b>. We'll text you to confirm. You pay at pickup. Retail orders are under a pallet; for 40+ bags, become an Ambassador.</p>
      <div id="rq_summary"></div>
      <form id="rqForm">
        <div class="row"><div><label for="rq_name">Your name</label><input id="rq_name" required autocomplete="name" value="${esc(S.rinfo.name || '')}"></div>
          <div><label for="rq_phone">Phone number</label><input id="rq_phone" type="tel" required autocomplete="tel" value="${esc(S.rinfo.phone || '')}"></div>
          <div><label for="rq_email">Email</label><input id="rq_email" type="email" required autocomplete="email" value="${esc(S.rinfo.email || '')}"></div></div>
        <label style="margin-top:12px">Pick up at</label>
        <div class="seg" role="radiogroup">${locs.map((l, i) => `<label class="seg-opt"><input type="radio" name="rq_loc" value="${esc(l.name)}" ${(S.rinfo.loc ? S.rinfo.loc === l.name : i === 0) ? 'checked' : ''}><span>${esc(l.name)}</span></label>`).join('')}</div>
        <p><label for="rq_date">What day do you want to pick up?</label><input id="rq_date" type="date" min="${today()}" value="${esc(S.rinfo.date || '')}"></p>
        <div class="seg two" role="radiogroup" aria-label="Time of day">${[['Morning', 'Morning'], ['Afternoon', 'Afternoon']].map(([v, lab]) => `<label class="seg-opt"><input type="radio" name="rq_part" value="${v}" ${S.rinfo.part === v ? 'checked' : ''}><span>${lab}</span></label>`).join('')}</div>
        <p><label for="rq_notes">Notes (optional)</label><input id="rq_notes" placeholder="Trailer, questions, anything else" value="${esc(S.rinfo.notes || '')}"></p>
        <button type="submit" class="big wide">Send order request</button>
        <p class="muted small" style="text-align:center;margin-top:10px">Opens your text messages with the order filled in, addressed to ${esc(CONTACT.phone || 'us')}. Just hit send.</p>
      </form>
    </section>
    <section id="contact" class="card contact">
      <h2>Ready to order? Contact us</h2>
      <p class="muted">Call or text and we'll get your order loaded. Phone and text orders are at retail prices.</p>
      <div class="contact-btns">
        ${telDigits ? `<a class="btn big" href="tel:${esc(telDigits)}">Call ${esc(CONTACT.phone)}</a><a class="btn big light-btn" href="sms:${esc(telDigits)}">Send a text</a>` : ''}
        ${CONTACT.email ? `<a class="btn big light-btn" href="mailto:${esc(CONTACT.email)}">Email ${esc(CONTACT.email)}</a>` : ''}
      </div>
      ${locs.length ? `<div class="locs">${locs.map(l => `<div class="loc"><b>${esc(l.name)}</b>${l.address ? `<span>${esc(l.address)}</span><a href="https://maps.google.com/?q=${encodeURIComponent(l.address)}" target="_blank" rel="noopener">Directions</a>` : ''}${l.hours ? `<span class="muted">${esc(l.hours)}</span>` : ''}</div>`).join('')}</div>` : ''}
      <div class="amb-row"><a class="btn big" href="#wholesale" data-mode="signup">Become an Ambassador</a>
        <p class="muted small">Get Ambassador pricing when you order in the app.</p></div>
    </section>`;
}

function viewAuth() {
  const partnerLink = new URLSearchParams(location.search).has('partner');
  if (partnerLink) S.authMode = 'signin';
  const up = S.authMode === 'signup';
  main.innerHTML = `<section class="landing">
      <div class="landing-text"><h1 class="logo-h1"><img src="assets/logo.png" alt="Alfalfa Depot — Performance Forage" width="1100" height="412"></h1>
        <p class="tagline">Premium alfalfa hay &amp; pellets for ranchers, trainers and feed stores, stocked in St. Hedwig and Stephenville, Texas.</p>
        <div class="btns hero-btns"><a class="btn big" href="#contact" data-jump="contact">Contact us</a></div></div>
    </section>
    ${storefront()}
    <div id="wholesale" class="hero wholesale">
    <div class="card amb"><h2>Become an Ambassador</h2><p>Ambassadors get <b>wholesale pricing</b>, live stock at each location and online ordering from their phone.</p>
      <ol class="amb-steps"><li>Tap <b>Become an Ambassador</b> and fill in your details.</li><li>We review and approve your account.</li><li>Sign in any time to see wholesale prices and order.</li></ol>
      <p class="muted small">Already an Ambassador? Just sign in.</p></div>
    <div class="card auth-card">
      <div class="tabs"><button type="button" data-mode="signin" class="${up ? '' : 'on'}">${t('signin')}</button>
        <button type="button" data-mode="signup" class="${up ? 'on' : ''}">${t('become_amb')}</button></div>
      <form id="authForm">
        ${up ? `<p><label for="a_bus">${t('business')}</label><input id="a_bus" required autocomplete="organization"></p>
          <p><label for="a_con">${t('contact')}</label><input id="a_con" required autocomplete="name"></p>
          <p><label for="a_ph">${t('phone')}</label><input id="a_ph" type="tel" required autocomplete="tel"></p>
          <p><label style="display:flex;gap:10px;align-items:flex-start;font-weight:500;color:var(--ink)"><input id="a_sms" type="checkbox" style="flex:none;margin-top:2px"> <span>${smsConsentText()} ${smsTermsLink()}</span></label></p>` : ''}
        <p><label for="a_em">${t('email')}</label><input id="a_em" type="email" required autocomplete="email"></p>
        <p><label for="a_pw">${t('password')}</label><input id="a_pw" type="password" required minlength="8" autocomplete="${up ? 'new-password' : 'current-password'}"></p>
        <div id="authMsg"></div>
        <button type="submit" class="big wide">${up ? t('become_amb') : t('signin')}</button>
      </form>
      ${up ? '' : `<p class="small"><a href="#" id="forgot">${t('forgot')}</a></p>`}
    </div></div>`;
  // Partner link (alfalfadepot.com/?partner): just the logo and sign-in, no prices, storefront or Ambassador signup.
  if (partnerLink) {
    main.querySelectorAll('#products, #contact, .landing .tagline, .landing .hero-btns, .amb, .auth-card .tabs').forEach(el => el.remove());
    main.querySelectorAll('section, .card').forEach(el => { if (!el.closest('.landing') && !el.closest('.auth-card') && !el.querySelector('.auth-card')) el.remove(); });
    const ac = main.querySelector('.auth-card');
    if (ac) ac.insertAdjacentHTML('afterbegin', '<h2>Partner sign in</h2><p class="muted small">Use the email and password Alfalfa Depot set up for you.</p>');
  }
  const msg = (h, bad) => (document.getElementById('authMsg').innerHTML = `<div class="${bad ? 'err' : 'note'}">${esc(h)}</div>`);
  // ----- retail order request (no login): builds a text message to the business
  const rprods = ordered(S.products.filter(p => p.active));
  const rTotal = () => {
    const lines = rprods.filter(p => S.rcart[p.id] > 0).map(p => ({ p, q: S.rcart[p.id], price: retailOf(p) }));
    const priced = lines.filter(l => l.price != null), total = priced.reduce((s, l) => s + l.q * l.price, 0);
    return { lines, total, allPriced: priced.length === lines.length };
  };
  const rDraw = () => {
    const { lines, total, allPriced } = rTotal(), box = f_('rq_summary'); if (!box) return;
    box.innerHTML = lines.length ? `<ul class="items">${lines.map(l => `<li><span>${qtyText(l.p, l.q)} — ${esc(pname(l.p))}</span><span>${l.price != null ? money(l.q * l.price) : 'price by text'}</span></li>`).join('')}</ul>
      <div class="total-row"><span>Retail total${allPriced ? '' : ' (so far)'}</span><span class="total">${money(total)}</span></div>` : '<p class="note">Nothing added yet — tap + on the products above.</p>';
    main.querySelectorAll('.pitem').forEach(c => c.classList.toggle('picked', Number(c.querySelector('.rq')?.value) > 0));
  };
  const rSave = () => { S.rinfo = { name: f_('rq_name')?.value || '', phone: f_('rq_phone')?.value || '', email: f_('rq_email')?.value || '', date: f_('rq_date')?.value || '', part: main.querySelector('input[name=rq_part]:checked')?.value || '', notes: f_('rq_notes')?.value || '', loc: main.querySelector('input[name=rq_loc]:checked')?.value || '' }; };
  // Retail is under a pallet: 40+ bags means Ambassador pricing, so cap at one less and point them to sign up.
  const rSet = (inp, want) => {
    const p = prod(inp.dataset.pid), n = Number(p?.units_per_pallet) || 0;
    let v = Math.max(0, Math.floor(Number(want) || 0)), capped = false;
    if (n && v >= n) { v = n - 1; capped = true; }
    inp.value = v || ''; S.rcart[inp.dataset.pid] = v;
    const card = inp.closest('.pitem'); card.querySelector('.pal-prompt')?.remove();
    if (capped) card.querySelector('.pitem-body').insertAdjacentHTML('beforeend', `<div class="pal-prompt"><b>Buying a pallet or more?</b> ${num(n)}+ ${esc(unitsWord(p, 2))} get pallet pricing for Ambassadors.<a class="btn" href="#wholesale" data-mode="signup">Become an Ambassador</a></div>`);
    rDraw();
  };
  rDraw();
  // product details sheet (lives outside main): close, or add one to the order
  document.onclick = ev => {
    if (!document.querySelector('.sheet-back')) return;
    const add = ev.target.closest('[data-addone]');
    if (add) { const inp = main.querySelector(`.rq[data-pid="${add.dataset.addone}"]`); if (inp) rSet(inp, (Number(inp.value) || 0) + 1); }
    if (add || ev.target.closest('[data-close]') === ev.target || ev.target.matches('.sheet-x')) { document.querySelector('.sheet-back')?.remove(); document.body.classList.remove('sheet-open'); if (add) { toast('Added to your order'); } }
  };
  document.onkeydown = ev => { if (ev.key === 'Escape' && document.querySelector('.sheet-back')) { document.querySelector('.sheet-back').remove(); document.body.classList.remove('sheet-open'); } };
  main.oninput = e => {
    if (e.target.classList.contains('rq')) rSet(e.target, e.target.value);
    if (e.target.closest('#rqForm')) rSave();
  };
  main.onclick = async e => {
    const op = e.target.closest('[data-info]');
    if (op) { const p = prod(op.dataset.info); if (p) { document.body.insertAdjacentHTML('beforeend', productSheet(p)); document.body.classList.add('sheet-open'); } return; }
    const st = e.target.closest('.pitem .step');
    if (st) { const inp = st.parentElement.querySelector('.rq'); rSet(inp, (Number(inp.value) || 0) + Number(st.dataset.d)); return; }
    const j = e.target.closest('[data-jump]');
    if (j) { e.preventDefault(); document.getElementById(j.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const m = e.target.closest('[data-mode]');
    if (m) { S.authMode = m.dataset.mode; viewAuth(); document.getElementById('wholesale')?.scrollIntoView({ block: 'start' }); }
    if (e.target.id === 'forgot') {
      e.preventDefault();
      const email = document.getElementById('a_em').value.trim();
      if (!email) return msg('Type your email above first.', true);
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      error ? msg(errText(error), true) : msg('Check your email for a link to reset your password.');
    }
  };
  main.onsubmit = async e => {
    e.preventDefault();
    if (e.target.id === 'rqForm') {
      rSave();
      const { lines, total, allPriced } = rTotal(), info = S.rinfo;
      const dayTxt = info.date ? new Date(info.date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '';
      info.when = [dayTxt, info.part].filter(Boolean).join(', ');
      if (!lines.length) { toast('Add at least one product with the + buttons.', true); f_('products')?.scrollIntoView({ behavior: 'smooth' }); return; }
      const body = [`Order request — ${S.settings.company_name || 'Alfalfa Depot'}`,
        ...lines.map(l => `• ${l.q} ${unitsWord(l.p, l.q)} — ${l.p.name}${l.price != null ? ` (${money(l.q * l.price)})` : ''}`),
        `Retail total: ${money(total)}${allPriced ? '' : ' + items priced by text'}`,
        `Pick up at: ${info.loc}`, info.when ? `When: ${info.when}` : '', `Name: ${info.name}`, `Phone: ${info.phone}`, `Email: ${info.email}`, info.notes ? `Notes: ${info.notes}` : ''].filter(Boolean).join('\n');
      const to = String(CONTACT.phone || '').replace(/[^\d+]/g, '');
      if (!to) return toast('Text ordering is not set up yet — please call us.', true);
      // Also save it to the admin's Orders screen (retail prices only). Never block the text if this fails.
      try {
        await Promise.race([sb.rpc('submit_retail_request', { p_name: info.name, p_phone: info.phone, p_email: info.email, p_location: info.loc,
          p_date: info.date || null, p_part: info.part || '', p_notes: info.notes || '', p_items: lines.map(l => ({ product_id: l.p.id, qty: l.q })) }),
          new Promise(r => setTimeout(r, 4000))]);
      } catch {}
      location.href = `sms:${to.length === 10 ? '+1' + to : to}?&body=${encodeURIComponent(body)}`;
      return;
    }
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    const email = document.getElementById('a_em').value.trim(), password = document.getElementById('a_pw').value;
    try {
      if (up) {
        const { data, error } = await sb.auth.signUp({ email, password, options: {
          emailRedirectTo: location.origin + location.pathname,
          data: { business_name: document.getElementById('a_bus').value.trim(), contact_name: document.getElementById('a_con').value.trim(), phone: document.getElementById('a_ph').value.trim(),
            sms_opt_in: document.getElementById('a_sms').checked, sms_opt_in_at: document.getElementById('a_sms').checked ? new Date().toISOString() : null } } });
        if (error) throw error;
        if (!data.session) msg('Thanks! Check your email to confirm it, then sign in. We’ll approve your Ambassador account shortly.');
      } else {
        const { error } = await sb.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (err) { msg(errText(err), true); } finally { btn.disabled = false; }
  };
}
function viewReset() {
  main.innerHTML = `<div class="card auth"><h2>Set a new password</h2><form id="rf">
    <p><label for="np">${t('password')}</label><input id="np" type="password" minlength="8" required autocomplete="new-password"></p>
    <button type="submit">Save password</button></form></div>`;
  main.onsubmit = async e => {
    e.preventDefault();
    const { error } = await sb.auth.updateUser({ password: document.getElementById('np').value });
    if (error) return toast(errText(error), true);
    S.recovery = false; history.replaceState(null, '', location.pathname); toast('Password updated'); render();
  };
}

// ---------------------------------------------------------------- customer: account & welcome
function accountForm() {
  const p = S.profile;
  return `<form id="acct" class="card"><h2>${t('nav_account')}</h2>
    <div class="row"><div><label for="f_bus">${t('business')}</label><input id="f_bus" value="${esc(p.business_name)}"></div>
    <div><label for="f_con">${t('contact')}</label><input id="f_con" value="${esc(p.contact_name)}"></div>
    <div><label for="f_ph">${t('phone')}</label><input id="f_ph" type="tel" value="${esc(p.phone)}"></div></div>
    <p><label for="f_ad">${t('address')}</label><textarea id="f_ad">${esc(p.address)}</textarea></p>
    <p><label style="display:flex;gap:10px;align-items:flex-start;font-weight:500;color:var(--ink)"><input id="f_sms" type="checkbox" style="flex:none;margin-top:2px" ${S.user?.user_metadata?.sms_opt_in ? 'checked' : ''}> <span>${smsConsentText()} ${smsTermsLink()}</span></label></p>
    <p class="muted small">${t('email')}: ${esc(p.email)}</p><button type="submit">Save</button></form>`;
}
function bindAccount() {
  main.onsubmit = async e => {
    if (e.target.id !== 'acct') return;
    e.preventDefault();
    await busy(e.target.querySelector('button'), async () => {
      const val = id => f_(id).value.trim();
      const patch = { business_name: val('f_bus'), contact_name: val('f_con'), phone: val('f_ph'), address: val('f_ad') };
      await must(sb.from('profiles').update(patch).eq('id', S.user.id));
      const sms = f_('f_sms').checked;
      if (sms !== !!S.user.user_metadata?.sms_opt_in) {
        const { data, error } = await sb.auth.updateUser({ data: { sms_opt_in: sms, [sms ? 'sms_opt_in_at' : 'sms_opt_out_at']: new Date().toISOString() } });
        if (error) throw error;
        S.user = data.user;
      }
      Object.assign(S.profile, patch); renderTop(); toast(t('saved'));
    });
  };
}
function f_(id) { return document.getElementById(id); }

VIEWS.welcome = () => {
  main.innerHTML = `<div class="note"><b>Thanks for applying to be an Ambassador!</b> We're reviewing your account. Once it's approved you'll see wholesale prices and can place orders right here.</div>
    <div class="grid2">${accountForm()}<div class="card"><h2>Products</h2>${catalogHtml(false)}</div></div>`;
  bindAccount();
};
VIEWS.account = () => { main.innerHTML = accountForm(); bindAccount(); };

// ---------------------------------------------------------------- customer: place order
// Order-form card for one product. Products sold on pallets get two choices — "pallet of N" and single units —
// that both draw on the same stock (counted in units).
const stepper = (cls, val, lab) => `<div class="stepper"><button type="button" class="step" data-d="-1" aria-label="Less ${esc(lab)}">−</button><input class="${cls}" type="number" min="0" step="1" inputmode="numeric" value="${val || ''}" placeholder="0" aria-label="${esc(lab)}"><button type="button" class="step" data-d="1" aria-label="More ${esc(lab)}">+</button></div>`;
function orderRows(p, stock) {
  const av = Math.max(0, stock[p.id] || 0), n = Number(p.units_per_pallet) || 0, c = S.cart[p.id] || 0;
  const unitPrice = S.prices[p.id] == null ? 'Call for price' : `${money(S.prices[p.id])} per ${esc(punit(p))}`;
  const availTxt = av ? `${num(av)} ${esc(punit(p))}s in stock${n ? ` (${num(Math.floor(av / n))} pallets)` : ''}` : 'Out of stock — can be backordered';
  const line = (kind, title, price, cls, val, lab) => `<div class="pc-row" data-pid="${p.id}" data-kind="${kind}">
      <div class="pc-label"><b>${title}</b><span>${price}</span><span class="pn"></span></div>${stepper(cls, val, lab)}<div class="lt"></div></div>`;
  const rate = S.pallet[p.id] ?? S.prices[p.id];
  return `<article class="pcard">
    <div class="pc-head">${photoOf(p) ? `<img class="pc-photo" src="${photoOf(p)}" alt="" loading="lazy">` : catIcon(p.category || 'hay')}<div><h3>${esc(pname(p))}</h3><p class="${av ? 'muted' : 'warn-txt'}">${availTxt}</p></div></div>
    ${n ? line('pal', `Pallet of ${num(n)}`, rate == null ? 'Call for price' : `${money(n * rate)} per pallet`, 'qp', Math.floor(c / n), `pallets of ${pname(p)}`)
          + line('bag', `Single ${esc(punit(p))}s`, unitPrice, 'ql', c % n, `single ${punit(p)}s of ${pname(p)}`)
        : line('one', `${esc(punit(p)).replace(/^./, m => m.toUpperCase())}s`, unitPrice, 'q', c, `${punit(p)}s of ${pname(p)}`)}
  </article>`;
}

VIEWS.order = async () => {
  const tok = S.tok;
  const locs = S.locations.filter(l => l.active && l.customer_can_order);
  if (!locs.length) { main.innerHTML = `<div class="card">No locations are taking orders right now.</div>`; return; }
  if (!locs.some(l => l.id === S.orderLoc)) S.orderLoc = locs[0].id;
  const prods = ordered(S.products.filter(p => p.active));
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const stock = {};
  (await must(sb.from('inventory').select('product_id,qty').eq('location_id', S.orderLoc))).forEach(r => (stock[r.product_id] = Number(r.qty)));
  if (!fresh(tok)) return;
  const backAllowed = S.settings.allow_backorders !== false;
  const seg = (name, opts, cur) => `<div class="seg" role="radiogroup">${opts.map(([v, lab]) => `<label class="seg-opt"><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span>${esc(lab)}</span></label>`).join('')}</div>`;
  main.innerHTML = `<div class="page-head"><h1>New order</h1><p class="muted">Ambassador pricing for ${esc(S.profile.business_name || S.profile.contact_name || 'your account')} — applies to orders placed here in the app.</p></div>
  <form id="of" class="order-layout">
    <div class="order-main">
      <section class="step-sec"><h2 class="sec"><span class="num-badge">1</span>Where are you picking up?</h2>${seg('o_loc', locs.map(l => [l.id, l.name]), S.orderLoc)}</section>
      <section class="step-sec"><h2 class="sec"><span class="num-badge">2</span>What do you need?</h2>
        ${groupedProducts(prods).map(([key, label, list]) => `<h3 class="grp-title">${catIcon(key)}${esc(label)}</h3><div class="plist">${list.map(p => orderRows(p, stock)).join('')}</div>`).join('')}
      </section>
    </div>
    <aside class="order-side">
      <section class="card"><h2 class="sec"><span class="num-badge">3</span>Details</h2>
        <label>Pickup or delivery</label>${seg('o_ful', [['pickup', 'I’ll pick it up'], ['delivery', 'Deliver it']], 'pickup')}
        <p id="o_adw" hidden><label for="o_ad">Delivery address</label><textarea id="o_ad">${esc(S.profile.address)}</textarea></p>
        <p><label for="o_need">Needed by (optional)</label><input id="o_need" type="date" min="${today()}"></p>
        <p><label for="o_notes">Notes (optional)</label><textarea id="o_notes" placeholder="Gate code, trailer size, anything we should know"></textarea></p>
        <div id="o_warn"></div>
        <div id="o_summary" class="summary"></div>
        <div class="total-row"><span>Total</span><span class="total" id="o_total">$0.00</span></div>
        <p class="muted small" id="o_wt"></p>
        <button type="submit" class="big wide">Place order</button>
      </section>
    </aside>
  </form>
  <div class="checkout-bar"><div><span class="muted small">Total</span><b id="o_total_m">$0.00</b></div><button type="button" class="big" id="o_go">Review &amp; order</button></div>`;
  const recalc = () => {
    let total = 0, unpriced = false, short = [];
    const val = el => Math.max(0, Math.floor(Number(el?.value) || 0));
    for (const p of prods) {
      const rows = [...main.querySelectorAll(`.pc-row[data-pid="${p.id}"]`)]; if (!rows.length) continue;
      const n = Number(p.units_per_pallet) || 0, row = k => rows.find(r => r.dataset.kind === k);
      const pallets = n ? val(row('pal')?.querySelector('.qp')) : 0, singles = n ? val(row('bag')?.querySelector('.ql')) : val(row('one')?.querySelector('.q'));
      const q = pallets * n + singles; S.cart[p.id] = q;
      const lp = linePrice(p, q), each = q ? lp.amount / q : 0;   // pallet rate applies to every unit once q reaches a pallet
      const show = (r, units) => { if (!r) return; r.querySelector('.lt').textContent = units ? (lp.unpriced && !lp.amount ? '—' : money(units * each)) : ''; };
      if (n) {
        show(row('pal'), pallets * n); show(row('bag'), singles);
        row('pal').querySelector('.pn').textContent = pallets ? `= ${num(pallets * n)} ${punit(p)}s` : '';
        row('bag').querySelector('.pn').textContent = singles && q >= n && S.pallet[p.id] != null ? 'Pallet rate applied' : '';
      } else show(row('one'), q);
      if (q && lp.unpriced) unpriced = true;
      total += lp.amount;
      if (q > Math.max(0, stock[p.id] || 0)) short.push(pname(p));
    }
    f_('o_total').textContent = money(total); f_('o_total_m').textContent = money(total);
    const picked = prods.filter(p => S.cart[p.id] > 0);
    f_('o_summary').innerHTML = picked.length ? `<ul class="items">${picked.map(p => `<li><span>${esc(pname(p))}</span><span>${qtyText(p, S.cart[p.id])}</span></li>`).join('')}</ul>` : '<p class="muted">Nothing added yet — use the + buttons.</p>';
    main.querySelectorAll('.pcard').forEach(c => c.classList.toggle('picked', [...c.querySelectorAll('input')].some(i => Number(i.value) > 0)));
    f_('o_wt').textContent = `Estimated weight: ${num(weightOf(S.cart))} lb${unpriced ? ' · items marked “Call for price” are priced when we confirm' : ''}`;
    f_('o_warn').innerHTML = short.length ? `<div class="${backAllowed ? 'note' : 'err'}">More than we have in stock: ${esc(short.join(', '))}. ${backAllowed ? 'The extra will be backordered and filled from the next truck.' : 'Please lower the quantity.'}</div>` : '';
  };
  recalc();
  main.oninput = e => { if (e.target.matches('.q, .qp, .ql')) recalc(); };
  main.onchange = e => {
    if (e.target.name === 'o_loc') { S.orderLoc = Number(e.target.value); VIEWS.order(); }
    if (e.target.name === 'o_ful') f_('o_adw').hidden = e.target.value !== 'delivery';
  };
  main.onclick = e => {
    const st = e.target.closest('.step');
    if (st) { const inp = st.parentElement.querySelector('input'); inp.value = Math.max(0, (Number(inp.value) || 0) + Number(st.dataset.d)) || ''; recalc(); return; }
    if (e.target.id === 'o_go') document.querySelector('.order-side').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  main.onsubmit = async e => {
    e.preventDefault();
    const items = Object.entries(S.cart).filter(([, q]) => q > 0).map(([pid, q]) => ({ product_id: Number(pid), qty: q }));
    if (!items.length) return toast('Add a quantity for at least one product.', true);
    await busy(e.target.querySelector('button[type=submit]'), async () => {
      const id = await must(sb.rpc('place_order', { p_location: S.orderLoc, p_need_by: f_('o_need').value || null,
        p_fulfillment: main.querySelector('input[name=o_ful]:checked')?.value || 'pickup', p_address: f_('o_ad').value, p_notes: f_('o_notes').value, p_items: items }));
      S.cart = {}; toast(`Order #${id} sent — thank you!`); location.hash = isAdmin() ? '#orders' : '#my';
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- order card (shared)
// "How to pay" buttons for an order total. Venmo and Cash App open with the amount filled in; Zelle has no pay links,
// so it shows where to send with a Copy button.
function payBlock(o) {
  const amt = Number(o.total || 0).toFixed(2), note = encodeURIComponent(`${S.settings.company_name || 'Alfalfa Depot'} order #${o.id}`);
  const clean = v => String(v || '').trim().replace(/^[@$]/, '');
  const btns = [];
  if (clean(PAY.venmo)) btns.push(`<a class="paybtn venmo" href="https://venmo.com/${encodeURIComponent(clean(PAY.venmo))}?txn=pay&amount=${amt}&note=${note}" target="_blank" rel="noopener">Pay with Venmo</a>`);
  if (clean(PAY.cashapp)) btns.push(`<a class="paybtn cashapp" href="https://cash.app/$${encodeURIComponent(clean(PAY.cashapp))}/${amt}" target="_blank" rel="noopener">Pay with Cash App</a>`);
  if (clean(PAY.zelle)) btns.push(`<div class="paybtn zelle"><span>Zelle to <b>${esc(clean(PAY.zelle))}</b></span><button type="button" class="light sm copyzelle" data-v="${esc(clean(PAY.zelle))}">Copy</button></div>`);
  if (!btns.length || !(Number(o.total) > 0) || o.status === 'cancelled') return '';
  return `<div class="pay"><p class="small muted">Pay ${money(o.total)} — put order #${o.id} in the note</p><div class="paybtns">${btns.join('')}</div></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('.copyzelle'); if (!b) return;
  navigator.clipboard?.writeText(b.dataset.v).then(() => toast('Copied — paste it in your bank’s Zelle screen'), () => toast(b.dataset.v));
});

function orderCard(o, admin) {
  S.orderMap = S.orderMap || {}; S.orderMap[o.id] = o;
  const c = o.customer || {};
  return `<div class="card order s-${esc(o.status)}" data-oid="${o.id}">
    <div class="head" style="margin-bottom:6px"><h3 style="margin:0">#${o.id}${admin ? ` · ${esc(c.business_name || c.contact_name || c.email || 'Customer')}` : ''}</h3>${badge(o.status)}</div>
    <div class="muted small">${esc(lname(o.location_id))} · ${o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} · needed by ${day(o.need_by)} · placed ${stamp(o.created_at)}
      ${admin ? `<br>${esc(c.contact_name || '')}${c.phone ? ` · ${esc(c.phone)}` : ''}${c.email ? ` · ${esc(c.email)}` : ''}` : ''}</div>
    ${o.fulfillment === 'delivery' && o.delivery_address ? `<div class="small"><b>Deliver to:</b> ${esc(o.delivery_address)}</div>` : ''}
    <ul class="items">${(o.order_items || []).map(i => `<li><span>${qtyText(prod(i.product_id), i.qty)} — ${esc(pname(prod(i.product_id)))}</span><span>${i.line_total != null ? money(i.line_total) : i.unit_price == null ? '—' : money(i.qty * i.unit_price)}</span></li>`).join('')}</ul>
    ${o.notes ? `<div class="small"><b>Notes:</b> ${esc(o.notes)}</div>` : ''}
    ${admin ? '' : payBlock(o)}
    <div class="head" style="margin:10px 0 0"><b>${money(o.total)}</b>
      <div class="btns">${o.status !== 'cancelled' ? `<button type="button" class="light sm invoice">Invoice PDF</button>` : ''}${admin && hasTexts() && o.status !== 'cancelled' ? `<button type="button" class="light sm textinv" title="${o.invoice_texted_at ? 'Last texted ' + esc(stamp(o.invoice_texted_at)) : 'Not texted yet'}">${o.invoice_texted_at ? 'Text again' : 'Text invoice'}</button>` : ''}${admin && !['completed', 'cancelled'].includes(o.status) ? `
        <select class="st" aria-label="Status">${['new', 'confirmed', 'ready', 'completed'].map(s => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${t('st_' + s)}</option>`).join('')}</select>
        <button type="button" class="sm setst">Update</button>` : ''}
      ${(admin && !['completed', 'cancelled'].includes(o.status)) || (!admin && o.status === 'new') ? `<button type="button" class="danger sm cancel">Cancel order</button>` : ''}</div></div>
  </div>`;
}
function bindOrderActions(reload) {
  main.onclick = async e => {
    const card = e.target.closest('[data-oid]'); if (!card) return;
    const id = Number(card.dataset.oid);
    if (e.target.classList.contains('textinv')) return busy(e.target, async () => { await textInvoice(id); reload(); });
    if (e.target.classList.contains('invoice')) return busy(e.target, async () => (await invoicePdf(S.orderMap[id])).save(`Invoice-${id}.pdf`));
    if (e.target.classList.contains('cancel')) {
      if (!confirm(`Cancel order #${id}? The products go back into stock.`)) return;
      await busy(e.target, async () => { await must(sb.rpc('cancel_order', { p_order: id })); toast(`Order #${id} cancelled`); reload(); });
    }
    if (e.target.classList.contains('setst')) {
      const st = card.querySelector('.st').value;
      await busy(e.target, async () => {
        await must(sb.rpc('set_order_status', { p_order: id, p_status: st })); toast(`Order #${id}: ${t('st_' + st)}`);
        if (st === 'completed' && hasTexts() && S.settings.text_invoices !== false) { try { await textInvoice(id); } catch (err) { toast(errText(err), true); } }
        reload();
      });
    }
  };
}

// ---------------------------------------------------------------- invoice PDF (made in the browser)
async function loadJsPDF() {
  if (!window.jspdf) await new Promise((res, rej) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
    sc.onload = res; sc.onerror = () => rej(new Error('Could not load the PDF maker — check your connection.'));
    document.head.appendChild(sc);
  });
  return window.jspdf.jsPDF;
}
const pdfText = v => String(v ?? '').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/×/g, 'x');
async function invoicePdf(o) {
  const J = await loadJsPDF(), d = new J({ unit: 'pt', format: 'letter' });
  const c = o.customer || (o.customer_id === S.user.id ? S.profile : {}) || {};
  const L = 54, R = 558, money2 = n => (n == null ? '-' : money(n));
  let y = 60;
  const line = (txt, x, opts = {}) => d.text(pdfText(txt), x, y, opts);
  d.setFont('helvetica', 'bold'); d.setFontSize(20); line(S.settings.company_name || 'Alfalfa Wholesale', L);
  d.setFontSize(14); line(`INVOICE #${o.id}`, R, { align: 'right' });
  d.setFont('helvetica', 'normal'); d.setFontSize(10);
  y += 18; line(`Date: ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, R, { align: 'right' });
  y += 14; line(`Order placed: ${day(o.created_at)}`, R, { align: 'right' });
  y += 34; d.setFont('helvetica', 'bold'); line('Bill to', L); line('Order details', 330); d.setFont('helvetica', 'normal');
  const left = [c.business_name, c.contact_name, c.email, c.phone, o.fulfillment === 'delivery' ? o.delivery_address : c.address].filter(Boolean);
  const right = [`Location: ${o.location_name || lname(o.location_id)}`, o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup', o.need_by ? `Needed by: ${day(o.need_by)}` : '', `Status: ${t('st_' + o.status)}`].filter(Boolean);
  const top = y + 15;
  left.forEach((v, i) => d.text(d.splitTextToSize(pdfText(v), 250)[0], L, top + i * 14));
  right.forEach((v, i) => d.text(pdfText(v), 330, top + i * 14));
  y = top + Math.max(left.length, right.length) * 14 + 24;
  const head = () => { d.setFillColor(230, 240, 227); d.rect(L, y - 12, R - L, 20, 'F'); d.setFont('helvetica', 'bold');
    line('Product', L + 6); line('Qty', 360, { align: 'right' }); line('Unit price', 450, { align: 'right' }); line('Amount', R - 6, { align: 'right' });
    d.setFont('helvetica', 'normal'); y += 24; };
  head();
  for (const i of o.order_items || []) {
    const p = prod(i.product_id), amt = i.line_total != null ? i.line_total : i.unit_price == null ? null : i.qty * i.unit_price;
    const name = d.splitTextToSize(pdfText(p ? p.name : 'Product'), 270);
    if (y + name.length * 13 > 720) { d.addPage(); y = 60; head(); }
    d.text(name, L + 6, y); line(`${num(i.qty)} ${pdfText(p?.unit || '')}`, 360, { align: 'right' });
    line(money2(i.unit_price), 450, { align: 'right' }); line(money2(amt), R - 6, { align: 'right' });
    y += name.length * 13 + 6; d.setDrawColor(223, 228, 218); d.line(L, y - 10, R, y - 10);
  }
  y += 10; d.setFont('helvetica', 'bold'); d.setFontSize(13);
  line('Total', 450, { align: 'right' }); line(money(o.total), R - 6, { align: 'right' });
  d.setFont('helvetica', 'normal'); d.setFontSize(10);
  if ((o.order_items || []).some(i => i.unit_price == null && i.line_total == null)) { y += 16; line('Items marked "-" are priced separately.', L); }
  if (o.notes) { y += 26; d.setFont('helvetica', 'bold'); line('Notes', L); d.setFont('helvetica', 'normal'); y += 14; d.text(d.splitTextToSize(pdfText(o.notes), R - L), L, y); }
  d.setFontSize(9); d.setTextColor(110); d.text('Thank you for your business.', L, 750);
  return d;
}

function viewSmsTerms() {
  const co = esc(S.settings.company_name || 'Alfalfa Depot');
  main.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto"><h1>Text message terms &amp; privacy</h1>
    <p><b>What you'll get.</b> If you opt in when you create your ${co} wholesale account (or later on your Account page), we text you about your orders — mainly a link to your invoice when an order is completed. Expect about one text per order.</p>
    <p><b>How to opt in.</b> Tick the box “Text me order updates and invoices” on the sign-up form or your Account page. It is optional; you can order without it.</p>
    <p><b>How to stop.</b> Reply <b>STOP</b> to any text to stop all texts, or untick the box on your Account page. Reply <b>HELP</b> for help.</p>
    <p><b>Cost.</b> Message and data rates may apply. ${co} does not charge for texts.</p>
    <p><b>Privacy.</b> We use your mobile number only to send texts about your orders. We do not sell, rent or share your mobile number or text-messaging consent with third parties or affiliates for marketing. Our texting provider (Twilio) handles numbers only to deliver our messages.</p>
    <p><b>Carriers</b> are not liable for delayed or undelivered messages.</p></div>`;
}

async function viewPublicInvoice(tok) {
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const { data, error } = await sb.rpc('get_invoice', { p_token: tok });
  if (error || !data) { main.innerHTML = `<div class="card auth"><h2>Invoice not found</h2><p class="muted">This link may be mistyped, or the order was cancelled.</p></div>`; return; }
  const o = { ...data.order, customer: data.customer, location_name: data.location, order_items: data.items };
  if (data.company) S.settings.company_name = data.company;
  main.innerHTML = `<div class="card" style="max-width:720px;margin:0 auto">
    <div class="head"><h1 style="margin:0">Invoice #${o.id}</h1><button type="button" id="dlInv">Download PDF</button></div>
    <p class="muted">${esc(data.company || '')} · ${esc(o.location_name)} · placed ${day(o.created_at)}</p>
    <p><b>${esc(o.customer.business_name || o.customer.contact_name || '')}</b></p>
    <ul class="items">${o.order_items.map(i => `<li><span>${qtyText(prod(i.product_id), i.qty)} — ${esc(prod(i.product_id)?.name || 'Product')}</span><span>${i.line_total != null ? money(i.line_total) : i.unit_price == null ? '—' : money(i.qty * i.unit_price)}</span></li>`).join('')}</ul>
    <div class="head"><span>Total</span><span class="total">${money(o.total)}</span></div>${payBlock(o)}</div>`;
  main.onclick = e => { if (e.target.id === 'dlInv') busy(e.target, async () => (await invoicePdf(o)).save(`Invoice-${o.id}.pdf`)); };
}

async function textInvoice(id) {
  const { data, error } = await sb.functions.invoke('send-invoice-text', { body: { order_id: id, site_url: location.origin + location.pathname } });
  if (error) {
    let msg = errText(error);
    try { const b = await error.context?.json?.(); if (b?.error) msg = b.error; } catch {}
    throw new Error(`Invoice text not sent: ${msg}`);
  }
  const parts = [];
  if (data.sent?.length) parts.push(`Invoice texted to ${data.sent.join(' and ')}`);
  if (data.failed?.length) parts.push(`Not sent — ${data.failed.join('; ')}`);
  toast(parts.join('. ') || 'Nothing sent', !data.sent?.length);
}

VIEWS.my = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const rows = await must(sb.from('orders').select('*, order_items(*)').eq('customer_id', S.user.id).order('created_at', { ascending: false }).limit(100));
  if (!fresh(tok)) return;
  main.innerHTML = `<div class="head"><h1>My orders</h1><a href="#order"><button type="button">New order</button></a></div>
    ${rows.length ? rows.map(o => orderCard(o, false)).join('') : `<div class="card muted">No orders yet.</div>`}`;
  bindOrderActions(() => VIEWS.my());
};

// ---------------------------------------------------------------- admin: orders
VIEWS.orders = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const [rows, rreq] = await Promise.all([
    must(sb.from('orders').select('*, customer:profiles(business_name,contact_name,phone,email,address), order_items(*)').order('created_at', { ascending: false }).limit(400)),
    (async () => { const r = await sb.from('retail_requests').select('*').order('created_at', { ascending: false }).limit(200); return r.error ? [] : r.data || []; })()]);
  if (!fresh(tok)) return;
  const rOpen = rreq.filter(r => r.status === 'new');
  const rShow = S.showRetailDone ? rreq.filter(r => r.status !== 'new').slice(0, 30) : [];
  const rCard = r => {
    const tel = String(r.phone || '').replace(/[^\d+]/g, '');
    const when = [r.pickup_date ? new Date(r.pickup_date + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }) : '', r.pickup_part].filter(Boolean).join(', ');
    return `<div class="card order rr ${r.status}"><div class="head"><div><b>Retail · ${esc(r.name)}</b> <span class="badge ${r.status === 'new' ? 'b-new' : ''}">${r.status === 'new' ? 'New' : r.status === 'done' ? 'Done' : r.status === 'converted' ? 'Now Ambassador order #' + esc(String(r.converted_order_id || '')) : 'Cancelled'}</span>
        <div class="muted small">${esc(r.location)}${when ? ' · pick up ' + esc(when) : ''} · sent ${day(r.created_at)}</div></div><span class="total">${money(r.total)}</span></div>
      <ul class="items">${(r.items || []).map(i => { const p = prod(i.product_id); return `<li><span>${p ? qtyText(p, i.qty) : esc(String(i.qty))} — ${esc(i.name || p?.name || 'Product')}</span><span>${i.price != null ? money(i.qty * i.price) : 'price by text'}</span></li>`; }).join('')}</ul>
      ${r.notes ? `<p class="small"><b>Notes:</b> ${esc(r.notes)}</p>` : ''}
      <p class="small muted">${esc(r.phone)}${r.email ? ' · ' + esc(r.email) : ''} · Retail prices, pay at pickup</p>
      <div class="btns">${tel ? `<a class="btn light sm" href="tel:${esc(tel)}">Call</a><a class="btn light sm" href="sms:${esc(tel)}">Text</a>` : ''}
        ${r.status === 'new' ? `<button type="button" class="sm" data-rr="${r.id}" data-st="done">Mark done</button><button type="button" class="light sm" data-rr="${r.id}" data-st="cancelled">Cancel</button>` : r.status === 'converted' ? '' : `<button type="button" class="light sm" data-rr="${r.id}" data-st="new">Reopen</button>`}</div></div>`;
  };
  const retailHtml = `<div class="head" style="margin-top:6px"><h2>Retail orders (storefront)</h2><button type="button" class="light sm" id="rrToggle">${S.showRetailDone ? 'Hide finished' : 'Show finished'}</button></div>
    ${rOpen.length ? rOpen.map(rCard).join('') : '<div class="card muted">No new retail orders.</div>'}${rShow.map(rCard).join('')}
    <h2 style="margin-top:22px">Ambassador orders</h2>`;
  const open = rows.filter(o => ['new', 'confirmed', 'ready'].includes(o.status));
  const filters = { open: ['Open', o => ['new', 'confirmed', 'ready'].includes(o.status)], new: ['New', o => o.status === 'new'],
    ready: ['Ready', o => o.status === 'ready'], completed: ['Completed', o => o.status === 'completed'], cancelled: ['Cancelled', o => o.status === 'cancelled'], all: ['All', () => true] };
  const shown = rows.filter(filters[S.ordFilter][1]).filter(o => !S.ordLoc || o.location_id === Number(S.ordLoc));
  const wh = S.locations.filter(l => l.customer_can_order);
  const sums = {}; open.forEach(o => o.order_items.forEach(i => { const k = i.product_id + ':' + o.location_id; sums[k] = (sums[k] || 0) + Number(i.qty); }));
  const usedProds = ordered(S.products).filter(p => wh.some(l => sums[p.id + ':' + l.id]));
  const dueSoon = open.filter(o => o.need_by && o.need_by <= today()).length;
  main.innerHTML = `<div class="head"><h1>Orders</h1><button type="button" class="light" id="refresh">Refresh</button></div>
    <div class="stats"><div class="stat"><b>${rows.filter(o => o.status === 'new').length + rOpen.length}</b>new — need confirming</div>
      <div class="stat"><b>${open.length}</b>open orders</div><div class="stat"><b>${dueSoon}</b>due today or overdue</div>
      <div class="stat"><b>${money(open.reduce((a, o) => a + Number(o.total), 0))}</b>open order value</div></div>
    <div class="card scroll"><h3>What open orders need, by location</h3>${usedProds.length ? `<table class="stack"><thead><tr><th>Product</th>${wh.map(l => `<th class="n">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>
      ${usedProds.map(p => `<tr><td>${esc(p.name)}</td>${wh.map(l => `<td class="n">${sums[p.id + ':' + l.id] ? qtyText(p, sums[p.id + ':' + l.id]) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p class="muted">No open orders.</p>`}</div>
    ${S.pendingSignups ? `<a class="note" style="display:block;margin-bottom:14px" href="#customers"><b>${S.pendingSignups}</b> new Ambassador sign-up${S.pendingSignups > 1 ? 's' : ''} waiting for approval — tap to review in Customers.</a>` : ''}
    ${retailHtml}
    <div class="row" style="margin-bottom:14px"><div class="tabs" style="flex:3 1 380px;margin:0">${Object.entries(filters).map(([k, [lab]]) => `<button type="button" data-f="${k}" class="${k === S.ordFilter ? 'on' : ''}">${lab}</button>`).join('')}</div>
      <div><label for="flt_loc">Location</label><select id="flt_loc"><option value="">All locations</option>${wh.map(l => `<option value="${l.id}" ${String(l.id) === String(S.ordLoc) ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
    ${shown.length ? shown.map(o => orderCard(o, true)).join('') : `<div class="card muted">No orders here.</div>`}
    ${rows.length === 400 ? '<p class="muted small">Showing the latest 400 orders.</p>' : ''}`;
  bindOrderActions(() => VIEWS.orders());
  const base = main.onclick;
  main.onclick = e => {
    const f = e.target.closest('[data-f]'); if (f) { S.ordFilter = f.dataset.f; return VIEWS.orders(); }
    if (e.target.id === 'refresh') return VIEWS.orders();
    if (e.target.id === 'rrToggle') { S.showRetailDone = !S.showRetailDone; return VIEWS.orders(); }
    const rb = e.target.closest('[data-rr]');
    if (rb) return busy(rb, async () => { await must(sb.from('retail_requests').update({ status: rb.dataset.st }).eq('id', rb.dataset.rr).select()); VIEWS.orders(); });
    base(e);
  };
  main.onchange = e => { if (e.target.id === 'flt_loc') { S.ordLoc = e.target.value; VIEWS.orders(); } };
  labelStacks();
};

// ---------------------------------------------------------------- partner/admin: inventory count
VIEWS.count = async () => {
  const tok = S.tok;
  const locs = S.locations.filter(l => l.active && (isAdmin() || l.kind === 'mexico'));
  if (!locs.length) { main.innerHTML = `<div class="card">No locations.</div>`; return; }
  if (!locs.some(l => l.id === S.countLoc)) S.countLoc = locs[0].id;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const [inv, log] = await Promise.all([
    must(sb.from('inventory').select('*').eq('location_id', S.countLoc)),
    must(sb.from('inventory_log').select('*').eq('location_id', S.countLoc).order('at', { ascending: false }).limit(25)),
  ]);
  if (!fresh(tok)) return;
  const by = {}; inv.forEach(r => (by[r.product_id] = r));
  // Mexico is bulk only: bagged products are counted in whole pallets, and products switched off for Mexico are hidden.
  const isMx = S.locations.find(l => l.id === S.countLoc)?.kind === 'mexico';
  const prods = ordered(S.products.filter(p => p.active && !(isMx && p.mexico_count === false)));
  main.innerHTML = `<div class="head"><h1>${t('count_title')}</h1>
      <div style="min-width:220px"><label for="c_loc">${t('location')}</label><select id="c_loc">${locs.map(l => `<option value="${l.id}" ${l.id === S.countLoc ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
    <p class="muted">${t('count_help')}${isMx ? ' ' + esc(t('mx_bulk')) : ''}</p>
    <form id="cf" class="card scroll"><table class="stack"><thead><tr><th>${t('product')}</th><th class="n">${t('current')}</th><th>${t('newcount')}</th></tr></thead><tbody>
    ${prods.map(p => { const r = by[p.id]; return `<tr data-pid="${p.id}" data-cur="${Number(r?.qty || 0)}">
      <td><b>${esc(pname(p))}</b>${p.units_per_pallet ? `<div class="muted small">${esc(t('per_pallet', { n: p.units_per_pallet + ' ' + punit(p) }))}</div>` : ''}</td>
      <td class="n"><span class="${Number(r?.qty) < 0 ? 'neg' : ''}">${isMx && p.units_per_pallet ? `${num(Number(r?.qty || 0) / p.units_per_pallet)} ${esc(t('pallets'))}` : qtyText(p, Number(r?.qty || 0))}</span><div class="muted small">${r ? `${t('updated')} ${stamp(r.updated_at)}` : ''}</div></td>
      <td>${p.units_per_pallet
        ? `<div class="pal"><input class="num cp" type="number" min="0" step="1" inputmode="numeric" aria-label="${esc(t('pallets'))}"><span class="small">${esc(t('pallets'))}${isMx ? '' : ' +'}</span>
           ${isMx ? '' : `<input class="num cl" type="number" min="0" step="1" inputmode="numeric" aria-label="${esc(t('loose'))}"><span class="small">${esc(t('loose'))}</span>`}</div><div class="small muted tot"></div>`
        : `<div class="pal"><input class="num cn" type="number" min="0" step="1" inputmode="numeric" aria-label="${esc(t('newcount'))}"><span class="small">${esc(unitsWord(p, 2))}</span></div>`}</td></tr>`; }).join('')}
    </tbody></table>
    <p><label for="c_note">${t('note')}</label><input id="c_note" maxlength="300"></p>
    <button type="submit">${t('save_counts')}</button></form>
    <div class="card scroll"><h3>${t('recent')}</h3>${log.length ? `<table class="stack"><thead><tr><th>${t('when')}</th><th>${t('product')}</th><th class="n">${t('change')}</th><th class="n">${t('new_qty')}</th><th>${t('reason')}</th></tr></thead><tbody>
      ${log.map(l => `<tr><td>${stamp(l.at)}</td><td>${esc(pname(prod(l.product_id)))}</td><td class="n ${l.change < 0 ? 'neg' : ''}">${l.change > 0 ? '+' : ''}${num(l.change)}</td><td class="n">${num(l.new_qty)}</td><td>${esc(t('r_' + l.reason))}${l.ref ? ` <span class="muted small">${esc(l.ref)}</span>` : ''}${l.note ? `<div class="muted small">${esc(l.note)}</div>` : ''}</td></tr>`).join('')}</tbody></table>` : `<p class="muted">${t('none_yet')}</p>`}</div>`;
  const newQty = tr => {
    const p = prod(tr.dataset.pid);
    if (p.units_per_pallet) {
      const a = tr.querySelector('.cp').value, b = tr.querySelector('.cl')?.value ?? '';
      return a === '' && b === '' ? null : (Number(a) || 0) * p.units_per_pallet + (Number(b) || 0);
    }
    const v = tr.querySelector('.cn').value; return v === '' ? null : Number(v);
  };
  main.oninput = e => { const tr = e.target.closest('tr[data-pid]'); const out = tr?.querySelector('.tot'); if (out) { const q = newQty(tr); out.textContent = q == null ? '' : `= ${num(q)} ${punit(prod(tr.dataset.pid))}${q === 1 ? '' : 's'}`; } };
  main.onchange = e => { if (e.target.id === 'c_loc') { S.countLoc = Number(e.target.value); VIEWS.count(); } };
  main.onsubmit = async e => {
    e.preventDefault();
    const changes = [...main.querySelectorAll('tr[data-pid]')].map(tr => ({ pid: Number(tr.dataset.pid), cur: Number(tr.dataset.cur), q: newQty(tr) }))
      .filter(c => c.q != null && c.q !== c.cur);
    if (!changes.length) return toast(t('nochange'), true);
    await busy(e.target.querySelector('button[type=submit]'), async () => {
      for (const c of changes) await must(sb.rpc('set_inventory_count', { p_location: S.countLoc, p_product: c.pid, p_qty: c.q, p_note: f_('c_note').value || null }));
      toast(`${t('saved')} (${changes.length})`); VIEWS.count();
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- partner: trucks to load
VIEWS.loads = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const mx = S.locations.filter(l => l.kind === 'mexico').map(l => l.id);
  const trucks = mx.length ? await must(sb.from('trucks').select('*').in('origin_location_id', mx).in('status', ['planned', 'loading', 'in_transit']).order('ship_date', { ascending: true, nullsFirst: false })) : [];
  const items = trucks.length ? await must(sb.from('truck_items').select('*').in('truck_id', trucks.map(x => x.id))) : [];
  if (!fresh(tok)) return;
  main.innerHTML = `<h1>${t('loads_title')}</h1><p class="muted">${t('loads_help')}</p>
    ${trucks.length ? trucks.map(tr => truckCard(tr, items.filter(i => i.truck_id === tr.id), 'partner')).join('') : `<div class="card muted">${t('no_loads')}</div>`}`;
  bindTruckActions(() => VIEWS.loads());
};

function truckCard(tr, its, mode) {
  const itemsObj = {}; its.forEach(i => (itemsObj[i.product_id] = Number(i.qty)));
  const w = weightOf(itemsObj), cap = Number(S.settings.truck_capacity_lbs || 48000);
  const acts = [];
  if (mode === 'partner') {
    if (tr.status === 'planned') acts.push(['loading', t('mark_loading'), 'light']);
    if (['planned', 'loading'].includes(tr.status)) acts.push(['in_transit', t('mark_departed'), '']);
  } else {
    if (!tr.departed_at) acts.push(['edit', 'Edit', 'light']);
    if (tr.status === 'planned') acts.push(['loading', 'Loading', 'light']);
    if (['planned', 'loading'].includes(tr.status)) acts.push(['in_transit', 'Departed', 'light']);
    if (['planned', 'loading', 'in_transit'].includes(tr.status)) acts.push(['delivered', 'Delivered', ''], ['cancelled', 'Cancel', 'danger']);
    if (tr.status === 'planned' && !tr.departed_at) acts.push(['delete', 'Delete', 'danger']);
  }
  return `<div class="card order s-${tr.status === 'delivered' ? 'completed' : tr.status === 'cancelled' ? 'cancelled' : tr.status === 'in_transit' ? 'ready' : 'new'}" data-tid="${tr.id}">
    <div class="head" style="margin-bottom:6px"><h3 style="margin:0">${S.lang === 'es' && mode === 'partner' ? 'Camión' : 'Truck'} #${tr.id} · ${esc(lname(tr.origin_location_id))} → ${esc(lname(tr.dest_location_id))}</h3>${badge(tr.status)}</div>
    <div class="muted small">${t('ship')}: ${day(tr.ship_date)} · ${t('eta')}: ${day(tr.eta)}${tr.carrier ? ` · ${t('carrier')}: ${esc(tr.carrier)}` : ''}</div>
    <ul class="items">${its.map(i => `<li><span>${esc(pname(prod(i.product_id)))}</span><span>${qtyText(prod(i.product_id), i.qty)}</span></li>`).join('') || '<li class="muted">No products yet</li>'}</ul>
    ${tr.notes ? `<div class="small">${esc(tr.notes)}</div>` : ''}
    <div class="head" style="margin:10px 0 0"><span class="small">${t('weight')}: <b>${num(w)} lb</b> / ${num(cap)}${w > cap ? ' <span class="neg">over capacity</span>' : ''}</span>
      <div class="btns">${acts.map(([a, lab, cls]) => `<button type="button" class="sm ${cls}" data-act="${a}">${esc(lab)}</button>`).join('')}</div></div></div>`;
}
function bindTruckActions(reload, onEdit) {
  main.onclick = async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const id = Number(b.closest('[data-tid]').dataset.tid), act = b.dataset.act;
    if (act === 'edit') return onEdit && onEdit(id);
    if (act === 'delete') {
      if (!confirm(`Delete truck #${id}?`)) return;
      return busy(b, async () => { await must(sb.from('trucks').delete().eq('id', id)); toast(`Truck #${id} deleted`); reload(); });
    }
    const msgs = { in_transit: t('departed_confirm', { id }), delivered: `Mark truck #${id} delivered? Its load is added to the destination's stock (and taken out of the origin if it wasn't marked departed).`,
      cancelled: `Cancel truck #${id}? If it already left, its load goes back into the origin's stock.` };
    if (msgs[act] && !confirm(msgs[act])) return;
    await busy(b, async () => { await must(sb.rpc('set_truck_status', { p_truck: id, p_status: act })); toast(`#${id}: ${t('st_' + act)}`); reload(); });
  };
}

// ---------------------------------------------------------------- admin: inventory overview
VIEWS.inventory = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const [inv, log] = await Promise.all([must(sb.from('inventory').select('*')), must(sb.from('inventory_log').select('*').order('at', { ascending: false }).limit(60))]);
  if (!fresh(tok)) return;
  const locs = S.locations.filter(l => l.active), prods = ordered(S.products.filter(p => p.active));
  const q = (l, p) => inv.find(r => r.location_id === l && r.product_id === p);
  if (!locs.some(l => l.id === S.invLoc)) S.invLoc = (locs.find(l => l.kind === 'warehouse') || locs[0])?.id;
  main.innerHTML = `<div class="head"><h1>Inventory</h1><a href="#count"><button type="button" class="light">Enter a count</button></a></div>
    <div class="card scroll"><table class="stack"><thead><tr><th>Product</th>${locs.map(l => `<th class="n">${esc(l.name)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>
    ${prods.map(p => { let tot = 0; return `<tr><td><b>${esc(p.name)}</b></td>${locs.map(l => { const r = q(l.id, p.id), v = Number(r?.qty || 0); tot += v;
      return `<td class="n"><span class="${v < 0 ? 'neg' : ''}">${qtyText(p, v)}</span>${r && Number(r.reorder_point) && v < Number(r.reorder_point) ? '<div class="small neg">below minimum</div>' : ''}</td>`; }).join('')}<td class="n"><b>${num(tot)}</b></td></tr>`; }).join('')}
    </tbody></table><p class="muted small">Negative numbers are backorders: customers ordered more than was on hand.</p></div>
    <form id="rp" class="card scroll"><div class="head"><h3 style="margin:0">Minimum stock levels</h3>
      <div style="min-width:220px"><select id="rp_loc" aria-label="Location">${locs.map(l => `<option value="${l.id}" ${l.id === S.invLoc ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
      <p class="muted small">The truck planner suggests loads that bring each location back up to these levels.</p>
      <table class="stack"><thead><tr><th>Product</th><th>Minimum</th></tr></thead><tbody>
      ${prods.map(p => `<tr data-pid="${p.id}"><td>${esc(p.name)}</td><td><div class="pal"><input class="num" type="number" min="0" step="1" value="${Number(q(S.invLoc, p.id)?.reorder_point || 0)}" aria-label="Minimum for ${esc(p.name)}"><span class="small">${esc(p.unit)}</span></div></td></tr>`).join('')}
      </tbody></table><button type="submit">Save minimums</button></form>
    <div class="card scroll"><h3>Recent stock movements</h3>${log.length ? `<table class="stack"><thead><tr><th>When</th><th>Location</th><th>Product</th><th class="n">Change</th><th class="n">New qty</th><th>Reason</th></tr></thead><tbody>
      ${log.map(l => `<tr><td>${stamp(l.at)}</td><td>${esc(lname(l.location_id))}</td><td>${esc(prod(l.product_id)?.name)}</td><td class="n ${l.change < 0 ? 'neg' : ''}">${l.change > 0 ? '+' : ''}${num(l.change)}</td><td class="n">${num(l.new_qty)}</td><td>${esc(t('r_' + l.reason))} <span class="muted small">${esc(l.ref || '')}</span>${l.note ? `<div class="muted small">${esc(l.note)}</div>` : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nothing yet.</p>'}</div>`;
  main.onchange = e => { if (e.target.id === 'rp_loc') { S.invLoc = Number(e.target.value); VIEWS.inventory(); } };
  main.onsubmit = async e => {
    e.preventDefault();
    const rows = [...main.querySelectorAll('#rp tr[data-pid]')].map(tr => ({ location_id: S.invLoc, product_id: Number(tr.dataset.pid), reorder_point: Number(tr.querySelector('input').value) || 0 }));
    await busy(e.target.querySelector('button[type=submit]'), async () => {
      await must(sb.from('inventory').upsert(rows, { onConflict: 'location_id,product_id' })); toast('Minimums saved'); VIEWS.inventory();
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- admin: truck planner
VIEWS.trucks = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const [inv, active, closed] = await Promise.all([
    must(sb.from('inventory').select('*')),
    must(sb.from('trucks').select('*').in('status', ['planned', 'loading', 'in_transit']).order('ship_date', { ascending: true, nullsFirst: false })),
    must(sb.from('trucks').select('*').in('status', ['delivered', 'cancelled']).order('created_at', { ascending: false }).limit(15)),
  ]);
  const all = [...active, ...closed];
  const items = all.length ? await must(sb.from('truck_items').select('*').in('truck_id', all.map(x => x.id))) : [];
  if (!fresh(tok)) return;
  const prods = ordered(S.products.filter(p => p.active));
  const wh = S.locations.filter(l => l.active && l.kind === 'warehouse'), mx = S.locations.filter(l => l.active && l.kind === 'mexico');
  const onHand = (l, p) => Number(inv.find(r => r.location_id === l && r.product_id === p)?.qty || 0);
  const minOf = (l, p) => Number(inv.find(r => r.location_id === l && r.product_id === p)?.reorder_point || 0);
  const sumItems = (filter, p) => active.filter(filter).reduce((a, tr) => a + items.filter(i => i.truck_id === tr.id && i.product_id === p).reduce((b, i) => b + Number(i.qty), 0), 0);
  const incoming = (l, p) => sumItems(tr => tr.dest_location_id === l, p);
  const committed = (l, p) => sumItems(tr => tr.origin_location_id === l && !tr.departed_at, p);
  const suggest = (l, p) => Math.max(0, minOf(l, p) - (onHand(l, p) + incoming(l, p)));
  const cap = Number(S.settings.truck_capacity_lbs || 48000);
  const F = S.truckForm;

  main.innerHTML = `<div class="head"><h1>Trucks</h1><button type="button" id="newTruck">Build a truck</button></div>
  ${F ? truckFormHtml(F, prods, cap) : ''}
  <div class="grid2">
    ${wh.map(l => `<div class="card scroll"><div class="head"><h3 style="margin:0">${esc(l.name)}</h3>
      ${prods.some(p => suggest(l.id, p.id)) ? `<button type="button" class="sm" data-fill="${l.id}">Build truck for shortfall</button>` : '<span class="badge">Stocked</span>'}</div>
      <table class="stack"><thead><tr><th>Product</th><th class="n">On hand</th><th class="n">Incoming</th><th class="n">Min</th><th class="n">Need</th></tr></thead><tbody>
      ${prods.map(p => { const s = suggest(l.id, p.id), h = onHand(l.id, p.id); return `<tr><td>${esc(p.name)}</td><td class="n ${h < 0 ? 'neg' : ''}">${num(h)}</td><td class="n">${num(incoming(l.id, p.id))}</td><td class="n">${num(minOf(l.id, p.id))}</td><td class="n">${s ? `<b class="neg">${num(s)}</b>` : '—'}</td></tr>`; }).join('')}
      </tbody></table></div>`).join('')}
    ${mx.map(l => `<div class="card scroll"><h3>${esc(l.name)} — available to load</h3>
      <table class="stack"><thead><tr><th>Product</th><th class="n">Counted</th><th class="n">On planned trucks</th><th class="n">Free</th></tr></thead><tbody>
      ${prods.map(p => { const h = onHand(l.id, p.id), c = committed(l.id, p.id); return `<tr><td>${esc(p.name)}</td><td class="n">${num(h)}</td><td class="n">${num(c)}</td><td class="n ${h - c < 0 ? 'neg' : ''}"><b>${num(h - c)}</b></td></tr>`; }).join('')}
      </tbody></table></div>`).join('')}
  </div>
  <h2 style="margin-top:10px">Scheduled &amp; on the road</h2>
  ${active.length ? active.map(tr => truckCard(tr, items.filter(i => i.truck_id === tr.id), 'admin')).join('') : '<div class="card muted">No trucks scheduled. Use “Build a truck” or the shortfall buttons above.</div>'}
  ${closed.length ? `<details class="card"><summary><b>Recently delivered / cancelled</b></summary>${closed.map(tr => truckCard(tr, items.filter(i => i.truck_id === tr.id), 'admin')).join('')}</details>` : ''}`;

  const openForm = f => { S.truckForm = f; VIEWS.trucks().then(() => f_('truckForm')?.scrollIntoView({ behavior: 'smooth' })); };
  const blank = dest => ({ origin: mx[0]?.id ?? '', dest: dest ?? wh[0]?.id ?? '', ship_date: '', eta: '', carrier: '', notes: '', items: {} });
  bindTruckActions(() => VIEWS.trucks(), id => {
    const tr = all.find(x => x.id === id); const it = {}; items.filter(i => i.truck_id === id).forEach(i => (it[i.product_id] = Number(i.qty)));
    openForm({ id, origin: tr.origin_location_id ?? '', dest: tr.dest_location_id, ship_date: tr.ship_date || '', eta: tr.eta || '', carrier: tr.carrier || '', notes: tr.notes || '', items: it });
  });
  const truckClicks = main.onclick;
  main.onclick = e => {
    if (e.target.id === 'newTruck') return openForm(blank());
    const fill = e.target.closest('[data-fill]');
    if (fill) { const l = Number(fill.dataset.fill), f = blank(l); prods.forEach(p => { const s = suggest(l, p.id); if (s) f.items[p.id] = s; }); return openForm(f); }
    if (e.target.id === 'tf_cancel') { S.truckForm = null; return VIEWS.trucks(); }
    truckClicks(e);
  };
  main.oninput = e => {
    if (!S.truckForm || !e.target.closest('#truckForm')) return;
    const f = S.truckForm, el = e.target;
    if (el.dataset.pid) f.items[el.dataset.pid] = Math.max(0, Math.floor(Number(el.value) || 0));
    else if (el.dataset.k) f[el.dataset.k] = el.value;
    const w = weightOf(f.items); f_('tf_w').textContent = `${num(w)} lb of ${num(cap)} lb`;
    const m = f_('tf_m'); m.className = 'meter' + (w > cap ? ' over' : ''); m.firstElementChild.style.width = Math.min(100, (w / cap) * 100) + '%';
  };
  main.onchange = main.oninput;
  main.onsubmit = async e => {
    e.preventDefault();
    const f = S.truckForm;
    if (!f.dest) return toast('Choose a destination.', true);
    const lines = Object.entries(f.items).filter(([, q]) => q > 0).map(([pid, q]) => ({ product_id: Number(pid), qty: q }));
    if (!lines.length) return toast('Add at least one product to the truck.', true);
    await busy(e.target.querySelector('button[type=submit]'), async () => {
      const row = { origin_location_id: f.origin ? Number(f.origin) : null, dest_location_id: Number(f.dest), ship_date: f.ship_date || null, eta: f.eta || null, carrier: f.carrier, notes: f.notes };
      let id = f.id;
      if (id) { await must(sb.from('trucks').update(row).eq('id', id)); await must(sb.from('truck_items').delete().eq('truck_id', id)); }
      else id = (await must(sb.from('trucks').insert(row).select('id').single())).id;
      await must(sb.from('truck_items').insert(lines.map(l => ({ ...l, truck_id: id }))));
      S.truckForm = null; toast(`Truck #${id} saved`); VIEWS.trucks();
    });
  };
  labelStacks();
};
function truckFormHtml(f, prods, cap) {
  const w = weightOf(f.items), opt = (list, v, blankLab) => (blankLab ? `<option value="">${blankLab}</option>` : '') + list.map(l => `<option value="${l.id}" ${String(l.id) === String(v) ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  const act = S.locations.filter(l => l.active);
  return `<form id="truckForm" class="card" style="border:2px solid var(--green)"><h2>${f.id ? `Edit truck #${f.id}` : 'New truck'}</h2>
    <div class="row"><div><label for="tf_o">From</label><select id="tf_o" data-k="origin">${opt(act, f.origin, 'Other / supplier')}</select></div>
      <div><label for="tf_d">To</label><select id="tf_d" data-k="dest">${opt(act, f.dest)}</select></div>
      <div><label for="tf_s">Ship date</label><input id="tf_s" type="date" data-k="ship_date" value="${esc(f.ship_date)}"></div>
      <div><label for="tf_e">ETA</label><input id="tf_e" type="date" data-k="eta" value="${esc(f.eta)}"></div>
      <div><label for="tf_c">Carrier</label><input id="tf_c" data-k="carrier" value="${esc(f.carrier)}"></div></div>
    <div class="scroll"><table class="stack" style="margin:12px 0"><thead><tr><th>Product</th><th>Quantity</th><th class="n">lb each</th></tr></thead><tbody>
    ${prods.map(p => `<tr><td>${esc(p.name)}</td><td><div class="pal"><input class="num" type="number" min="0" step="1" data-pid="${p.id}" value="${f.items[p.id] || ''}" aria-label="Quantity of ${esc(p.name)}"><span class="small">${esc(p.unit)}${p.units_per_pallet ? ` (${p.units_per_pallet}/pallet)` : ''}</span></div></td><td class="n">${num(p.lbs_per_unit)}</td></tr>`).join('')}
    </tbody></table></div>
    <p><label for="tf_n">Notes</label><input id="tf_n" data-k="notes" value="${esc(f.notes)}"></p>
    <p class="small">Load weight: <b id="tf_w">${num(w)} lb of ${num(cap)} lb</b></p>
    <div id="tf_m" class="meter${w > cap ? ' over' : ''}"><i style="width:${Math.min(100, (w / cap) * 100)}%"></i></div>
    <div class="btns" style="margin-top:14px"><button type="submit">Save truck</button><button type="button" class="light" id="tf_cancel">Close</button></div></form>`;
}

// ---------------------------------------------------------------- admin: customers & users
// ---------------------------------------------------------------- admin: follow-ups (reorder rhythm)
// Each customer's usual gap = median days between their orders. Due = last order + usual gap.
// Regulars = 3+ orders and a usual gap of 45 days or less; only they go on the call list.
// Wiggle room scales with the rhythm: about 1/6 of their gap, at least 2 days and at most 7
// (weekly buyer → 2 days late, monthly → 5, every 45 days → 7).
const REG_MIN_ORDERS = 3, REG_MAX_GAP = 45;
const graceFor = usual => Math.min(7, Math.max(2, Math.round(usual / 6)));
VIEWS.followups = async () => {
  const tok = S.tok, DAY = 864e5;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const rows = await must(sb.from('orders').select('id,customer_id,created_at,status,total,location_id,customer:profiles(business_name,contact_name,phone,email), order_items(product_id,qty)')
    .neq('status', 'cancelled').order('created_at', { ascending: true }).limit(3000));
  if (!fresh(tok)) return;
  const now = Date.now(), dayOf = d => Math.floor(new Date(d).getTime() / DAY);
  const by = {};
  rows.forEach(o => { (by[o.customer_id] ||= { c: o.customer || {}, orders: [] }).orders.push(o); });
  const list = Object.values(by).map(x => {
    const days = [...new Set(x.orders.map(o => dayOf(o.created_at)))].sort((p, q) => p - q);   // one order per day counts once
    const gaps = days.slice(1).map((d, i) => d - days[i]).sort((p, q) => p - q);
    const usual = gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)] : null;
    const last = x.orders[x.orders.length - 1], lastDay = days[days.length - 1];
    const since = Math.floor(now / DAY) - lastDay, late = usual != null ? since - usual : null;
    const regular = days.length >= REG_MIN_ORDERS && usual != null && usual <= REG_MAX_GAP;
    return { ...x, usual, last, since, late, regular, grace: usual != null ? graceFor(usual) : null, count: x.orders.length, spent: x.orders.reduce((s, o) => s + Number(o.total || 0), 0) };
  });
  const regs = list.filter(x => x.regular);
  const overdue = regs.filter(x => x.late >= x.grace).sort((p, q) => (q.late / q.usual) - (p.late / p.usual));
  const soon = regs.filter(x => x.late >= -3 && x.late < x.grace).sort((p, q) => q.late - p.late);
  const steady = regs.filter(x => x.late < -3).sort((p, q) => q.late - p.late);
  const others = list.filter(x => !x.regular).sort((p, q) => q.count - p.count || p.since - q.since);
  const lastItems = o => (o.order_items || []).map(i => qtyText(prod(i.product_id), i.qty) + ' ' + esc(prod(i.product_id)?.name || '')).join(', ');
  const tel = v => String(v || '').replace(/[^\d+]/g, '');
  const card = (x, kind) => {
    const c = x.c, ph = tel(c.phone);
    const status = kind === 'over' ? `<span class="badge b-new">${x.late} day${x.late === 1 ? '' : 's'} past due</span>`
      : kind === 'soon' ? `<span class="badge b-confirmed">${x.late >= 0 ? (x.late === 0 ? 'due today' : `${x.late} day${x.late === 1 ? '' : 's'} past due`) : `due in ${-x.late} day${x.late === -1 ? '' : 's'}`}</span>`
      : kind === 'other' ? `<span class="badge">${x.count} order${x.count === 1 ? '' : 's'}</span>` : `<span class="badge b-completed">on track</span>`;
    return `<div class="card fu"><div class="head" style="margin-bottom:6px"><h3 style="margin:0">${esc(c.business_name || c.contact_name || c.email || 'Customer')}</h3>${status}</div>
      <p class="muted small" style="margin:0 0 6px">${x.usual != null ? `Usually every <b>${x.usual}</b> day${x.usual === 1 ? '' : 's'}${x.regular ? ` (flagged at ${x.grace} days late)` : ''} · ` : ''}last order ${x.since === 0 ? 'today' : `${x.since} day${x.since === 1 ? '' : 's'} ago`} (${day(x.last.created_at)}) · ${x.count} order${x.count === 1 ? '' : 's'} · ${money(x.spent)} total</p>
      <p class="small" style="margin:0 0 10px">Last time: ${lastItems(x.last) || '—'}</p>
      <div class="btns">${ph ? `<a class="btn sm" href="tel:${esc(ph)}">Call ${esc(c.phone)}</a><a class="btn sm light-btn" href="sms:${esc(ph)}">Text</a>` : ''}${c.email ? `<a class="btn sm light-btn" href="mailto:${esc(c.email)}">Email</a>` : ''}</div></div>`;
  };
  const section = (title, arr, kind, empty) => `<h2 class="sec" style="margin-top:22px">${title} <span class="badge">${arr.length}</span></h2>${arr.length ? arr.map(x => card(x, kind)).join('') : `<p class="muted">${empty}</p>`}`;
  main.innerHTML = `<div class="page-head"><h1>Check-ins</h1><p class="muted">Your regulars (${REG_MIN_ORDERS}+ orders, coming back within ${REG_MAX_GAP} days) who are late for their usual reorder. Weekly buyers are flagged after 2 days, monthly buyers after about 5.</p></div>
    ${section('Overdue — give them a call', overdue, 'over', 'None of your regulars are overdue right now.')}
    ${section('Due soon', soon, 'soon', 'No regulars due in the next few days.')}
    ${steady.length ? `<details class="card" style="margin-top:22px"><summary><b>Regulars on track (${steady.length})</b></summary>${steady.map(x => card(x, 'steady')).join('')}</details>` : ''}
    ${others.length ? `<details class="card" style="margin-top:12px"><summary><b>Not regulars yet (${others.length})</b> <span class="muted small">— fewer than ${REG_MIN_ORDERS} orders or longer gaps</span></summary>${others.map(x => card(x, 'other')).join('')}</details>` : ''}
    <p class="muted small" style="margin-top:18px">Based on Ambassador orders placed in the app (cancelled orders don't count). Retail text orders aren't included.</p>`;
};

VIEWS.customers = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const [all, rreq] = await Promise.all([must(sb.from('profiles').select('*').order('created_at', { ascending: false })),
    (async () => { const r = await sb.from('retail_requests').select('id,phone,email,total').eq('status', 'new'); return r.error ? [] : r.data || []; })()]);
  if (!fresh(tok)) return;
  const d10 = v => String(v || '').replace(/\D/g, '').slice(-10);
  const waiting = p => rreq.filter(r => (d10(p.phone).length === 10 && d10(r.phone) === d10(p.phone)) || (p.email && r.email && r.email.trim().toLowerCase() === p.email.trim().toLowerCase()));
  const removed = all.filter(r => r.archived), rows = all.filter(r => !r.archived);
  rows.sort((a, b) => (a.role === 'customer' && !a.approved ? 0 : 1) - (b.role === 'customer' && !b.approved ? 0 : 1));
  const pending = rows.filter(r => r.role === 'customer' && !r.approved).length;
  const ed = S.editCust ? all.find(r => r.id === S.editCust) : null;
  const editCard = ed ? `<div class="card" id="editCard"><h3>Edit ${esc(ed.business_name || ed.contact_name || 'customer')}</h3>
      <form id="custEdit" data-uid="${esc(ed.id)}">
        <p><label for="ce_bus">Business name</label><input id="ce_bus" value="${esc(ed.business_name || '')}"></p>
        <p><label for="ce_con">Contact name</label><input id="ce_con" value="${esc(ed.contact_name || '')}"></p>
        <p><label for="ce_em">Email (also their login)</label><input id="ce_em" type="email" required value="${esc(ed.email || '')}"></p>
        <p><label for="ce_ph">Phone</label><input id="ce_ph" type="tel" value="${esc(ed.phone || '')}"></p>
        <p><label for="ce_ad">Address</label><input id="ce_ad" value="${esc(ed.address || '')}"></p>
        <div class="btns"><button type="submit">Save changes</button><button type="button" class="light" id="ceCancel">Cancel</button></div>
      </form></div>` : '';
  const rowHtml = r => `<tr data-uid="${esc(r.id)}"><td><b>${esc(r.business_name || '—')}</b><div class="muted small">${esc(r.contact_name)}${r.address ? ` · ${esc(r.address)}` : ''}</div><div class="muted small">joined ${day(r.created_at)}</div>${r.role === 'customer' && !r.approved && waiting(r).length ? `<div class="note small" style="margin-top:6px">Has ${waiting(r).length} retail order${waiting(r).length > 1 ? 's' : ''} waiting — approving switches ${waiting(r).length > 1 ? 'them' : 'it'} to Ambassador pricing.</div>` : ''}</td>
      <td>${esc(r.email)}<div class="muted small">${esc(r.phone)}</div></td>
      <td><select class="rl" aria-label="Role" ${r.id === S.user.id ? 'disabled' : ''}>${['customer', 'partner', 'admin'].map(x => `<option value="${x}" ${x === r.role ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></td>
      <td><input type="checkbox" class="ap" ${r.approved ? 'checked' : ''} aria-label="Approved"></td>
      <td><div class="btns"><button type="button" class="sm save">Save</button><button type="button" class="light sm edit">Edit</button>${r.id === S.user.id ? '' : '<button type="button" class="light sm del">Delete</button>'}</div></td></tr>`;
  main.innerHTML = `<div class="head"><h1>Customers &amp; users</h1></div>
    ${pending ? `<div class="note"><b>${pending}</b> new sign-up${pending > 1 ? 's' : ''} waiting for approval.</div>` : ''}
    <p class="muted small">Approve a customer to give them wholesale prices and ordering. Set your Mexico partners to “Partner” so they can enter inventory counts and update trucks.</p>
    ${editCard}
    <div class="card scroll"><table class="stack"><thead><tr><th>Business / contact</th><th>Email &amp; phone</th><th>Role</th><th>Approved</th><th></th></tr></thead><tbody>
    ${rows.map(rowHtml).join('')}
    </tbody></table></div>
    ${removed.length ? `<p><button type="button" class="light sm" id="showRemoved">${S.showRemoved ? 'Hide' : 'Show'} removed customers (${removed.length})</button></p>
      ${S.showRemoved ? `<div class="card">${removed.map(r => `<div class="head" data-uid="${esc(r.id)}" style="padding:8px 0;border-bottom:1px solid var(--line,#e5e5e0)"><div><b>${esc(r.business_name || r.contact_name || '—')}</b><div class="muted small">${esc(r.email)} · ${esc(r.phone)}</div></div><button type="button" class="light sm restore">Restore</button></div>`).join('')}
        <p class="muted small">Removed customers keep their past orders and invoices but can't see Ambassador pricing or order.</p></div>` : ''}` : ''}`;
  if (ed) document.getElementById('editCard')?.scrollIntoView({ block: 'start' });
  const armTimers = new WeakMap();
  main.onclick = async e => {
    const el = e.target;
    if (el.id === 'showRemoved') { S.showRemoved = !S.showRemoved; return VIEWS.customers(); }
    if (el.id === 'ceCancel') { S.editCust = null; return VIEWS.customers(); }
    const uid = el.closest('[data-uid]')?.dataset.uid;
    if (el.classList.contains('edit')) { S.editCust = uid; return VIEWS.customers(); }
    if (el.classList.contains('restore')) return busy(el, async () => { await must(sb.rpc('admin_restore_customer', { p_uid: uid })); toast('Customer restored. Tick Approved to give them Ambassador pricing again.'); VIEWS.customers(); });
    if (el.classList.contains('del')) {
      if (!el.classList.contains('armed')) {
        el.classList.add('armed', 'danger'); el.textContent = 'Tap again to delete';
        armTimers.set(el, setTimeout(() => { el.classList.remove('armed', 'danger'); el.textContent = 'Delete'; }, 5000));
        return;
      }
      clearTimeout(armTimers.get(el));
      return busy(el, async () => {
        const res = await must(sb.rpc('admin_remove_customer', { p_uid: uid }));
        toast(res === 'archived' ? 'Removed. They had orders, so their order history and invoices are kept (see “Show removed customers”).' : 'Customer deleted.');
        countPending(); VIEWS.customers();
      });
    }
    if (!el.classList.contains('save')) return;
    const tr = el.closest('tr');
    await busy(el, async () => {
      await must(sb.from('profiles').update({ role: tr.querySelector('.rl').value, approved: tr.querySelector('.ap').checked }).eq('id', tr.dataset.uid));
      const conv = tr.querySelector('.ap').checked ? await sb.from('retail_requests').select('converted_order_id').eq('converted_to', tr.dataset.uid).eq('status', 'converted') : null;
      const n = conv?.data?.length || 0;
      toast(n ? `Approved — ${n} retail order${n > 1 ? 's' : ''} switched to Ambassador order${n > 1 ? 's' : ''} #${conv.data.map(x => x.converted_order_id).join(', #')}` : t('saved'));
      countPending();
    });
  };
  main.onsubmit = async e => {
    if (e.target.id !== 'custEdit') return;
    e.preventDefault();
    const b = e.target.querySelector('button[type=submit]'), v = id => document.getElementById(id).value;
    await busy(b, async () => {
      await must(sb.rpc('admin_update_customer', { p_uid: e.target.dataset.uid, p_business: v('ce_bus'), p_contact: v('ce_con'), p_phone: v('ce_ph'), p_address: v('ce_ad'), p_email: v('ce_em') }));
      toast('Customer updated'); S.editCust = null; VIEWS.customers();
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- admin: setup (products, prices, locations, settings)
VIEWS.setup = () => {
  const s = S.settings, hasMx = S.products.some(p => 'mexico_count' in p), hasRetail = S.products.some(p => 'retail_price' in p);
  main.innerHTML = `<h1>Setup</h1>
  <form id="st" class="card"><h2>Business settings</h2><div class="row">
    <div><label for="s_name">Business name</label><input id="s_name" value="${esc(s.company_name)}"></div>
    <div><label for="s_cap">Truck capacity (lb)</label><input id="s_cap" type="number" min="1" value="${esc(s.truck_capacity_lbs)}"></div>
    <div><label style="display:flex;gap:8px;align-items:center"><input id="s_bo" type="checkbox" ${s.allow_backorders !== false ? 'checked' : ''}> Let customers order more than is in stock (backorders)</label></div></div>
    ${hasTexts() ? `<div class="row" style="margin-top:12px"><div><label for="s_bk">Bookkeeper's cell phone (gets every invoice text)</label><input id="s_bk" type="tel" value="${esc(s.bookkeeper_phone)}" placeholder="210-555-1234"></div>
      <div><label style="display:flex;gap:8px;align-items:center"><input id="s_ti" type="checkbox" ${s.text_invoices !== false ? 'checked' : ''}> Text the invoice to the customer and bookkeeper when an order is marked Completed</label></div></div>` : ''}
    <button type="submit" style="margin-top:12px">Save settings</button></form>
  <div class="card scroll"><h2>Products &amp; wholesale prices</h2><p class="muted small">Use ▲ ▼ to set the order customers see. Leave a price blank to show “Call for price”. Spanish names are what your partners see.${S.hasPallet ? ' Pallet rate is the price per bag when a customer buys a full pallet or more (e.g. 40+ bags) — every bag in that order gets it.' : ''}</p>
    <table class="stack"><thead><tr><th>Order</th><th>Section</th><th>Name</th><th>Spanish name</th><th>Unit / ES</th><th>lb per unit</th><th>Per pallet</th><th>Price</th>${S.hasPallet ? '<th>Pallet rate (each)</th>' : ''}${hasRetail ? '<th>Retail (public)</th>' : ''}<th>Active</th>${hasMx ? '<th>Mexico count</th>' : ''}<th></th></tr></thead><tbody>
    ${groupedProducts(S.products).map(([key, label, all]) => `<tr><td colspan="${(S.hasPallet ? 11 : 10) + (hasMx ? 1 : 0) + (hasRetail ? 1 : 0)}" class="grp">${catIcon(key)}${esc(label)}</td></tr>` + all.map((p, i) => `<tr data-pid="${p.id}"><td><div class="btns" style="flex-wrap:nowrap"><button type="button" class="light sm" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} up">▲</button><button type="button" class="light sm" data-move="1" ${i === all.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} down">▼</button></div></td>
      <td><select class="p_cat" aria-label="Section">${CATS.map(([k, en]) => `<option value="${k}" ${k === (p.category || 'hay') ? 'selected' : ''}>${en}</option>`).join('')}</select></td>
      <td><input class="p_name" value="${esc(p.name)}" aria-label="Name"></td><td><input class="p_es" value="${esc(p.name_es)}" aria-label="Spanish name"></td>
      <td><div class="pal"><input class="p_unit" value="${esc(p.unit)}" aria-label="Unit"><input class="p_unit_es" value="${esc(p.unit_es)}" aria-label="Spanish unit"></div></td>
      <td><input class="num p_lbs" type="number" min="0" value="${esc(p.lbs_per_unit)}" aria-label="lb per unit"></td><td><input class="num p_pal" type="number" min="0" value="${esc(p.units_per_pallet ?? '')}" aria-label="Units per pallet"></td>
      <td><input class="num p_price" type="number" min="0" step="0.01" value="${esc(S.prices[p.id] ?? '')}" aria-label="Wholesale price"></td>
      ${hasRetail ? `<td><input class="num p_retail" type="number" min="0" step="0.01" value="${esc(p.retail_price ?? '')}" aria-label="Retail price shown on the public page"></td>` : ''}
      ${S.hasPallet ? `<td><input class="num p_palprice" type="number" min="0" step="0.01" value="${esc(S.pallet[p.id] ?? '')}" aria-label="Price per unit when buying a pallet or more" ${p.units_per_pallet ? '' : 'disabled title="Set Per pallet first"'}></td>` : ''}
      <td><input type="checkbox" class="p_act" ${p.active ? 'checked' : ''} aria-label="Active"></td>${hasMx ? `<td><input type="checkbox" class="p_mx" ${p.mexico_count !== false ? 'checked' : ''} aria-label="Counted in Mexico"></td>` : ''}<td><div class="btns" style="flex-wrap:nowrap"><button type="button" class="sm" data-saveprod>Save</button><button type="button" class="danger sm" data-delprod>Delete</button></div></td></tr>`).join('')).join('')}
    </tbody></table><div class="btns" style="margin-top:12px">${CATS.map(([k, en]) => `<button type="button" class="light" data-addprod="${k}">Add ${en.toLowerCase()} product</button>`).join('')}</div></div>
  <div class="card scroll"><h2>Locations</h2><p class="muted small">“Mexico” locations are where partners enter counts. Customers can order from locations with “Customers order here” checked.</p>
    <table class="stack"><thead><tr><th>Code</th><th>Name</th><th>Type</th><th>Customers order here</th><th>Active</th><th></th></tr></thead><tbody>
    ${S.locations.map(l => `<tr data-lid="${l.id}"><td><input class="l_code" value="${esc(l.code)}" aria-label="Code"></td><td><input class="l_name" value="${esc(l.name)}" aria-label="Name"></td>
      <td><select class="l_kind" aria-label="Type"><option value="warehouse" ${l.kind === 'warehouse' ? 'selected' : ''}>Warehouse (US)</option><option value="mexico" ${l.kind === 'mexico' ? 'selected' : ''}>Mexico</option></select></td>
      <td><input type="checkbox" class="l_co" ${l.customer_can_order ? 'checked' : ''} aria-label="Customers order here"></td><td><input type="checkbox" class="l_act" ${l.active ? 'checked' : ''} aria-label="Active"></td>
      <td><button type="button" class="sm" data-saveloc>Save</button></td></tr>`).join('')}
    </tbody></table><div class="btns" style="margin-top:12px"><button type="button" class="light" id="addLoc">Add location</button></div></div>`;
  const reload = async () => { await loadCommon(); VIEWS.setup(); };
  main.onsubmit = async e => {
    e.preventDefault();
    await busy(e.target.querySelector('button'), async () => {
      await must(sb.from('settings').update({ company_name: f_('s_name').value.trim() || 'Alfalfa Wholesale', truck_capacity_lbs: Number(f_('s_cap').value) || 48000, allow_backorders: f_('s_bo').checked, ...(hasTexts() ? { bookkeeper_phone: f_('s_bk').value.trim(), text_invoices: f_('s_ti').checked } : {}) }).eq('id', 1));
      toast(t('saved')); await reload();
    });
  };
  main.onclick = async e => {
    const tr = e.target.closest('tr'), v = c => tr.querySelector(c);
    const mv = e.target.closest('[data-move]');
    if (mv) await busy(mv, async () => {
      // Renumber everything in display order, swap with the neighbour in the same section, save only changed rows.
      const list = ordered(S.products), i = list.findIndex(p => p.id === Number(tr.dataset.pid)), j = i + Number(mv.dataset.move);
      if (j < 0 || j >= list.length || (list[j].category || 'hay') !== (list[i].category || 'hay')) return;
      [list[i], list[j]] = [list[j], list[i]];
      for (const [k, p] of list.entries()) if (p.sort !== k + 1) await must(sb.from('products').update({ sort: k + 1 }).eq('id', p.id));
      await reload();
    });
    if (e.target.matches('[data-saveprod]')) await busy(e.target, async () => {
      const id = Number(tr.dataset.pid), price = v('.p_price').value;
      await must(sb.from('products').update({ category: v('.p_cat').value, name: v('.p_name').value.trim(), name_es: v('.p_es').value.trim(), unit: v('.p_unit').value.trim(), unit_es: v('.p_unit_es').value.trim(),
        lbs_per_unit: Number(v('.p_lbs').value) || 0, units_per_pallet: Number(v('.p_pal').value) || null, active: v('.p_act').checked, ...(hasMx ? { mexico_count: v('.p_mx').checked } : {}), ...(hasRetail ? { retail_price: v('.p_retail').value === '' ? null : Number(v('.p_retail').value) } : {}) }).eq('id', id));
      const priceRow = { product_id: id, wholesale_price: price === '' ? null : Number(price) };
      if (S.hasPallet) { const pp = v('.p_palprice').value; priceRow.pallet_price = pp === '' ? null : Number(pp); }
      await must(sb.from('product_prices').upsert(priceRow));
      toast(t('saved')); await reload();
    });
    if (e.target.matches('[data-saveloc]')) await busy(e.target, async () => {
      await must(sb.from('locations').update({ code: v('.l_code').value.trim(), name: v('.l_name').value.trim(), kind: v('.l_kind').value, customer_can_order: v('.l_co').checked, active: v('.l_act').checked }).eq('id', Number(tr.dataset.lid)));
      toast(t('saved')); await reload();
    });
    const addBtn = e.target.closest('[data-addprod]');
    if (addBtn) await busy(addBtn, async () => {
      const cat = addBtn.dataset.addprod, sec = ordered(S.products).filter(p => (p.category || 'hay') === cat);
      const p = await must(sb.from('products').insert({ sku: 'NEW-' + Date.now().toString(36).toUpperCase(), name: 'New product', category: cat,
        unit: cat === 'hay' ? 'bale' : 'bag', unit_es: cat === 'hay' ? 'paca' : 'saco',
        sort: sec.length ? Math.max(...sec.map(x => x.sort || 0)) + 1 : Math.max(0, ...S.products.map(x => x.sort || 0)) + 1 }).select('id').single());
      await must(sb.from('product_prices').upsert({ product_id: p.id, wholesale_price: null }));
      toast('Product added at the end of its section — fill in its details, then use ▲ to move it'); await reload();
    });
    if (e.target.matches('[data-delprod]')) {
      const id = Number(tr.dataset.pid), name = prod(id)?.name || 'this product';
      if (!confirm(`Delete “${name}”? Its stock counts and price are removed too. This can't be undone.`)) return;
      await busy(e.target, async () => {
        const { error } = await sb.from('products').delete().eq('id', id);
        if (error && error.code === '23503') {   // still on past orders or trucks: hide it instead
          await must(sb.from('products').update({ active: false }).eq('id', id));
          toast(`“${name}” is on past orders or trucks, so it was hidden instead of deleted.`);
        } else if (error) throw error;
        else toast(`“${name}” deleted`);
        await reload();
      });
    }
    if (e.target.id === 'addLoc') await busy(e.target, async () => {
      await must(sb.from('locations').insert({ code: 'LOC' + (S.locations.length + 1) + '-' + Date.now().toString(36).slice(-3).toUpperCase(), name: 'New location', sort: S.locations.length + 1 }));
      toast('Location added — rename it below'); await reload();
    });
  };
  labelStacks();
};

boot();
