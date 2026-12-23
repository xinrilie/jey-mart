# Selective OCR Review Queue Implementation Plan

**Goal:** Queue poster URLs only for review candidates lacking product text and provide a separate worker that can run locally or in Google Colab without changing prices.

**Scope delivered:**
- [x] Pure queue builder in `src/promo_ocr_queue.py` (review rows missing product text + successful articles with zero extracted textual rows).
- [x] Poster filtering (http/https only, reject SVG/ICO and logo/icon/avatar tokens), per-article dedupe, and 5-poster cap.
- [x] Collector integration: writes `runtime/promo_ocr_queue.csv` and reports counts in run log; never downloads images or runs OCR.
- [x] Worker `src/promo_ocr_worker.py`: downloads public images, stops on 401/403/429, pluggable engines (`tesseract` or local CPU `rapidocr`), writes `runtime/promo_ocr_results.csv` as review evidence only.
- [x] Colab notebook `docs/colab/Promo_OCR_Queue_Colab.ipynb`.
- [x] `verify_outputs.py`, docs, and offline tests updated.

**Out of scope:** OCR results are not automatically applied to catalog rows; an explicit review/import step can be designed next.
