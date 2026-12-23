# Selective OCR Review Queue Implementation Plan

**Goal:** Queue poster URLs only for review candidates lacking product text and provide a separate worker that can run locally or in Google Colab without changing prices.

**Scope delivered:**
- [x] Pure queue builder in `src/promo_ocr_queue.py` (review rows missing product text + successful articles with zero extracted textual rows).
- [x] Poster filtering (http/https only, reject SVG/ICO and logo/icon/avatar tokens), per-article dedupe, and 5-poster cap.
- [x] Collector integration: writes `runtime/promo_ocr_queue.csv` and reports counts in run log; never downloads images or runs OCR.
- [x] Worker `src/promo_ocr_worker.py`: downloads public images, stops on 401/403/429, pluggable engines (`tesseract` or local CPU `rapidocr`), writes `runtime/promo_ocr_results.csv` as review evidence only.
- [x] Colab notebook `docs/colab/Promo_OCR_Queue_Colab.ipynb`.
- [x] `verify_outputs.py`, docs, and offline tests updated.
- [x] Full-run Colab notebook uses RapidOCR, clones the public repo, runs the whole queue, then validates and downloads results + review candidates.
- [x] `src/promo_ocr_review.py` + `src/import_ocr_results.py`: validate OCR results against the queue and extract only explicit `Rp` price mentions with context into `runtime/promo_ocr_review_candidates.csv` (`needs_human_review`, reviewer columns blank).

**Out of scope:** OCR results and extracted candidates are never automatically applied to catalog rows; prices remain unchanged until a human review step explicitly approves them.
