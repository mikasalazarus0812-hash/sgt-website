// Peach Payments calls this when a payment changes. It is the trusted confirmation:
// the customer coming back to the site is not proof of payment, this is.
// Each payment result is passed to the SGT relay (Google Sheet / SGT Hub inbox) as a "Payment" entry.
const P = require('../lib/peach');

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(200).send('ok');
  let raw = '';
  try { raw = await P.readRaw(req); } catch (e) { return res.status(400).send('bad body'); }
  if (!P.signatureOk(req, raw)) return res.status(401).send('bad signature');

  const o = P.parseBody(raw, req.headers['content-type']);
  const code = P.pick(o, 'result.code', 'result_code');
  const state = P.outcome(code);
  const ref = String(o.merchantInvoiceId || o.merchantTransactionId || '');
  const amount = o.amount || '';
  const method = o.paymentBrand || o.paymentMethod || '';
  console.log('Peach webhook', ref, state, code, amount, method);

  const relay = P.env('RELAY_URL');
  if (relay && ref && state !== 'pending') {
    const now = new Date().toISOString();
    const subject = (state === 'success' ? 'Payment received: ' : 'Payment failed: ') + ref;
    const message = [
      subject,
      'Amount: R ' + amount,
      'Method: ' + method,
      'Peach result: ' + code + ' ' + (P.pick(o, 'result.description', 'result_description') || ''),
      'Peach checkout ID: ' + (o.checkoutId || ''),
      'Mode: ' + (P.LIVE ? 'LIVE' : 'TEST (no real money)'),
      'Check the amount matches the order before releasing goods.'
    ].join('\n');
    const payRef = 'PAY-' + P.txnId(ref) + '-' + String(o.checkoutId || Date.now()).slice(-6);
    const sub = {
      ref: payRef, received: now, category: 'Payment',
      payload: {
        source: 'sgttools.co.za', version: 1, ref: payRef, type: 'payment', created_at: now,
        customer: { first_name: '', last_name: '', company: '', email: '', phone: '', address: '', account_number: '' },
        notes: message, items: [], totals: { subtotal: 0, vat: 0, total: Number(amount) || 0 },
        subject, message, order_ref: ref, payment_status: state === 'success' ? 'Paid' : 'Failed',
        payment_method: method, pay_ref: o.checkoutId || '', marketing_consent: false
      }
    };
    try {
      await fetch(relay, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(sub), redirect: 'follow' });
    } catch (e) { console.error('Relay forward failed', e && e.message); }
  }
  return res.status(200).send('ok');
};
