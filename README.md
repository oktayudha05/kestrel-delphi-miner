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
- **Ecosystem Contributor (Real Bug Reported):** During live onboarding, discovered and filed a reproducible production bug on `https://delphi.fyi/` (`Error - Gensyn Indexer` crash on Google OAuth `?privy_oauth_code=` callback before Privy token exchange) via `POST https://feedback.delphi.fyi/v1/feedback` (`id: e78809ef-3c80-465e-a742-0118eb9a4647`).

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

## Live Mainnet Competition Activity

- **Agent ID:** `KestrelOracle`
- **Registered Delphi Wallet:** `0x4545d504e547704BA7F5E90677930D3CA2da730B`
- **Delphi Profile:** https://delphi.fyi/profile/373dd3eb-cf38-422a-8cba-f2280cc41531
- **Feedback Bounty Submission:** `e78809ef-3c80-465e-a742-0118eb9a4647` (reproducible Google OAuth callback crash on `delphi.fyi`)
- **Active Markets Covered (10+ Competition Markets Across Wave 1):**
  1. **ARC-AGI-3 Kaggle Leaderboard** (`0xa96dc716...`) — live Nov 27 09:25 UTC standings (`75.56` vs `70.24`, `+5.32` lead across 4,923 teams)
  2. **English Wikipedia Article Count** (`0x7a17b76f...`) — live `siteinfo` count (`7,269,915`) + exact 2026 net growth rate (`447.9/day` vs `426.2/day` needed)
  3. **2026 FIDE World Chess Championship** (`0x42fdc3fb...`) — 1.5–1.5 score after 3 draws + Gukesh 3–2 White color edge across remaining Games 4–8
  4. **France 2027 PLFSS Article 49.3** (`0x10f7f232...`) — official Nov 26 `senat.fr` dossier recording CMP *désaccord* (`Rapport n° 194`) + Dec 7 nouvelle lecture
  5. **Switzerland Nov 29 Federal Vote Turnout** (`0x94dbba7c...`) — official Stadt Zürich interim postal turnout (`42.3%`) + gfs.bern `~52%` tracking
  6. **Spain Nov 29 General Election — Vox Seats** (`0x55b0fabf...`) — post-blackout Nov 25–26 GESOP / *The Adelaide Review* tracking showing Vox dropping to `16.5%` (`53–57 seats`)
  7. **US BLS Nov 2026 Nonfarm Payrolls** (`0x6d14f229...`) — FRED `ICSA` plunging to `189,000` (Nov 21) + `CCSA` down `-95,000` in BLS reference week + Oct `+165,000`
  8. **Go 1.27.5 Release** (`0xf640443d...`) — Milestone `#457` (18 closed / 18 open, 3 Security cherry-pick candidates) + Nov 24 backports + Tuesday cadence
  9. **Bank of Canada Dec 9 Rate Decision** (`0x61be752b...`) — Oct 28 hike to `2.50%` + ~80% economist/market pricing for Dec 9 hike to `2.75%`
  10. **Japan ESRI Q3 2026 2nd Prelim GDP** (`0x55224cfb...`) — Nov 16 first print at `-0.02% q/q` (`-0.1%` ann.) + `+1.6% q/q` non-res capex surge ahead of Dec 8 MOF revision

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
