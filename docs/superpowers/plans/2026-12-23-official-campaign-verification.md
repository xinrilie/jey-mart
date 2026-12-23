# Official Campaign Verification (Alfagift) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Add an official Alfagift RSS campaign feed that verifies campaign title/period on matching Alfamart offers without touching prices.

**Architecture:** New `src/promo_official_sources.py` parses and fetches official feeds and conservatively matches them to collector rows. The collector treats official feeds as article-producing sources (no products), annotates snapshot rows after history carry-forward, and writes a dedicated `runtime/promo_official_campaigns.csv`. Enrichment passes the new fields to audit/Excel.

**Tech Stack:** Python 3.12, requests, BeautifulSoup (existing), xml.etree.ElementTree, pytest.

**Spec:** `docs/superpowers/specs/2026-12-23-promo-catalog-hybrid-source-design.md`

## Global Constraints

- Existing 219 tests must stay green.
- No new dependencies.
- Never let official feed overwrite `promo_price`, `normal_price`, or `verification_status`.
- Stop fetching official feed on 401/403/429; do not bypass.
- New snapshot columns are additive.

## Review Focus

- Official title differs slightly from aggregator title; matching must refuse weak overlap.
- Campaign feed blocked/offline; run must still succeed using aggregator data and report official source warning.
- Carry-forward rows recomputed each run; stale official match must be cleared on re-annotation.
- Tests monkeypatch `SOURCE_SEEDS`; official fetch must not run in those tests.
- Merged duplicate rows must not lose a verified official match.

---

### Task 1: Official Alfagift feed module

**Files:**
- Create: `src/promo_official_sources.py`
- Test: `tests/test_official_sources.py`

**Interfaces:**
- Produces: `OFFICIAL_SOURCE_CONFIG: dict[str, dict]`
- Produces: `OFFICIAL_CAMPAIGN_FIELDS: tuple[str, ...]`
- Produces: `parse_official_feed(xml_text: str, source_name: str) -> list[dict]`
- Produces: `fetch_official_campaigns(session, source_name: str) -> tuple[list[dict], dict]`
- Produces: `annotate_products_with_official_campaigns(products: list[dict], campaigns: list[dict]) -> dict`

- [x] Write failing tests for parser (promo retained, editorial price article skipped, off-host link rejected, period parsed) and blocked fetch.
- [x] Implement parser/fetch with the same status vocabulary as `fetch_page` (`ok`, `blocked_or_limited`, `server_error`, `request_error`, `redirected_offsite`, `invalid_feed`).
- [x] Run new tests, then full suite.

### Task 2: Collector integration

**Files:**
- Modify: `src/promo_multisource_collector.py`
- Modify: `tests/test_official_sources.py`

- [x] Add `Alfagift (resmi)` to `SOURCE_SEEDS` and `OFFICIAL_CAMPAIGN_FIELDS` to `PRODUCT_FIELDS`.
- [x] In `run_source`, branch official source names to `fetch_official_campaigns` and return campaign rows as articles with zero products.
- [x] After products are built in `main()`, annotate with official campaigns, write `runtime/promo_official_campaigns.csv`, include counts in run log, add `official_campaign_sources` summary.
- [x] `build_source_health_report` marks official source as `official_campaign_reference` and reports `official_campaigns_found`.
- [x] Tests: annotated row gets columns and unchanged prices; same period unrelated title stays unverified; ambiguous duplicate stays unverified; main integration writes official CSV and runlog; source health role.

### Task 3: Enrichment and output visibility

**Files:**
- Modify: `src/enrich_existing_promo_catalog_multisource.py`
- Modify: `src/source_health_check.py`
- Modify: `src/verify_outputs.py`
- Test: `tests/test_official_sources.py` (plus existing tests updated only where required fixtures add official CSV)

- [x] Add new fields to `FIELDS`, `load_source`, merges; add clean column `Verifikasi Kampanye Resmi`.
- [x] Display notes say campaign/period matched official feed while price remains aggregator text.
- [x] Pass `official_campaign_sources` through health summary without changing overall status for old logs.
- [x] Require `runtime/promo_official_campaigns.csv` in `verify_outputs` and update fixture.

### Task 4: Docs and final verification

- [x] Update `README.md` and `CHANGELOG.md`.
- [x] Run full suite and `verify_outputs` fixture tests; run parser against the saved real feed sample from `promo-monitor` offline.
- [x] Commit with a concise message.
