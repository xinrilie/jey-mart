"""Tests for selective OCR review queue and Colab-ready worker."""
from __future__ import annotations

import csv
from pathlib import Path

import promo_ocr_queue as ocr_queue
import promo_ocr_worker as ocr_worker


ARTICLE_URL = "https://katalogpromosi.com/promo-alfamart-desember/"


def _review_row(**overrides):
    row = {
        "product_text": "",
        "original_product_text": "",
        "merchant_name": "Alfamart",
        "campaign_title": "Promo Alfamart 16-31 Oktober 2026",
        "valid_from": "2026-10-16",
        "valid_until": "2026-10-31",
        "period_precision": "range",
        "promo_status": "active",
        "source_name": "Katalogpromosi.com",
        "source_type": "aggregator",
        "verification_status": "aggregator_only",
        "source_url": ARTICLE_URL,
        "source_page_url": ARTICLE_URL,
        "offer_text": "Harga Promo Rp10.000",
        "promo_price": 10000,
        "normal_price": 15000,
        "product_validation_status": "review",
        "product_review_reason": "Nama produk tidak teridentifikasi setelah pembersihan teks",
        "review_reason": "product_identity:Nama produk tidak teridentifikasi setelah pembersihan teks",
        "scraped_at": "2026-10-20T09:00:00+07:00",
        "retained_from_previous_run": False,
    }
    row.update(overrides)
    return row


def _image(**overrides):
    row = {
        "source_name": "Katalogpromosi.com",
        "campaign_title": "Promo Alfamart 16-31 Oktober 2026",
        "article_url": ARTICLE_URL,
        "image_url": "https://cdn.example.test/poster-promo-alfamart.jpg",
        "image_alt": "Poster promo Alfamart",
        "period_status": "active",
        "scraped_at": "2026-10-20T09:00:00+07:00",
    }
    row.update(overrides)
    return row


def _article(**overrides):
    row = {
        "source_name": "Katalogpromosi.com",
        "title": "Promo Alfamart 16-31 Oktober 2026",
        "source_url": ARTICLE_URL,
        "merchant_name": "Alfamart",
        "product_rows_extracted": 0,
        "image_count": 1,
        "scrape_status": "ok",
    }
    row.update(overrides)
    return row


def test_build_ocr_queue_queues_only_missing_text_review_rows_for_matching_article():
    products = [
        _review_row(),
        _review_row(
            product_text="Susu UHT 1 L",
            product_validation_status="eligible",
            product_review_reason=None,
            review_reason=None,
        ),
        _review_row(
            product_text="Teh Botol",
            source_url="https://katalogpromosi.com/promo-lain/",
            source_page_url="https://katalogpromosi.com/promo-lain/",
        ),
    ]
    images = [
        _image(),
        _image(image_url="https://cdn.example.test/logo-situs.png", image_alt="Logo situs"),
        _image(
            article_url="https://katalogpromosi.com/promo-lain/",
            image_url="https://cdn.example.test/poster-lain.jpg",
        ),
    ]

    queue = ocr_queue.build_ocr_queue(
        products, [], images, queued_at="2026-12-23T10:00:00+07:00"
    )

    assert len(queue) == 1
    row = queue[0]
    assert row["candidate_kind"] == "missing_product_text_review_row"
    assert row["source_name"] == "Katalogpromosi.com"
    assert row["source_url"] == ARTICLE_URL
    assert row["image_url"] == "https://cdn.example.test/poster-promo-alfamart.jpg"
    assert row["campaign_title"] == "Promo Alfamart 16-31 Oktober 2026"
    assert row["merchant_name"] == "Alfamart"
    assert row["product_text"] == ""
    assert row["offer_text"] == "Harga Promo Rp10.000"
    assert row["promo_price"] == "10000"
    assert row["normal_price"] == "15000"
    assert "product_identity" in row["review_reason"]
    assert row["candidate_row_count"] == "1"
    assert row["priority"] == "1"
    assert row["status"] == "pending"
    assert row["queue_id"]
    assert row["queued_at"] == "2026-12-23T10:00:00+07:00"


def test_build_ocr_queue_queues_images_for_article_without_textual_rows():
    articles = [_article(source_name="Scanharga.com", product_rows_extracted=0)]
    images = [
        _image(
            source_name="Scanharga.com",
            image_url="https://img.example.test/poster.webp",
            image_alt="Poster promo",
        ),
        _image(
            source_name="Scanharga.com",
            image_url="https://img.example.test/poster.webp",
            image_alt="Poster duplikat",
        ),
        _image(
            source_name="Scanharga.com",
            image_url="https://img.example.test/icon-arrow.png",
            image_alt="icon",
        ),
        _image(
            source_name="Scanharga.com",
            image_url="https://img.example.test/vector.svg",
            image_alt="vector",
        ),
    ]

    queue = ocr_queue.build_ocr_queue(articles=articles, products=[], images=images)

    assert len(queue) == 1
    row = queue[0]
    assert row["candidate_kind"] == "article_without_textual_rows"
    assert row["source_name"] == "Scanharga.com"
    assert row["image_url"] == "https://img.example.test/poster.webp"
    assert row["merchant_name"] == "Alfamart"
    assert row["campaign_title"] == "Promo Alfamart 16-31 Oktober 2026"
    assert row["product_text"] == ""
    assert row["review_reason"] == "article_without_textual_product_rows"
    assert row["candidate_row_count"] == "0"
    assert row["priority"] == "2"
    assert row["status"] == "pending"


def test_build_ocr_queue_ignores_article_that_still_has_textual_rows():
    articles = [_article(product_rows_extracted=2)]
    queue = ocr_queue.build_ocr_queue([], articles=articles, images=[_image()])
    assert queue == []


def test_build_ocr_queue_caps_posters_per_article_and_summarizes():
    images = [
        _image(image_url=f"https://cdn.example.test/poster-{index}.jpg")
        for index in range(6)
    ]
    queue = ocr_queue.build_ocr_queue(
        [_review_row()], [], images, queued_at="2026-12-23T10:00:00+07:00", max_images_per_article=3
    )

    assert [row["image_url"] for row in queue] == [
        "https://cdn.example.test/poster-0.jpg",
        "https://cdn.example.test/poster-1.jpg",
        "https://cdn.example.test/poster-2.jpg",
    ]
    summary = ocr_queue.summarize_ocr_queue(queue)
    assert summary["queued_images"] == 3
    assert summary["pending"] == 3
    assert summary["by_candidate_kind"] == {"missing_product_text_review_row": 3}
    assert summary["by_source"] == {"Katalogpromosi.com": 3}


def test_write_ocr_queue_writes_header_even_when_empty(tmp_path):
    path = tmp_path / "promo_ocr_queue.csv"
    ocr_queue.write_ocr_queue(path, [])

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert rows == []
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        header = next(csv.reader(handle))
    assert header == list(ocr_queue.OCR_QUEUE_FIELDS)


def test_run_ocr_worker_records_text_without_mutating_queue_row():
    queue_row = ocr_queue.build_ocr_queue(
        [_review_row()], [], [_image()], queued_at="2026-12-23T10:00:00+07:00"
    )[0]
    original = dict(queue_row)
    calls = []

    def fake_fetch(url):
        calls.append(url)
        return {"status": "ok", "content": b"poster-bytes", "content_type": "image/jpeg"}

    results = ocr_worker.run_ocr_worker(
        [queue_row],
        fetch_image=fake_fetch,
        ocr_image=lambda content, content_type: ("Promo Susu Rp 10.000", 0.92),
        engine_name="tesseract",
        now_iso=lambda: "2026-12-23T11:00:00+07:00",
    )

    assert calls == [queue_row["image_url"]]
    assert queue_row == original
    assert len(results) == 1
    result = results[0]
    assert result["ocr_status"] == "ok"
    assert result["ocr_text"] == "Promo Susu Rp 10.000"
    assert result["ocr_engine"] == "tesseract"
    assert result["ocr_confidence"] == "0.92"
    assert result["queue_id"] == queue_row["queue_id"]
    assert result["processed_at"] == "2026-12-23T11:00:00+07:00"
    assert set(result) == set(ocr_worker.OCR_RESULT_FIELDS)


def test_run_ocr_worker_keeps_blocked_download_as_review_without_ocr_call():
    queue_row = ocr_queue.build_ocr_queue(
        [_review_row()], [], [_image()], queued_at="2026-12-23T10:00:00+07:00"
    )[0]
    ocr_called = []

    results = ocr_worker.run_ocr_worker(
        [queue_row],
        fetch_image=lambda url: {"status": "blocked_or_limited", "error": "HTTP 429"},
        ocr_image=lambda content, content_type: ocr_called.append(True) or ("should not run", 1.0),
        engine_name="tesseract",
    )

    assert results[0]["ocr_status"] == "blocked_or_limited"
    assert results[0]["ocr_text"] == ""
    assert "429" in results[0]["error"]
    assert ocr_called == []


def test_run_ocr_worker_reports_empty_text_and_ocr_error():
    queue_row = ocr_queue.build_ocr_queue(
        [_review_row()], [], [_image()], queued_at="2026-12-23T10:00:00+07:00"
    )[0]
    ok_fetch = lambda url: {"status": "ok", "content": b"img", "content_type": "image/jpeg"}

    empty = ocr_worker.run_ocr_worker(
        [queue_row], fetch_image=ok_fetch,
        ocr_image=lambda content, content_type: ("   ", 0.0), engine_name="tesseract",
    )
    assert empty[0]["ocr_status"] == "empty_text"

    def broken_ocr(content, content_type):
        raise RuntimeError("engine failure")

    failed = ocr_worker.run_ocr_worker(
        [queue_row], fetch_image=ok_fetch, ocr_image=broken_ocr, engine_name="tesseract",
    )
    assert failed[0]["ocr_status"] == "ocr_error"
    assert "engine failure" in failed[0]["error"]


class _Response:
    def __init__(self, status_code, content=b"", content_type="image/jpeg"):
        self.status_code = status_code
        self.content = content
        self.headers = {"Content-Type": content_type}


class _Session:
    def __init__(self, response):
        self.response = response
        self.calls = []

    def get(self, url, **kwargs):
        self.calls.append(url)
        return self.response


def test_fetch_image_stops_on_429_without_retry():
    session = _Session(_Response(429))
    result = ocr_worker.fetch_image("https://cdn.example.test/poster.jpg", session=session)

    assert result["status"] == "blocked_or_limited"
    assert session.calls == ["https://cdn.example.test/poster.jpg"]


def test_fetch_image_rejects_non_image_content_type():
    session = _Session(_Response(200, b"<html>not image</html>", "text/html"))
    result = ocr_worker.fetch_image("https://cdn.example.test/poster.jpg", session=session)
    assert result["status"] == "not_image"


def test_fetch_image_returns_bytes_for_image_content_type():
    session = _Session(_Response(200, b"image-bytes", "image/webp; charset=binary"))
    result = ocr_worker.fetch_image("https://cdn.example.test/poster.webp", session=session)
    assert result["status"] == "ok"
    assert result["content"] == b"image-bytes"
    assert result["content_type"] == "image/webp"


def test_write_ocr_results_writes_header_and_rows(tmp_path):
    path = tmp_path / "promo_ocr_results.csv"
    rows = [{
        "queue_id": "q1", "source_name": "Katalogpromosi.com", "source_url": ARTICLE_URL,
        "image_url": "https://cdn.example.test/poster.jpg", "ocr_status": "ok",
        "ocr_text": "Promo Susu Rp10.000", "ocr_engine": "tesseract",
        "ocr_confidence": "0.9", "error": "", "processed_at": "2026-12-23T11:00:00+07:00",
    }]
    ocr_worker.write_ocr_results(path, rows)

    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        loaded = list(csv.DictReader(handle))
    assert loaded[0]["ocr_text"] == "Promo Susu Rp10.000"
    with path.open("r", encoding="utf-8-sig", newline="") as handle:
        header = next(csv.reader(handle))
    assert header == list(ocr_worker.OCR_RESULT_FIELDS)


def test_collector_main_writes_ocr_queue_for_review_candidate(tmp_path, monkeypatch):
    import json
    import sys
    from datetime import date

    import promo_multisource_collector as collector

    root = tmp_path / "Project"
    runtime = root / "runtime"
    output = root / "output"
    state = root / "state"
    runtime.mkdir(parents=True)
    output.mkdir(parents=True)

    row = _review_row()
    article = _article(product_rows_extracted=1)
    image = _image()

    monkeypatch.setattr(collector, "ROOT_DIR", root)
    monkeypatch.setattr(collector, "RUNTIME_DIR", runtime)
    monkeypatch.setattr(collector, "OUTPUT_DIR", output)
    monkeypatch.setattr(collector, "STATE_DIR", state)
    monkeypatch.setattr(collector, "HISTORY_PATH", state / "promo_history.csv")
    monkeypatch.setattr(collector, "OUT_HISTORY", output / "Riwayat_Promo.csv")
    monkeypatch.setattr(collector, "OUT_ALL", runtime / "promo_multisource_products_all.csv")
    monkeypatch.setattr(collector, "OUT_ARTICLES", runtime / "promo_multisource_articles.csv")
    monkeypatch.setattr(collector, "OUT_IMAGES", runtime / "promo_multisource_catalog_images.csv")
    monkeypatch.setattr(collector, "OUT_LOG", runtime / "promo_multisource_runlog.json")
    monkeypatch.setattr(collector, "OUT_REJECTED_CANDIDATES", runtime / "promo_multisource_rejected_candidates.csv")
    monkeypatch.setattr(collector, "OUT_OFFICIAL_CAMPAIGNS", runtime / "promo_official_campaigns.csv")
    monkeypatch.setattr(collector, "OUT_OCR_QUEUE", runtime / "promo_ocr_queue.csv")
    monkeypatch.setattr(collector, "TODAY", date(2026, 10, 20))
    monkeypatch.setattr(collector, "SOURCE_SEEDS", {"Katalogpromosi.com": [ARTICLE_URL]})
    monkeypatch.setattr(
        collector, "run_source",
        lambda session, source_name: ([row], [article], [image], [{"source_name": source_name, "phase": "source", "status": "ok"}]),
    )
    monkeypatch.setattr(sys, "argv", ["promo_multisource_collector.py"])

    collector.main()

    with (runtime / "promo_ocr_queue.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        queued = list(csv.DictReader(handle))
    assert len(queued) == 1
    assert queued[0]["image_url"] == image["image_url"]
    assert queued[0]["candidate_kind"] == "missing_product_text_review_row"

    log_payload = json.loads((runtime / "promo_multisource_runlog.json").read_text(encoding="utf-8"))
    assert log_payload["ocr_queue"]["queued_images"] == 1
    assert log_payload["ocr_queue"]["ocr_executed"] is False
    assert "promo_ocr_queue.csv" in log_payload["output_files"]


def test_format_rapidocr_result_joins_text_and_averages_confidence():
    result = [
        [None, "Promo Susu", 0.90],
        [None, "Rp 10.000", 0.80],
        [None, "   ", 0.50],
        [None, "Teh Botol"],
    ]
    text, confidence = ocr_worker._format_rapidocr_result(result)
    assert text == "Promo Susu\nRp 10.000\nTeh Botol"
    assert confidence == "0.8500"
    assert ocr_worker._format_rapidocr_result(None) == ("", "")
    assert ocr_worker._format_rapidocr_result([]) == ("", "")


def test_main_supports_rapidocr_engine(tmp_path, monkeypatch, capsys):
    queue_path = tmp_path / "promo_ocr_queue.csv"
    output_path = tmp_path / "promo_ocr_results.csv"
    queue_row = ocr_queue.build_ocr_queue(
        [_review_row()], [], [_image()], queued_at="2026-12-23T10:00:00+07:00"
    )[0]
    ocr_queue.write_ocr_queue(queue_path, [queue_row])

    monkeypatch.setattr(
        ocr_worker, "fetch_image",
        lambda url: {"status": "ok", "content": b"img", "content_type": "image/jpeg"},
    )
    monkeypatch.setattr(
        ocr_worker, "_rapidocr_engine",
        lambda: (lambda content, content_type: ("Promo Susu Rp 10.000", "0.91")),
    )

    exit_code = ocr_worker.main([
        "--queue", str(queue_path),
        "--output", str(output_path),
        "--engine", "rapidocr",
    ])

    assert exit_code == 0
    with output_path.open("r", encoding="utf-8-sig", newline="") as handle:
        results = list(csv.DictReader(handle))
    assert results[0]["ocr_engine"] == "rapidocr"
    assert results[0]["ocr_status"] == "ok"
    assert results[0]["ocr_text"] == "Promo Susu Rp 10.000"
    assert "tidak mengubah harga" in capsys.readouterr().out


def test_run_ocr_worker_preserves_line_breaks_in_ocr_text():
    queue_row = ocr_queue.build_ocr_queue(
        [_review_row()], [], [_image()], queued_at="2026-12-23T10:00:00+07:00"
    )[0]
    results = ocr_worker.run_ocr_worker(
        [queue_row],
        fetch_image=lambda url: {"status": "ok", "content": b"img", "content_type": "image/jpeg"},
        ocr_image=lambda content, content_type: ("Line satu\n\nLine dua  \n", "0.9"),
        engine_name="rapidocr",
    )
    assert results[0]["ocr_text"] == "Line satu\nLine dua"
    assert results[0]["ocr_status"] == "ok"
