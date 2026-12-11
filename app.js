import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const notConfigured = SUPABASE_URL.includes('YOUR-PROJECT');
const sb = notConfigured ? null : createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const main = document.getElementById('main');
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
             set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };

const S = { user: null, profile: null, settings: {}, products: [], prices: {}, locations: [],
  lang: ls.get('lang') || 'en', tok: 0, authMode: 'signin', recovery: false, cart: {}, newOrders: 0,
  orderLoc: null, countLoc: null, invLoc: null, ordFilter: 'open', ordLoc: '', truckForm: null, channel: null };

// ---------------------------------------------------------------- i18n
const T = {
  en: {
    signin: 'Sign in', signup: 'Create account', email: 'Email', password: 'Password', business: 'Business name',
    contact: 'Contact name', phone: 'Phone', address: 'Delivery address', forgot: 'Forgot password?', signout: 'Sign out',
    nav_order: 'Place order', nav_my: 'My orders', nav_account: 'Account', nav_welcome: 'Welcome', nav_count: 'Inventory count',
    nav_loads: 'Trucks', nav_orders: 'Orders', nav_inventory: 'Inventory', nav_trucks: 'Trucks', nav_customers: 'Customers', nav_setup: 'Setup',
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
    signin: 'Iniciar sesión', signup: 'Crear cuenta', email: 'Correo', password: 'Contraseña', business: 'Nombre del negocio',
    contact: 'Nombre de contacto', phone: 'Teléfono', address: 'Dirección de entrega', forgot: '¿Olvidaste tu contraseña?', signout: 'Salir',
    nav_order: 'Hacer pedido', nav_my: 'Mis pedidos', nav_account: 'Cuenta', nav_welcome: 'Bienvenido', nav_count: 'Conteo de inventario',
    nav_loads: 'Camiones', nav_orders: 'Pedidos', nav_inventory: 'Inventario', nav_trucks: 'Camiones', nav_customers: 'Clientes', nav_setup: 'Configuración',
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
const qtyText = (p, q) => `${num(q)} ${esc(punit(p))}${p?.units_per_pallet && q >= p.units_per_pallet ? ` <span class="muted small">(${num(q / p.units_per_pallet)} ${esc(t('pallets'))})</span>` : ''}`;
// Price for q units. Buying a full pallet's worth or more (e.g. 40+ bags) gets the pallet rate on EVERY unit;
// fewer than that pay the regular unit price. Returns { amount, unpriced }.
function linePrice(p, q) {
  const n = Number(p?.units_per_pallet) || 0, rate = S.pallet[p?.id], unit = S.prices[p?.id];
  if (n && rate != null && q >= n) return { amount: q * Number(rate), unpriced: false };
  return { amount: q * Number(unit || 0), unpriced: q > 0 && unit == null };
}
const CATS = [['hay', 'Hay', 'Heno'], ['pellets', 'Pellets', 'Pellet']];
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
const smsTermsLink = () => `<a href="${esc(location.pathname)}?terms=sms" target="_blank" rel="noopener">Text message terms &amp; privacy</a>`;
const hasTexts = () => 'bookkeeper_phone' in (S.settings || {});
const fresh = tok => tok === S.tok;
const errText = e => e?.message || e?.error_description || String(e);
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
  document.getElementById('brandName').textContent = S.settings.company_name || 'Alfalfa Wholesale';
  document.title = S.settings.company_name || 'Alfalfa Wholesale';
}

function watchOrders() {
  if (S.channel) { sb.removeChannel(S.channel); S.channel = null; }
  if (!isAdmin()) return;
  S.channel = sb.channel('new-orders')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, payload => {
      S.newOrders++; toast(`New order #${payload.new.id}`);
      if (S.route === 'orders') render(); else renderTop();
    }).subscribe();
}

// ---------------------------------------------------------------- routing
function routesFor() {
  if (!S.profile) return [];
  if (role() === 'admin') return ['orders', 'inventory', 'count', 'trucks', 'customers', 'setup', 'order'];
  if (role() === 'partner') return ['count', 'loads'];
  if (S.profile.approved) return ['order', 'my', 'account'];
  return ['welcome'];
}
const VIEWS = {};
function renderTop() {
  document.getElementById('langBtn').textContent = S.lang === 'en' ? 'ES' : 'EN';
  const so = document.getElementById('signOutBtn'); so.hidden = !S.user; so.textContent = t('signout');
  document.getElementById('whoName').textContent = S.profile ? (S.profile.business_name || S.profile.contact_name || S.profile.email || '') : '';
  const routes = routesFor();
  document.getElementById('nav').innerHTML = routes.map(r =>
    `<a href="#${r}" class="${r === S.route ? 'on' : ''}">${esc(r === 'order' && isAdmin() ? 'Test order' : t('nav_' + r))}${r === 'orders' && S.newOrders ? ` <span class="badge b-new">${S.newOrders}</span>` : ''}</a>`).join('');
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
  return `<ul class="cat">${ordered(S.products.filter(p => p.active)).map(p => `<li><b>${esc(pname(p))}</b>
    <span class="muted small"> · ${esc(punit(p))}${p.lbs_per_unit ? ` · ~${num(p.lbs_per_unit)} lb` : ''}${p.units_per_pallet ? ` · ${num(p.units_per_pallet)} per pallet` : ''}</span>
    ${showPrices ? `<span style="float:right">${money(S.prices[p.id])}</span>` : ''}</li>`).join('') || `<li class="muted">—</li>`}</ul>`;
}
function viewAuth() {
  const up = S.authMode === 'signup';
  main.innerHTML = `<div class="hero">
    <div><h1>Wholesale alfalfa hay &amp; pellets</h1>
      <p class="muted">Customers: sign in to see wholesale pricing, check what's in stock at each location, and place orders online.</p>
      <div class="card"><h3>Products</h3>${catalogHtml(false)}</div></div>
    <div class="card">
      <div class="tabs"><button type="button" data-mode="signin" class="${up ? '' : 'on'}">${t('signin')}</button>
        <button type="button" data-mode="signup" class="${up ? 'on' : ''}">${t('signup')}</button></div>
      <form id="authForm">
        ${up ? `<p><label for="a_bus">${t('business')}</label><input id="a_bus" required autocomplete="organization"></p>
          <p><label for="a_con">${t('contact')}</label><input id="a_con" required autocomplete="name"></p>
          <p><label for="a_ph">${t('phone')}</label><input id="a_ph" type="tel" required autocomplete="tel"></p>
          <p><label style="display:flex;gap:10px;align-items:flex-start;font-weight:500;color:var(--ink)"><input id="a_sms" type="checkbox" style="flex:none;margin-top:2px"> <span>${smsConsentText()} ${smsTermsLink()}</span></label></p>` : ''}
        <p><label for="a_em">${t('email')}</label><input id="a_em" type="email" required autocomplete="email"></p>
        <p><label for="a_pw">${t('password')}</label><input id="a_pw" type="password" required minlength="8" autocomplete="${up ? 'new-password' : 'current-password'}"></p>
        <div id="authMsg"></div>
        <button type="submit" style="width:100%">${up ? t('signup') : t('signin')}</button>
      </form>
      ${up ? '' : `<p class="small"><a href="#" id="forgot">${t('forgot')}</a></p>`}
    </div></div>`;
  const msg = (h, bad) => (document.getElementById('authMsg').innerHTML = `<div class="${bad ? 'err' : 'note'}">${esc(h)}</div>`);
  main.onclick = async e => {
    const m = e.target.closest('[data-mode]');
    if (m) { S.authMode = m.dataset.mode; viewAuth(); }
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
    const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
    const email = document.getElementById('a_em').value.trim(), password = document.getElementById('a_pw').value;
    try {
      if (up) {
        const { data, error } = await sb.auth.signUp({ email, password, options: {
          emailRedirectTo: location.origin + location.pathname,
          data: { business_name: document.getElementById('a_bus').value.trim(), contact_name: document.getElementById('a_con').value.trim(), phone: document.getElementById('a_ph').value.trim(),
            sms_opt_in: document.getElementById('a_sms').checked, sms_opt_in_at: document.getElementById('a_sms').checked ? new Date().toISOString() : null } } });
        if (error) throw error;
        if (!data.session) msg('Account created. Check your email to confirm it, then sign in.');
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
  main.innerHTML = `<div class="note"><b>Thanks for signing up!</b> Your account is waiting for approval. Once we approve it you'll see wholesale prices and can place orders here.</div>
    <div class="grid2">${accountForm()}<div class="card"><h2>Products</h2>${catalogHtml(false)}</div></div>`;
  bindAccount();
};
VIEWS.account = () => { main.innerHTML = accountForm(); bindAccount(); };

// ---------------------------------------------------------------- customer: place order
// Order-form rows for one product. Products sold on pallets get two lines — "pallet of N" and single units —
// that both draw on the same stock (counted in units).
function orderRows(p, stock) {
  const av = Math.max(0, stock[p.id] || 0), n = Number(p.units_per_pallet) || 0, c = S.cart[p.id] || 0;
  const avail = `<td class="n">${av ? num(av) + (n ? `<div class="muted small">${num(Math.floor(av / n))} pallets</div>` : '') : '<span class="muted">0</span>'}</td>`;
  const input = (cls, val, lab) => `<td><div class="pal"><input class="num ${cls}" type="number" min="0" step="1" inputmode="numeric" value="${val || ''}" aria-label="${esc(lab)}"></div><div class="small pn"></div></td>`;
  const unitPrice = S.prices[p.id] == null ? '<span class="muted small">Call for price</span>' : `${money(S.prices[p.id])}<span class="muted small">/${esc(punit(p))}</span>`;
  if (!n) return `<tr data-pid="${p.id}" data-kind="one"><td><b>${esc(pname(p))}</b><div class="muted small">per ${esc(punit(p))}${p.lbs_per_unit ? ` · ~${num(p.lbs_per_unit)} lb` : ''}</div></td>
      <td class="n">${unitPrice}</td>${avail}${input('q', c, 'Quantity of ' + pname(p))}<td class="n lt"></td></tr>`;
  const rate = S.pallet[p.id] ?? S.prices[p.id];
  return `<tr data-pid="${p.id}" data-kind="pal"><td><b>${esc(pname(p))} — pallet of ${num(n)}</b><div class="muted small">per pallet · ${num(n)} ${esc(punit(p))}s${p.lbs_per_unit ? ` · ~${num(n * p.lbs_per_unit)} lb` : ''}</div></td>
      <td class="n">${rate == null ? '<span class="muted small">Call for price</span>' : `${money(n * rate)}<span class="muted small">/pallet</span>`}</td>${avail}${input('qp', Math.floor(c / n), 'Pallets of ' + pname(p))}<td class="n lt"></td></tr>
    <tr data-pid="${p.id}" data-kind="bag"><td><b>${esc(pname(p))} — single ${esc(punit(p))}s</b><div class="muted small">per ${esc(punit(p))}${p.lbs_per_unit ? ` · ~${num(p.lbs_per_unit)} lb` : ''}</div></td>
      <td class="n">${unitPrice}</td><td class="n"></td>${input('ql', c % n, `Single ${punit(p)}s of ${pname(p)}`)}<td class="n lt"></td></tr>`;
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
  main.innerHTML = `<div class="head"><h1>Place an order</h1></div>
  <div class="hero order-grid">
    <div class="card scroll"><table class="stack"><thead><tr><th>Product</th><th class="n">Price</th><th class="n">Available</th><th>Quantity</th><th class="n">Line total</th></tr></thead><tbody>
    ${groupedProducts(prods).map(([, label, list]) => `<tr><td colspan="5" class="grp">${esc(label)}</td></tr>` + list.map(p => orderRows(p, stock)).join('')).join('')}
    </tbody></table></div>
    <form id="of" class="card">
      <p><label for="o_loc">Pick up from / ship from</label><select id="o_loc">${locs.map(l => `<option value="${l.id}" ${l.id === S.orderLoc ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></p>
      <p><label for="o_need">Needed by</label><input id="o_need" type="date" min="${today()}"></p>
      <p><label for="o_ful">Pickup or delivery</label><select id="o_ful"><option value="pickup">Pickup</option><option value="delivery">Delivery</option></select></p>
      <p id="o_adw" hidden><label for="o_ad">Delivery address</label><textarea id="o_ad">${esc(S.profile.address)}</textarea></p>
      <p><label for="o_notes">Notes</label><textarea id="o_notes" placeholder="Anything we should know"></textarea></p>
      <div id="o_warn"></div>
      <p class="muted small" id="o_wt"></p>
      <div class="head"><span>Total</span><span class="total" id="o_total">$0.00</span></div>
      <button type="submit" style="width:100%">Send order</button>
    </form></div>`;
  const recalc = () => {
    let total = 0, unpriced = false, short = [];
    const val = el => Math.max(0, Math.floor(Number(el?.value) || 0));
    for (const p of prods) {
      const rows = [...main.querySelectorAll(`tr[data-pid="${p.id}"]`)]; if (!rows.length) continue;
      const n = Number(p.units_per_pallet) || 0, row = k => rows.find(r => r.dataset.kind === k);
      const pallets = n ? val(row('pal')?.querySelector('.qp')) : 0, singles = n ? val(row('bag')?.querySelector('.ql')) : val(row('one')?.querySelector('.q'));
      const q = pallets * n + singles; S.cart[p.id] = q;
      const lp = linePrice(p, q), each = q ? lp.amount / q : 0;   // pallet rate applies to every unit once q reaches a pallet
      const show = (r, units) => { if (!r) return; r.querySelector('.lt').textContent = units ? (lp.unpriced && !lp.amount ? '—' : money(units * each)) : ''; };
      if (n) {
        show(row('pal'), pallets * n); show(row('bag'), singles);
        row('pal').querySelector('.pn').textContent = pallets ? `= ${num(pallets * n)} ${punit(p)}s` : '';
        row('bag').querySelector('.pn').textContent = singles && q >= n && S.pallet[p.id] != null ? 'at pallet rate' : '';
      } else show(row('one'), q);
      if (q && lp.unpriced) unpriced = true;
      total += lp.amount;
      if (q > Math.max(0, stock[p.id] || 0)) short.push(pname(p));
    }
    f_('o_total').textContent = money(total);
    f_('o_wt').textContent = `Estimated weight: ${num(weightOf(S.cart))} lb${unpriced ? ' · items marked “Call for price” are priced when we confirm' : ''}`;
    f_('o_warn').innerHTML = short.length ? `<div class="${backAllowed ? 'note' : 'err'}">More than we have in stock: ${esc(short.join(', '))}. ${backAllowed ? 'The extra will be backordered and filled from the next truck.' : 'Please lower the quantity.'}</div>` : '';
  };
  recalc();
  main.oninput = e => { if (e.target.matches('.q, .qp, .ql')) recalc(); };
  main.onchange = e => {
    if (e.target.id === 'o_loc') { S.orderLoc = Number(e.target.value); VIEWS.order(); }
    if (e.target.id === 'o_ful') f_('o_adw').hidden = e.target.value !== 'delivery';
  };
  main.onsubmit = async e => {
    e.preventDefault();
    const items = Object.entries(S.cart).filter(([, q]) => q > 0).map(([pid, q]) => ({ product_id: Number(pid), qty: q }));
    if (!items.length) return toast('Add a quantity for at least one product.', true);
    await busy(e.target.querySelector('button[type=submit]'), async () => {
      const id = await must(sb.rpc('place_order', { p_location: S.orderLoc, p_need_by: f_('o_need').value || null,
        p_fulfillment: f_('o_ful').value, p_address: f_('o_ad').value, p_notes: f_('o_notes').value, p_items: items }));
      S.cart = {}; toast(`Order #${id} sent — thank you!`); location.hash = isAdmin() ? '#orders' : '#my';
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- order card (shared)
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
    <div class="head"><span>Total</span><span class="total">${money(o.total)}</span></div></div>`;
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
  const rows = await must(sb.from('orders').select('*, customer:profiles(business_name,contact_name,phone,email,address), order_items(*)').order('created_at', { ascending: false }).limit(400));
  if (!fresh(tok)) return;
  const open = rows.filter(o => ['new', 'confirmed', 'ready'].includes(o.status));
  const filters = { open: ['Open', o => ['new', 'confirmed', 'ready'].includes(o.status)], new: ['New', o => o.status === 'new'],
    ready: ['Ready', o => o.status === 'ready'], completed: ['Completed', o => o.status === 'completed'], cancelled: ['Cancelled', o => o.status === 'cancelled'], all: ['All', () => true] };
  const shown = rows.filter(filters[S.ordFilter][1]).filter(o => !S.ordLoc || o.location_id === Number(S.ordLoc));
  const wh = S.locations.filter(l => l.customer_can_order);
  const sums = {}; open.forEach(o => o.order_items.forEach(i => { const k = i.product_id + ':' + o.location_id; sums[k] = (sums[k] || 0) + Number(i.qty); }));
  const usedProds = ordered(S.products).filter(p => wh.some(l => sums[p.id + ':' + l.id]));
  const dueSoon = open.filter(o => o.need_by && o.need_by <= today()).length;
  main.innerHTML = `<div class="head"><h1>Orders</h1><button type="button" class="light" id="refresh">Refresh</button></div>
    <div class="stats"><div class="stat"><b>${rows.filter(o => o.status === 'new').length}</b>new — need confirming</div>
      <div class="stat"><b>${open.length}</b>open orders</div><div class="stat"><b>${dueSoon}</b>due today or overdue</div>
      <div class="stat"><b>${money(open.reduce((a, o) => a + Number(o.total), 0))}</b>open order value</div></div>
    <div class="card scroll"><h3>What open orders need, by location</h3>${usedProds.length ? `<table class="stack"><thead><tr><th>Product</th>${wh.map(l => `<th class="n">${esc(l.name)}</th>`).join('')}</tr></thead><tbody>
      ${usedProds.map(p => `<tr><td>${esc(p.name)}</td>${wh.map(l => `<td class="n">${sums[p.id + ':' + l.id] ? qtyText(p, sums[p.id + ':' + l.id]) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p class="muted">No open orders.</p>`}</div>
    <div class="row" style="margin-bottom:14px"><div class="tabs" style="flex:3 1 380px;margin:0">${Object.entries(filters).map(([k, [lab]]) => `<button type="button" data-f="${k}" class="${k === S.ordFilter ? 'on' : ''}">${lab}</button>`).join('')}</div>
      <div><label for="flt_loc">Location</label><select id="flt_loc"><option value="">All locations</option>${wh.map(l => `<option value="${l.id}" ${String(l.id) === String(S.ordLoc) ? 'selected' : ''}>${esc(l.name)}</option>`).join('')}</select></div></div>
    ${shown.length ? shown.map(o => orderCard(o, true)).join('') : `<div class="card muted">No orders here.</div>`}
    ${rows.length === 400 ? '<p class="muted small">Showing the latest 400 orders.</p>' : ''}`;
  bindOrderActions(() => VIEWS.orders());
  const base = main.onclick;
  main.onclick = e => {
    const f = e.target.closest('[data-f]'); if (f) { S.ordFilter = f.dataset.f; return VIEWS.orders(); }
    if (e.target.id === 'refresh') return VIEWS.orders();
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
        : `<div class="pal"><input class="num cn" type="number" min="0" step="1" inputmode="numeric" aria-label="${esc(t('newcount'))}"><span class="small">${esc(punit(p))}</span></div>`}</td></tr>`; }).join('')}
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
VIEWS.customers = async () => {
  const tok = S.tok;
  main.innerHTML = `<p class="muted">${t('loading')}</p>`;
  const rows = await must(sb.from('profiles').select('*').order('created_at', { ascending: false }));
  if (!fresh(tok)) return;
  rows.sort((a, b) => (a.role === 'customer' && !a.approved ? 0 : 1) - (b.role === 'customer' && !b.approved ? 0 : 1));
  const pending = rows.filter(r => r.role === 'customer' && !r.approved).length;
  main.innerHTML = `<div class="head"><h1>Customers &amp; users</h1></div>
    ${pending ? `<div class="note"><b>${pending}</b> new sign-up${pending > 1 ? 's' : ''} waiting for approval.</div>` : ''}
    <p class="muted small">Approve a customer to give them wholesale prices and ordering. Set your Mexico partners to “Partner” so they can enter inventory counts and update trucks.</p>
    <div class="card scroll"><table class="stack"><thead><tr><th>Business / contact</th><th>Email &amp; phone</th><th>Role</th><th>Approved</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr data-uid="${esc(r.id)}"><td><b>${esc(r.business_name || '—')}</b><div class="muted small">${esc(r.contact_name)}${r.address ? ` · ${esc(r.address)}` : ''}</div><div class="muted small">joined ${day(r.created_at)}</div></td>
      <td>${esc(r.email)}<div class="muted small">${esc(r.phone)}</div></td>
      <td><select class="rl" aria-label="Role" ${r.id === S.user.id ? 'disabled' : ''}>${['customer', 'partner', 'admin'].map(x => `<option value="${x}" ${x === r.role ? 'selected' : ''}>${x[0].toUpperCase() + x.slice(1)}</option>`).join('')}</select></td>
      <td><input type="checkbox" class="ap" ${r.approved ? 'checked' : ''} aria-label="Approved"></td>
      <td><button type="button" class="sm save">Save</button></td></tr>`).join('')}
    </tbody></table></div>`;
  main.onclick = async e => {
    if (!e.target.classList.contains('save')) return;
    const tr = e.target.closest('tr');
    await busy(e.target, async () => {
      await must(sb.from('profiles').update({ role: tr.querySelector('.rl').value, approved: tr.querySelector('.ap').checked }).eq('id', tr.dataset.uid));
      toast(t('saved'));
    });
  };
  labelStacks();
};

// ---------------------------------------------------------------- admin: setup (products, prices, locations, settings)
VIEWS.setup = () => {
  const s = S.settings, hasMx = S.products.some(p => 'mexico_count' in p);
  main.innerHTML = `<h1>Setup</h1>
  <form id="st" class="card"><h2>Business settings</h2><div class="row">
    <div><label for="s_name">Business name</label><input id="s_name" value="${esc(s.company_name)}"></div>
    <div><label for="s_cap">Truck capacity (lb)</label><input id="s_cap" type="number" min="1" value="${esc(s.truck_capacity_lbs)}"></div>
    <div><label style="display:flex;gap:8px;align-items:center"><input id="s_bo" type="checkbox" ${s.allow_backorders !== false ? 'checked' : ''}> Let customers order more than is in stock (backorders)</label></div></div>
    ${hasTexts() ? `<div class="row" style="margin-top:12px"><div><label for="s_bk">Bookkeeper's cell phone (gets every invoice text)</label><input id="s_bk" type="tel" value="${esc(s.bookkeeper_phone)}" placeholder="210-555-1234"></div>
      <div><label style="display:flex;gap:8px;align-items:center"><input id="s_ti" type="checkbox" ${s.text_invoices !== false ? 'checked' : ''}> Text the invoice to the customer and bookkeeper when an order is marked Completed</label></div></div>` : ''}
    <button type="submit" style="margin-top:12px">Save settings</button></form>
  <div class="card scroll"><h2>Products &amp; wholesale prices</h2><p class="muted small">Use ▲ ▼ to set the order customers see. Leave a price blank to show “Call for price”. Spanish names are what your partners see.${S.hasPallet ? ' Pallet rate is the price per bag when a customer buys a full pallet or more (e.g. 40+ bags) — every bag in that order gets it.' : ''}</p>
    <table class="stack"><thead><tr><th>Order</th><th>Section</th><th>Name</th><th>Spanish name</th><th>Unit / ES</th><th>lb per unit</th><th>Per pallet</th><th>Price</th>${S.hasPallet ? '<th>Pallet rate (each)</th>' : ''}<th>Active</th>${hasMx ? '<th>Mexico count</th>' : ''}<th></th></tr></thead><tbody>
    ${groupedProducts(S.products).map(([key, label, all]) => `<tr><td colspan="${(S.hasPallet ? 11 : 10) + (hasMx ? 1 : 0)}" class="grp">${esc(label)}</td></tr>` + all.map((p, i) => `<tr data-pid="${p.id}"><td><div class="btns" style="flex-wrap:nowrap"><button type="button" class="light sm" data-move="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} up">▲</button><button type="button" class="light sm" data-move="1" ${i === all.length - 1 ? 'disabled' : ''} aria-label="Move ${esc(p.name)} down">▼</button></div></td>
      <td><select class="p_cat" aria-label="Section">${CATS.map(([k, en]) => `<option value="${k}" ${k === (p.category || 'hay') ? 'selected' : ''}>${en}</option>`).join('')}</select></td>
      <td><input class="p_name" value="${esc(p.name)}" aria-label="Name"></td><td><input class="p_es" value="${esc(p.name_es)}" aria-label="Spanish name"></td>
      <td><div class="pal"><input class="p_unit" value="${esc(p.unit)}" aria-label="Unit"><input class="p_unit_es" value="${esc(p.unit_es)}" aria-label="Spanish unit"></div></td>
      <td><input class="num p_lbs" type="number" min="0" value="${esc(p.lbs_per_unit)}" aria-label="lb per unit"></td><td><input class="num p_pal" type="number" min="0" value="${esc(p.units_per_pallet ?? '')}" aria-label="Units per pallet"></td>
      <td><input class="num p_price" type="number" min="0" step="0.01" value="${esc(S.prices[p.id] ?? '')}" aria-label="Wholesale price"></td>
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
        lbs_per_unit: Number(v('.p_lbs').value) || 0, units_per_pallet: Number(v('.p_pal').value) || null, active: v('.p_act').checked, ...(hasMx ? { mexico_count: v('.p_mx').checked } : {}) }).eq('id', id));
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
