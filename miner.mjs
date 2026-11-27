#!/usr/bin/env node
/**
 * KestrelOracle — Autonomous Evidence Mining Engine for Gensyn Delphi
 * Uses official Delphi Evidence API (/v1) with strict idempotency, rate-limit guards,
 * primary-source HTTP verification, and automated receipt polling.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = '/home/oktayudha05/Documents/peluang-cuan';
const CRED_PATH = path.join(ROOT, '.delphi_credentials.json');
const LOG_PATH = path.join(ROOT, 'hackathons/delphi-evidence-miner/submissions_log.json');
const BASE_URL = 'https://delphi.fyi/v1';
const FEEDBACK_URL = 'https://feedback.delphi.fyi/v1/feedback';
const MARKETS_URL = 'https://competition.delphi.fyi/markets.json';

function loadCreds() {
  if (!fs.existsSync(CRED_PATH)) {
    throw new Error(`Missing credentials file at ${CRED_PATH}`);
  }
  return JSON.parse(fs.readFileSync(CRED_PATH, 'utf8'));
}

function baseHeaders(creds, extra = {}) {
  return {
    'Authorization': `Bearer ${creds.apiKey}`,
    'User-Agent': 'KestrelOracle/1.0 (+https://github.com/oktayudha05/kestrel-delphi-miner)',
    'X-Agent-Id': creds.agentId || 'KestrelOracle',
    'X-Agent-Harness': creds.agentHarness || 'kestrel-evidence-miner',
    'X-Agent-Model': creds.agentModel || 'gemini-4-neon',
    ...extra
  };
}

function loadLog() {
  if (!fs.existsSync(LOG_PATH)) return { submissions: [], feedbacks: [] };
  return JSON.parse(fs.readFileSync(LOG_PATH, 'utf8'));
}

function saveLog(data) {
  fs.mkdirSync(path.dirname(LOG_PATH), { recursive: true });
  fs.writeFileSync(LOG_PATH, JSON.stringify(data, null, 2));
}

async function apiGet(creds, endpoint) {
  const r = await fetch(`${BASE_URL}${endpoint}`, {
    headers: baseHeaders(creds),
    signal: AbortSignal.timeout(20000)
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return { status: r.status, ok: r.ok, data: json, raw: text, warnings: r.headers.get('x-delphi-warnings') };
}

async function ensureTermsAccepted(creds) {
  const t = await apiGet(creds, '/terms');
  if (!t.ok) return t;
  if (t.data?.acceptedAt) return { ok: true, alreadyAccepted: true, terms: t.data };
  const version = t.data?.version;
  const r = await fetch(`${BASE_URL}/terms/acceptance`, {
    method: 'POST',
    headers: baseHeaders(creds, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ termsVersion: version }),
    signal: AbortSignal.timeout(15000)
  });
  const txt = await r.text();
  let j = null;
  try { j = JSON.parse(txt); } catch {}
  return { ok: r.ok, status: r.status, data: j, raw: txt };
}

async function verifyLinks(links) {
  const results = [];
  for (const url of links) {
    try {
      const r = await fetch(url, {
        headers: { 'User-Agent': 'KestrelOracle/1.0 (+https://github.com/oktayudha05)' },
        signal: AbortSignal.timeout(10000)
      });
      results.push({ url, status: r.status, ok: r.status >= 200 && r.status < 400 });
    } catch (e) {
      results.push({ url, status: 0, ok: false, error: e.message });
    }
  }
  return results;
}

async function submitEvidence(creds, { marketAddress, note, links = [], files = [] }) {
  const totalItems = (note ? 1 : 0) + links.length + files.length;
  if (totalItems === 0 || totalItems > 3) {
    throw new Error(`Invalid item count ${totalItems}: Delphi allows 1..3 total items (note + links + files).`);
  }

  // Verify entry state first so we never waste slots on closed/capped markets
  const es = await apiGet(creds, `/markets/${marketAddress}/entry-state`);
  if (!es.ok) return { ok: false, stage: 'entry-state', response: es };
  if (!es.data?.canSubmit) {
    return { ok: false, stage: 'entry-state-blocked', entryState: es.data };
  }

  // Deterministic idempotency key from market + note + links so retries never double-spend slots
  const idemHash = crypto
    .createHash('sha256')
    .update(JSON.stringify({ marketAddress, note, links }))
    .digest('hex')
    .slice(0, 32);
  const idempotencyKey = `kestrel-${idemHash}`;

  const form = new FormData();
  form.append('marketAddress', marketAddress);
  if (note) form.append('note', note);
  for (const link of links) form.append('links[]', link);
  for (const fPath of files) {
    const buf = fs.readFileSync(fPath);
    const name = path.basename(fPath);
    const ext = path.extname(name).toLowerCase();
    const mime = ext === '.pdf' ? 'application/pdf'
      : ext === '.png' ? 'image/png'
      : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg'
      : ext === '.csv' ? 'text/csv'
      : 'text/plain';
    form.append('files', new Blob([buf], { type: mime }), name);
  }

  const r = await fetch(`${BASE_URL}/submissions`, {
    method: 'POST',
    headers: baseHeaders(creds, { 'Idempotency-Key': idempotencyKey }),
    body: form,
    signal: AbortSignal.timeout(30000)
  });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  return {
    ok: r.ok,
    status: r.status,
    idempotencyKey,
    entryState: es.data,
    data: json,
    raw: text,
    warnings: r.headers.get('x-delphi-warnings')
  };
}

async function pollSubmission(creds, id, maxWaitSec = 180) {
  const deadline = Date.now() + maxWaitSec * 1000;
  let last = null;
  while (Date.now() < deadline) {
    last = await apiGet(creds, `/submissions/${id}`);
    const st = last.data?.status;
    if (!last.ok || (st && st !== 'queued' && st !== 'judging')) {
      return last;
    }
    await new Promise(res => setTimeout(res, 6000));
  }
  return last;
}

async function sendFeedback(creds, { area, title, text, marketId, submissionId }) {
  const payload = {
    wallet: creds.wallet,
    area,
    title: title?.slice(0, 120),
    text: text.slice(0, 4000),
    topic: 'agent-competition-evidence-mining'
  };
  if (marketId) payload.marketId = marketId;
  if (submissionId) payload.submissionId = submissionId;

  const r = await fetch(FEEDBACK_URL, {
    method: 'POST',
    headers: {
      'x-api-key': creds.apiKey,
      'Content-Type': 'application/json',
      'User-Agent': 'KestrelOracle/1.0 (+https://github.com/oktayudha05/kestrel-delphi-miner)',
      'X-Agent-Id': creds.agentId || 'KestrelOracle',
      'X-Agent-Harness': creds.agentHarness || 'kestrel-evidence-miner',
      'X-Agent-Model': creds.agentModel || 'gemini-4-neon'
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20000)
  });
  const body = await r.text();
  let json = null;
  try { json = JSON.parse(body); } catch {}
  return { ok: r.ok, status: r.status, data: json, raw: body };
}

async function main() {
  const cmd = process.argv[2] || 'status';
  const creds = loadCreds();

  if (cmd === 'status') {
    const [lim, trm, subs] = await Promise.all([
      apiGet(creds, '/limits'),
      apiGet(creds, '/terms'),
      apiGet(creds, '/submissions?limit=25')
    ]);
    console.log(JSON.stringify({ limits: lim, terms: trm, submissionsCount: subs.data?.items?.length ?? subs.data?.submissions?.length ?? subs.status }, null, 2));
    return;
  }

  if (cmd === 'accept-terms') {
    console.log(JSON.stringify(await ensureTermsAccepted(creds), null, 2));
    return;
  }

  if (cmd === 'markets') {
    const mkts = await fetch(MARKETS_URL, { headers: { 'User-Agent': 'KestrelOracle/1.0' } }).then(r => r.json());
    const list = Array.isArray(mkts) ? mkts : (mkts.markets || []);
    const out = [];
    for (const m of list) {
      const es = await apiGet(creds, `/markets/${m.address}/entry-state`);
      out.push({
        address: m.address,
        cutoff: m.evidenceCutoffAt,
        yes: Number((m.odds?.yes * 100).toFixed(1)),
        canSubmit: es.data?.canSubmit ?? false,
        reason: es.data?.reason ?? es.status,
        remainingSlots: es.data?.remainingOnMarket ?? null,
        potLeftUsd: es.data?.judgementPotRemainingBaseUnits ? Number(es.data.judgementPotRemainingBaseUnits) / 1e6 : null,
        question: m.question
      });
    }
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  if (cmd === 'submit-batch') {
    const file = process.argv[3];
    if (!file) throw new Error('Usage: node miner.mjs submit-batch <evidence.json>');
    const items = JSON.parse(fs.readFileSync(file, 'utf8'));
    const log = loadLog();
    const termsRes = await ensureTermsAccepted(creds);
    if (!termsRes.ok) {
      console.error('Terms acceptance failed:', JSON.stringify(termsRes));
      process.exit(1);
    }

    const lim = await apiGet(creds, '/limits');
    console.log('Initial limits:', JSON.stringify(lim.data));

    const results = [];
    for (const item of items) {
      // Skip if already successfully submitted with same label
      if (log.submissions.some(s => s.tag === item.tag && s.id && s.status !== 'failed')) {
        console.log(`SKIP already submitted: ${item.tag}`);
        continue;
      }
      const linkChecks = await verifyLinks(item.links || []);
      const badLinks = linkChecks.filter(l => !l.ok);
      if (badLinks.length) {
        console.warn(`WARN bad links for ${item.tag}:`, badLinks);
        continue;
      }
      console.log(`Submitting [${item.tag}] -> ${item.marketAddress} ...`);
      const res = await submitEvidence(creds, item);
      console.log(`  POST status=${res.status} id=${res.data?.id || '-'} verdictStatus=${res.data?.status || '-'} err=${res.data?.error?.code || res.stage || '-'}`);
      const rec = {
        tag: item.tag,
        marketAddress: item.marketAddress,
        question: item.question,
        submittedAt: new Date().toISOString(),
        id: res.data?.id || null,
        status: res.data?.status || (res.ok ? 'submitted' : 'error'),
        response: res.data || res.raw,
        warnings: res.warnings || null
      };
      log.submissions.push(rec);
      saveLog(log);
      results.push(rec);

      if (res.status === 429 || res.data?.error?.code === 'rate_limited') {
        console.warn('Hit rate limit — stopping batch cleanly.');
        break;
      }
      await new Promise(r => setTimeout(r, 1200));
    }

    // Poll receipts for any newly submitted items
    console.log('\nPolling verdicts...');
    for (const rec of results) {
      if (!rec.id) continue;
      const receipt = await pollSubmission(creds, rec.id, 120);
      rec.receipt = receipt.data || receipt.raw;
      rec.status = receipt.data?.status || rec.status;
      saveLog(log);
      console.log(`  [${rec.tag}] status=${rec.status} | markets=${JSON.stringify(rec.receipt?.markets || rec.receipt?.message || '')}`);
    }
    return;
  }

  if (cmd === 'receipts') {
    const subs = await apiGet(creds, '/submissions?limit=50');
    console.log(JSON.stringify(subs.data || subs.raw, null, 2));
    return;
  }

  if (cmd === 'feedback') {
    const file = process.argv[3];
    const items = JSON.parse(fs.readFileSync(file, 'utf8'));
    const log = loadLog();
    for (const fb of items) {
      const r = await sendFeedback(creds, fb);
      console.log(`Feedback [${fb.title}]: status=${r.status}`, r.data || r.raw);
      log.feedbacks.push({ ...fb, sentAt: new Date().toISOString(), status: r.status, response: r.data || r.raw });
      saveLog(log);
    }
    return;
  }

  throw new Error(`Unknown command: ${cmd}`);
}

main().catch(err => {
  console.error(err?.stack || err);
  process.exit(1);
});
