// Supabase Edge Function: texts an order's invoice link to the customer and the bookkeeper via Twilio.
// Called from the app (admins only) when an order is marked Completed, or with the "Text invoice" button.
// Twilio keys are read from the locked public.app_secrets table:
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM (your Twilio number, e.g. +12105551234)
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

// US numbers: keep digits, add +1. Numbers already starting with + are kept as typed.
function e164(raw: string | null | undefined): string | null {
  const s = String(raw ?? '').trim();
  if (!s) return null;
  if (s.startsWith('+')) return '+' + s.slice(1).replace(/\D/g, '');
  const d = s.replace(/\D/g, '');
  if (d.length === 10) return '+1' + d;
  if (d.length === 11 && d.startsWith('1')) return '+' + d;
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    // Only admins may send.
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth } = await db.auth.getUser(jwt);
    if (!auth?.user) return json({ error: 'Please sign in.' }, 401);
    const { data: me } = await db.from('profiles').select('role').eq('id', auth.user.id).single();
    if (me?.role !== 'admin') return json({ error: 'Admins only.' }, 403);

    const { order_id, site_url } = await req.json();
    if (!order_id || typeof site_url !== 'string' || !/^https:\/\//.test(site_url)) return json({ error: 'Bad request.' }, 400);

    const { data: o, error: oe } = await db.from('orders')
      .select('id, total, status, invoice_token, customer_id, customer:profiles(business_name, contact_name, phone)')
      .eq('id', order_id).single();
    if (oe || !o) return json({ error: 'Order not found.' }, 404);
    if (o.status === 'cancelled') return json({ error: 'Cancelled orders have no invoice.' }, 400);

    const { data: st } = await db.from('settings').select('company_name, bookkeeper_phone').eq('id', 1).single();
    const { data: sec } = await db.from('app_secrets').select('name, value');
    const key = (n: string) => sec?.find((r) => r.name === n)?.value;
    const sid = key('TWILIO_ACCOUNT_SID'), token = key('TWILIO_AUTH_TOKEN'), from = key('TWILIO_FROM');
    if (!sid || !token || !from) return json({ error: 'Texting is not set up yet (Twilio keys missing).' }, 400);

    // deno-lint-ignore no-explicit-any
    const c: any = o.customer ?? {};
    // Customers only get texts if they ticked the opt-in box (stored on their login).
    const { data: cu } = await db.auth.admin.getUserById(o.customer_id);
    const optedIn = cu?.user?.user_metadata?.sms_opt_in === true;
    const link = `${site_url.split('?')[0].split('#')[0]}?invoice=${o.invoice_token}`;
    const total = '$' + Number(o.total).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const company = st?.company_name || 'Alfalfa Depot';
    const who = c.business_name || c.contact_name || 'your order';

    const targets = [
      { to: e164(c.phone), label: 'customer', body: `${company}: thank you! Invoice #${o.id} (${total}) is ready: ${link}` },
      { to: e164(st?.bookkeeper_phone), label: 'bookkeeper', body: `${company}: invoice #${o.id} for ${who} (${total}): ${link}` },
    ];
    const sent: string[] = [], failed: string[] = [];
    for (const t of targets) {
      if (t.label === 'customer' && !optedIn) { failed.push('customer: has not agreed to texts (Account page checkbox)'); continue; }
      if (!t.to) { failed.push(`${t.label}: no valid phone number`); continue; }
      const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
        method: 'POST',
        headers: { Authorization: 'Basic ' + btoa(`${sid}:${token}`), 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ To: t.to, From: from, Body: t.body }),
      });
      if (r.ok) sent.push(t.label);
      else { const e = await r.json().catch(() => ({})); failed.push(`${t.label}: ${e.message ?? r.status}`); }
    }
    if (sent.length) await db.from('orders').update({ invoice_texted_at: new Date().toISOString() }).eq('id', o.id);
    return json({ sent, failed });
  } catch (e) {
    return json({ error: String((e as Error)?.message ?? e) }, 500);
  }
});
