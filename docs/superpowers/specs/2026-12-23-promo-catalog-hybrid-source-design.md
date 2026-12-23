# Hybrid Source Approach for Promo Catalog

**Status:** Approved in conversation (23 Dec 2026)
**Base repo:** `D:\Coding\Python\merchant-promo-scraper`

## Intent

Consolidate the five overlapping promo projects into one pipeline with tiered evidence:
official retailer channels verify campaign existence/period, aggregators keep supplying SKU-level
text prices, and poster OCR is only a later fallback when text is missing. No price is ever
overwritten by an official feed or OCR without explicit human review.

## Constraints

- Keep existing conservative matching rules and all 219 baseline tests green.
- Official adapters only use public endpoints that answer 200 without login; stop on 401/403/429.
- `verification_status` semantics for price references stay untouched (`aggregator_only` etc.).
- CSV snapshot/history formats stay backward compatible; new columns are additive.

## Approaches considered

1. **Hybrid tiers (chosen)** - official campaign verification + aggregator text prices + selective OCR.
2. Official-first - too fragile per merchant; app prices still not public.
3. Aggregator + OCR only - fastest but caps accuracy at aggregator level.

## Increment 1 scope (this plan)

Official Alfagift RSS adapter as the first official feed; annotate matching Alfamart offers when
period overlaps and title tokens agree; persist provenance columns in snapshot and Excel output.
No price changes, no OCR yet.
