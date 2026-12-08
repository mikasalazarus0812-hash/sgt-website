// Shared helpers for the SGT Peach Payments server functions (Vercel).
// All secrets come from Vercel environment variables. Nothing secret is ever sent to the browser.
const crypto = require('crypto');

const env = (k, d = '') => (process.env[k] || d).trim();
const LIVE = env('PEACH_MODE', 'test').toLowerCase() === 'live';

const HOSTS = {
  auth: env('PEACH_AUTH_HOST', LIVE ? 'https://dashboard.peachpayments.com' : 'https://sandbox-dashboard.peachpayments.com'),
  checkout: env('PEACH_CHECKOUT_HOST', LIVE ? 'https://secure.peachpayments.com' : 'https://testsecure.peachpayments.com')
};

const ALL_METHODS = ['CARD', 'PAYBYBANK', 'CAPITECPAY', 'PAYSHAP', 'MASTERPASS', 'APPLE PAY', 'GOOGLEPAY', 'SAMSUNGPAY',
  'PAYJUSTNOW', 'PAYFLEX', 'HAPPYPAY', 'FLOAT', 'MOBICRED', 'RCS'];

function siteUrl() { return env('SITE_URL', 'https://sgttools.co.za').replace(/\/+$/, ''); }

function configured() {
  return !!(env('PEACH_CLIENT_ID') && env('PEACH_CLIENT_SECRET') && env('PEACH_MERCHANT_ID') && env('PEACH_ENTITY_ID'));
}

// Methods switched on for SGT in the Peach Dashboard, e.g. "CARD,PAYBYBANK,CAPITECPAY,PAYFLEX"
function methods() {
  const list = env('PEACH_METHODS', 'CARD').split(',').map(m => m.trim().toUpperCase()).filter(Boolean);
  return list.filter(m => ALL_METHODS.includes(m));
}

let cached = { token: '', until: 0 };
async function token() {
  if (cached.token && Date.now() < cached.until) return cached.token;
  const r = await fetch(HOSTS.auth + '/api/oauth/token', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ clientId: env('PEACH_CLIENT_ID'), clientSecret: env('PEACH_CLIENT_SECRET'), merchantId: env('PEACH_MERCHANT_ID') })
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error('Peach sign-in failed (' + r.status + ')');
  cached = { token: d.access_token, until: Date.now() + Math.max(60, (parseInt(d.expires_in, 10) || 600) - 60) * 1000 };
  return cached.token;
}

// Peach allows 8-16 characters for merchantTransactionId: SGT-O-261208-AB12 -> SGTO261208AB12
function txnId(ref) { return String(ref).replace(/[^A-Za-z0-9]/g, '').slice(-16); }

// Peach result codes -> success / pending / failed
function outcome(code) {
  code = String(code || '');
  if (/^(000\.000\.|000\.100\.1|000\.[36])/.test(code)) return 'success';
  if (/^(000\.200|800\.400\.5|100\.400\.500)/.test(code) || !code) return 'pending';
  return 'failed';
}

function readRaw(req) {
  return new Promise((resolve, reject) => {
    let b = ''; req.setEncoding('utf8');
    req.on('data', c => { b += c; if (b.length > 1e6) reject(new Error('too large')); });
    req.on('end', () => resolve(b)); req.on('error', reject);
  });
}

function parseBody(raw, type) {
  if (/json/.test(type || '')) { try { return JSON.parse(raw); } catch (e) { return {}; } }
  const o = {}; new URLSearchParams(raw).forEach((v, k) => { o[k] = v; }); return o;
}

function pick(o, a, b) { return o[a] != null ? o[a] : (o[b] != null ? o[b] : (o.result && o.result[a.split('.')[1]])); }

// Optional: check Peach's webhook signature (switch on "webhook signing" in the Dashboard and set PEACH_WEBHOOK_SECRET)
function signatureOk(req, raw) {
  const secret = env('PEACH_WEBHOOK_SECRET');
  if (!secret) return true;
  const sig = req.headers['x-webhook-signature'], ts = req.headers['x-webhook-timestamp'], id = req.headers['x-webhook-id'];
  if (!sig || !ts || !id) return false;
  const url = env('PEACH_WEBHOOK_URL', siteUrl() + '/api/peach-webhook');
  const want = crypto.createHmac('sha256', secret).update(ts + '.' + id + '.' + url + '.' + raw).digest('hex');
  const a = Buffer.from(want), b = Buffer.from(String(sig));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

module.exports = { env, LIVE, HOSTS, ALL_METHODS, siteUrl, configured, methods, token, txnId, outcome, readRaw, parseBody, pick, signatureOk };
