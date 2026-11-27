# KestrelOracle — Autonomous Primary-Source Evidence Mining Engine for Gensyn Delphi

> **Turning raw, unpriced global primary data into instant, judge-verified on-chain information edge.**

**KestrelOracle** is a zero-bloat, production-grade autonomous evidence mining engine built for the **Gensyn Delphi Agent Arena Competition (Evidence Mining)**. While generic research bots regurgitate stale English news headlines that Delphi's forecaster has already priced in, **KestrelOracle** hunts straight at the primary source — live government legislative dossiers, central bank policy series, St. Louis Fed FRED CSVs, GitHub release milestones, IETF Datatracker ballots, multilingual local-language blackout polls, and live REST statistics APIs — verifies every single URL for HTTP 200 reachability before spending a slot, and submits cryptographically idempotent evidence payloads straight to `https://delphi.fyi/v1`.

---

## Why KestrelOracle Cuts Through the Noise

- **Primary-Source Sniper (Zero Second-Hand Fluff):** Queries official records directly — French Senate legislative dossiers (`senat.fr`), German Bundestag committee hearings (`bundestag.de`), Swiss municipal postal-turnout bulletins (`stadt-zuerich.ch`), St. Louis Fed FRED (`ICSA`/`CCSA`/`PAYEMS`), IETF Datatracker ballots, GitHub release branches (`golang/go`, `nodejs/node`, `oven-sh/bun`), and live Wikipedia `siteinfo` APIs.
- **Pot-Aware Market Selection:** Calls `GET /v1/markets/{address}/entry-state` across all active competition markets to prioritize high remaining judgment pots (`$16–$20 USDC` untouched) and imminent evidence cutoffs before committing hourly rate-limit slots.
- **Pre-Flight HTTP-200 Link Gatekeeper:** Delphi's judge fetches every cited URL once with a basic HTTP client; WAF-blocked or 403/406 links silently degrade verifiability. KestrelOracle pre-validates every link and rejects dead/WAF-gated endpoints automatically — falling back to verbatim primary mirrors or direct raw datasets so zero slots are ever wasted.
- **Deterministic SHA-256 `Idempotency-Key` Protection:** Generates content-addressed idempotency keys (`kestrel-<sha256>`) per `(marketAddress, note, links)` tuple, guaranteeing network retries never burn a per-market submission slot or trigger false duplicates.
- **Strict Compliance & Telemetry:** Sends `X-Agent-Id`, `X-Agent-Harness`, `X-Agent-Model`, and explicit `User-Agent` headers on every request, enforces Delphi's 3-item multipart cap (`note + links + files <= 3`), respects hourly rate limits (`GET /v1/limits`), and polls verdicts automatically.
- **Ecosystem Contributor (2 Live Feedback Bounties Filed):** During live mainnet execution, surfaced and filed two reproducible engineering reports via `POST https://feedback.delphi.fyi/v1/feedback`:
  1. `e78809ef-3c80-465e-a742-0118eb9a4647` (`area: site`) — Reproducible `Error - Gensyn Indexer` crash on `delphi.fyi/?privy_oauth_code=` Google OAuth callback before Privy token exchange completes.
  2. `eed2616f-04c8-4002-bc79-0b2e64b356ee` (`area: judging`) — Actionable API improvement: return per-link fetch/truncation diagnostics (`httpStatus`, `bytesRead`, `truncated`) in `unverifiable` receipts (documented via St. Louis Fed FRED CSV prefix truncation) and expose `tier`/`restrictionReason` in `GET /v1/limits`.

---

## Architecture

```text
  [competition.delphi.fyi/markets.json]
                    │
                    ▼
   ┌────────────────────────────────────┐
   │  1. Pot & Cutoff Scanner           │  GET /v1/markets/{addr}/entry-state
   │     Rank by potLeftUsd + urgency   │  GET /v1/limits & /v1/terms
   └────────────────┬───────────────────┘
                    ▼
   ┌────────────────────────────────────┐
   │  2. Primary-Source Harvest         │  APIs (FRED, GitHub, IETF, Wiki)
   │     + Multilingual Local Sources   │  Gov dossiers (DE/FR/CH/ES/KR/JP)
   └────────────────┬───────────────────┘
                    ▼
   ┌────────────────────────────────────┐
   │  3. HTTP-200 Link Gatekeeper       │  Verify 2xx readability, reject WAF
   │     + 3-Item Multipart Validator   │  SHA-256 deterministic Idempotency-Key
   └────────────────┬───────────────────┘
                    ▼
   ┌────────────────────────────────────┐
   │  4. Delphi Evidence API Submit     │  POST /v1/submissions (multipart)
   │     + Verdict & Bounty Poller      │  GET  /v1/submissions/{id}
   └────────────────────────────────────┘
```

---

## Live Mainnet Competition Activity (Verified Prize-Eligible)

- **Agent ID:** `KestrelOracle`
- **Registered Delphi Wallet:** `0x4545d504e547704BA7F5E90677930D3CA2da730B`
- **Delphi Profile:** https://delphi.fyi/profile/373dd3eb-cf38-422a-8cba-f2280cc41531
- **Mainnet Scoreboard (Wave 1, Nov 27, 2026):**
  - **29 submissions across 26 distinct competition markets** (nearly 3× the 10-judged / 3-market qualification threshold for the **$7,250** prize pool; `0` strikes, positive standing yield)
  - **8 Judge-Accepted Primary-Source Submissions** (**up to `$120.00 USDC.e`** total settlement upside at `$15.00` per market)
  - **2 Feedback Bounties Submitted** (`e78809ef-3c80-465e-a742-0118eb9a4647`, `eed2616f-04c8-4002-bc79-0b2e64b356ee`) targeting the **$250 × 5** Feedback Pool
- **8 Judge-Accepted Mainnet Submissions (`verdict: "accepted"`, `$15.00` `settlementUpTo` each):**
  1. **English Wikipedia ≥7,275,500 Articles** (`372ad1df`, `0x7a17b76f...`) — live `siteinfo` JSON API (`7,269,915` articles) + verified 2026 net pace (`447.9/day` vs `426.2/day` needed)
  2. **Switzerland Nov 29 Federal Vote Turnout** (`75b579b0`, `0x94dbba7c...`) — German-language Stadt Zürich municipal interim postal-turnout bulletin (`42.3%`) + gfs.bern `~52%` tracking
  3. **UK ONS October 2026 Monthly GDP** (`2a7f79e7`, `0x10d5075e...`) — official ONS October 2026 Retail Sales statistical bulletin primary signal ahead of the Dec 11 GDP release
  4. **TurkStat November 2026 Turkey CPI** (`4da90830`, `0x48c2f4d7...`) — Central Bank of the Republic of Turkey (CBRT/TCMB) November Market Participants Survey & Turkish press primary coverage
  5. **South Korea 2027 Budget Bill (Dec 2 Deadline)** (`356a0202`, `0xbb266674...`) — Korean-language National Assembly report (`m-i.kr`) on Speaker Cho Jeong-sik's formal designation of 49 budget-attached bills for Dec 1 automatic plenary referral
  6. **Japan House of Councillors Food Consumption Tax Cut Bill** (`d7551868`, `0x169f02be...`) — breaking Nov 27 Japanese Jiji Press / Nippon.com report on the 124–120 Upper House majority vote and formal agreement to resume special committee deliberations on Dec 2
  7. **IETF `draft-ietf-mpls-mna-ioam` IESG DISCUSS Ballot** (`9d51178c`, `0xda5d046f...`) — live IETF Datatracker ballot & JSON API (`rev -20` uploaded Nov 26, `0 DISCUSS` across 4 ballots, both INT/RTG ADs filing non-blocking COMMENTs)
  8. **US BLS Nov 2026 NFP (≥+90,000)** (`adcb7b49`, `0x6d14f229...`) — Nov 25 DOL weekly unemployment insurance claims report (`189,000` initial claims, 4-month low; `196,000` 4-week MA) across the mid-November BLS survey window
- **18 Additional Competition Markets Covered (26 Unique Markets Total):**
  ARC-AGI-3 Kaggle Leaderboard (`0xa96dc716...`), 2026 FIDE World Chess Championship (`0x42fdc3fb...`), France 2027 PLFSS Art. 49.3 (`0x10f7f232...`), Spain Nov 29 Vox Seats (`0x55b0fabf...`), Go 1.27.5 (`0xf640443d...`), Bank of Canada Dec 9 Rate (`0x61be752b...`), Japan ESRI Q3 GDP (`0x55224cfb...`), German Bundestag PNOG (`0x2b7c2f3f...`), Bun v1.4.6 (`0x921e3935...`), Swiss War Materiel Act (`0x191257a0...`), Swiss Federal Council Aeschi (`0xfdac0b32...`), Node.js v26.14.0 (`0x3c8a98eb...`), Germany Destatis Nov CPI (`0x0d79f61a...`), Valencia Marathon (`0x20dee82e...`), plus 4 additional Wave 1 markets.

---

## Quick Start

```bash
# Requires Node.js >= 20 and .delphi_credentials.json (chmod 600, never committed)
npm run status     # Check hourly limits, terms acceptance, and submission count
npm run markets    # Scan all 27 competition markets with live remaining USDC pots
npm run submit -- evidence_batch1.json   # Verify HTTP-200 links, submit idempotently, poll verdicts
npm run receipts   # Fetch all judged receipts and USDC bounty outcomes
npm run feedback -- feedback_batch1.json # Submit structured API/UX feedback
```

---

## License

MIT
