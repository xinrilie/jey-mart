"""Tests for conservative OCR review extraction and validation."""
from __future__ import annotations

import csv
import json
from pathlib import Path

import promo_ocr_review as review


QUEUE_ROW = {
    "queue_id": "abc123",
    "source_name": "Katalogpromosi.com",
    "source_url": "https://katalogpromosi.com/promo-indogrosir/",
    "image_url": "https://cdn.example.test/poster.jpg",
    "image_alt": "Poster promo",
    "campaign_title": "Promo Indogrosir 16-31 Desember 2026",
    "merchant_name": "Indogrosir",
    "candidate_kind": "article_without_textual_rows",
    "candidate_row_count": "0",
    "product_text": "",
    "offer_text": "",
    "promo_price": "",
    "normal_price": "",
    "review_reason": "article_without_textual_product_rows",
    "queue_reason": "article_without_textual_rows",
    "priority": "2",
    "status": "pending",
    "queued_at": "2026-12-23T10:00:00+07:00",
}


def _result(**overrides):
    row = {
        "queue_id": "abc123",
        "source_name": "Katalogpromosi.com",
        "source_url": "https://katalogpromosi.com/promo-indogrosir/",
        "image_url": "https://cdn.example.test/poster.jpg",
        "ocr_status": "ok",
        "ocr_text": "Promo Susu\nRp10.000\nHarga Normal Rp 15.000",
        "ocr_engine": "rapidocr",
        "ocr_confidence": "0.93",
        "error": "",
        "processed_at": "2026-12-23T11:00:00+07:00",
    }
    row.update(overrides)
    return row


def test_extract_price_mentions_normalizes_explicit_rp_amounts():
    text = "Promo Susu\nRp10.000 normal Rp 15.000\nHarga Rp. 9.500,-"
    mentions = review.extract_price_mentions(text)

    assert [m["amount"] for m in mentions] == [10000, 15000, 9500]
    assert mentions[0]["raw"] == "Rp10.000"
    assert "Promo Susu" in mentions[0]["context"]
    assert "Harga Rp. 9.500" in mentions[2]["context"]


def test_extract_price_mentions_ignores_unlabeled_and_out_of_range_amounts():
    text = "Berat 10.000 gram, diskon 50%, Rp 50, Rp 999999999\nHarga Rp 12.500"
    mentions = review.extract_price_mentions(text)

    assert [m["amount"] for m in mentions] == [12500]


def test_build_review_candidates_links_queue_and_handles_only_ok_results():
    queue = [QUEUE_ROW]
    results = [
        _result(),
        _result(queue_id="missing-text", ocr_status="empty_text", ocr_text=""),
        _result(queue_id="blocked", ocr_status="blocked_or_limited", ocr_text="ignored", error="HTTP 429"),
    ]
    candidates = review.build_review_candidates(queue, results)

    assert len(candidates) == 2
    first = candidates[0]
    assert first["queue_id"] == "abc123"
    assert first["source_name"] == "Katalogpromosi.com"
    assert first["merchant_name"] == "Indogrosir"
    assert first["campaign_title"] == "Promo Indogrosir 16-31 Desember 2026"
    assert first["candidate_price_text"] == "Rp10.000"
    assert first["candidate_price_amount"] == "10000"
    assert first["review_status"] == "needs_human_review"
    assert first["ocr_engine"] == "rapidocr"
    assert first["ocr_confidence"] == "0.93"
    assert first["reviewer_product_name"] == ""
    assert first["reviewer_decision"] == ""
    assert first["reviewer_notes"] == ""
    assert set(first) == set(review.OCR_REVIEW_FIELDS)
    assert first["review_id"] != candidates[1]["review_id"]


def test_build_review_candidates_keeps_repeated_price_mentions_separate():
    queue = [QUEUE_ROW]
    results = [_result(ocr_text="Rp 10.000 Rp 10.000\nPromo lain Rp 12.000")]
    candidates = review.build_review_candidates(queue, results)

    assert [c["candidate_price_amount"] for c in candidates] == ["10000", "10000", "12000"]
    assert len({c["review_id"] for c in candidates}) == 3


def test_validate_ocr_results_accepts_complete_results():
    result = review.validate_ocr_results(
        [QUEUE_ROW], [_result()], fieldnames=review.OCR_RESULT_FIELDS
    )
    assert result["errors"] == []
    assert result["missing_queue_ids"] == []


def test_validate_ocr_results_reports_schema_queue_and_status_errors():
    from promo_ocr_worker import OCR_RESULT_FIELDS

    queue = [QUEUE_ROW]
    results = [
        _result(queue_id="unknown-id"),
        _result(queue_id="abc123"),
        _result(queue_id="abc123"),
        _result(queue_id="abc123", ocr_status="weird_status"),
        _result(queue_id="abc123", ocr_status="ok", ocr_text="   "),
    ]
    validation = review.validate_ocr_results(
        queue, results, fieldnames=[f for f in OCR_RESULT_FIELDS if f != "ocr_confidence"]
    )
    joined = " | ".join(validation["errors"])

    assert "ocr_confidence" in joined
    assert "unknown-id" in joined
    assert "duplikat" in joined.casefold()
    assert "weird_status" in joined
    assert "teks ocr kosong" in joined.casefold()


def test_summarize_ocr_results_counts_status_and_missing():
    queue = [QUEUE_ROW, {**QUEUE_ROW, "queue_id": "second"}]
    results = [_result(), _result(queue_id="third", ocr_status="empty_text", ocr_text="")]
    summary = review.summarize_ocr_results(queue, results)

    assert summary["queue_rows"] == 2
    assert summary["results_processed"] == 2
    assert summary["by_status"] == {"ok": 1, "empty_text": 1}
    assert summary["missing_queue_ids"] == ["second"]


def test_import_ocr_results_cli_writes_candidates_and_does_not_touch_catalog(tmp_path):
    queue_path = tmp_path / "promo_ocr_queue.csv"
    results_path = tmp_path / "promo_ocr_results.csv"
    output_path = tmp_path / "promo_ocr_review_candidates.csv"
    catalog_path = tmp_path / "Katalog_Promo_Final.csv"
    catalog_path.write_text("sentinel-catalog", encoding="utf-8")

    with queue_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(QUEUE_ROW.keys()))
        writer.writeheader()
        writer.writerow(QUEUE_ROW)
    with results_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(_result().keys()))
        writer.writeheader()
        writer.writerow(_result())

    exit_code = review.main([
        "--queue", str(queue_path),
        "--results", str(results_path),
        "--output", str(output_path),
    ])

    assert exit_code == 0
    assert catalog_path.read_text(encoding="utf-8") == "sentinel-catalog"
    with output_path.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 2
    assert rows[0]["candidate_price_amount"] == "10000"
    with output_path.open("r", encoding="utf-8-sig", newline="") as handle:
        assert next(csv.reader(handle)) == list(review.OCR_REVIEW_FIELDS)


def test_import_ocr_results_cli_rejects_invalid_results_without_writing(tmp_path):
    queue_path = tmp_path / "promo_ocr_queue.csv"
    results_path = tmp_path / "promo_ocr_results.csv"
    output_path = tmp_path / "promo_ocr_review_candidates.csv"
    with queue_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(QUEUE_ROW.keys()))
        writer.writeheader()
        writer.writerow(QUEUE_ROW)
    with results_path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(_result().keys()))
        writer.writeheader()
        writer.writerow(_result(queue_id="unknown-id"))

    exit_code = review.main([
        "--queue", str(queue_path),
        "--results", str(results_path),
        "--output", str(output_path),
    ])

    assert exit_code == 2
    assert not output_path.exists()


def test_colab_notebook_is_valid_and_wires_full_rapidocr_flow():
    notebook_path = (
        Path(__file__).resolve().parent.parent / "docs" / "colab" / "Promo_OCR_Queue_Colab.ipynb"
    )
    notebook = json.loads(notebook_path.read_text(encoding="utf-8"))
    code = "\n".join(
        "".join(cell["source"]) for cell in notebook["cells"] if cell["cell_type"] == "code"
    )

    assert notebook["nbformat"] == 4
    assert "git clone" in code and "xinrilie/merchant-promo-scraper" in code
    assert "--engine rapidocr" in code
    assert "import_ocr_results.py" in code
    assert "files.download" in code
    assert "promo_ocr_outputs.zip" in code
