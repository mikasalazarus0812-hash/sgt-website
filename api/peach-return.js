// Peach sends the customer back here (a POST) after they pay or cancel.
// We send them on to the website's order page with the outcome.
const P = require('../lib/peach');

module.exports = async (req, res) => {
  let o = {};
  try {
    if (req.method === 'POST') o = P.parseBody(await P.readRaw(req), req.headers['content-type']);
    else o = req.query || {};
  } catch (e) { o = {}; }
  const code = P.pick(o, 'result.code', 'result_code');
  let state = P.outcome(code);
  if (/^100\.396\.101/.test(String(code || ''))) state = 'failed'; // cancelled by the customer
  res.statusCode = 303;
  res.setHeader('Location', P.siteUrl() + '/?peach=' + state + '#order-done');
  res.setHeader('Cache-Control', 'no-store');
  res.end();
};
