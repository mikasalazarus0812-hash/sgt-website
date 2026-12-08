// GET  /api/peach-checkout  -> which Peach methods are on (the website uses this to show them)
// POST /api/peach-checkout  -> starts a Peach Hosted Checkout for one order, returns { ok, redirectUrl }
const crypto = require('crypto');
const P = require('../lib/peach');

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    return res.status(200).json({ configured: P.configured(), test: !P.LIVE, methods: P.configured() ? P.methods() : [] });
  }
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });
  if (!P.configured()) return res.status(503).json({ ok: false, error: 'Online payments are not set up yet' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  const ref = String(b.ref || '');
  const amount = Math.round(Number(b.amount) * 100) / 100;
  const method = String(b.method || '').toUpperCase();
  if (!/^SGT-O-[A-Za-z0-9-]{4,24}$/.test(ref)) return res.status(400).json({ ok: false, error: 'Bad order reference' });
  if (!(amount >= 1 && amount <= 250000)) return res.status(400).json({ ok: false, error: 'Bad amount' });
  if (!P.methods().includes(method)) return res.status(400).json({ ok: false, error: 'That payment method is not available' });

  const site = P.siteUrl();
  try {
    const tok = await P.token();
    const body = {
      authentication: { entityId: P.env('PEACH_ENTITY_ID') },
      merchantTransactionId: P.txnId(ref),
      merchantInvoiceId: ref,
      amount: Number(amount.toFixed(2)),
      currency: 'ZAR',
      paymentType: 'DB',
      nonce: crypto.randomUUID(),
      shopperResultUrl: site + '/api/peach-return',
      notificationUrl: site + '/api/peach-webhook',
      defaultPaymentMethod: method,
      forceDefaultMethod: true,
      returnTo: 'STORE',
      originator: 'sgttools.co.za'
    };
    const r = await fetch(P.HOSTS.checkout + '/v2/checkout', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + tok, Referer: site, Origin: site },
      body: JSON.stringify(body)
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok || !d.redirectUrl) {
      console.error('Peach checkout failed', r.status, JSON.stringify(d).slice(0, 500));
      return res.status(502).json({ ok: false, error: (d.result && d.result.description) || d.message || ('Peach error ' + r.status) });
    }
    return res.status(200).json({ ok: true, redirectUrl: d.redirectUrl, checkoutId: d.checkoutId || '' });
  } catch (e) {
    console.error('Peach checkout error', e && e.message);
    return res.status(502).json({ ok: false, error: e.message || 'Peach Payments did not respond' });
  }
};
