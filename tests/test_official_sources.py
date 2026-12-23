"""Tests for official campaign-feed verification (Alfagift RSS)."""
from __future__ import annotations

import csv

import promo_multisource_collector as collector
import promo_official_sources as official


RSS_SAMPLE = """<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
<channel>
  <title>Promo Archives</title>
  <item>
    <title>Promo Murah Sejagat Alfamart &amp; Alfagift Periode 8-15 Oktober 2026: Diskon Sembako &amp; Snack!</title>
    <link>https://blog.alfagift.id/katalog-promo-murah-sejagat-alfamart/</link>
    <pubDate>Wed, 07 Oct 2026 08:22:41 +0000</pubDate>
    <category><![CDATA[Promo]]></category>
    <category><![CDATA[Alfamart]]></category>
  </item>
  <item>
    <title>Update Harga Galon Aqua Terbaru: Air Isi Ulang &amp; Galon 19 L</title>
    <link>https://blog.alfagift.id/harga-galon-aqua-terbaru/</link>
    <pubDate>Tue, 20 Oct 2026 04:14:27 +0000</pubDate>
    <category><![CDATA[Promo]]></category>
  </item>
  <item>
    <title>Promo Alfamart Serba Gratis 16-31 Oktober 2026, Kahf Beli 1 Gratis 1</title>
    <link>https://evil.example.net/promo/</link>
    <pubDate>Thu, 15 Oct 2026 01:00:00 +0000</pubDate>
    <category><![CDATA[Promo]]></category>
  </item>
  <item>
    <title>Promo PSM Alfamart Periode 21-23 Oktober 2026, Indomilk Beli 5</title>
    <link>https://blog.alfagift.id/psm-alfamart/</link>
    <pubDate>Mon, 19 Oct 2026 02:00:00 +0000</pubDate>
    <category><![CDATA[Promo]]></category>
  </item>
</channel>
</rss>
"""


class _Response:
    def __init__(self, url: str, status_code: int, body: str = "", content_type: str = "application/rss+xml"):
        self.url = url
        self.status_code = status_code
        self.text = body
        self.headers = {"Content-Type": content_type}

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError(f"HTTP {self.status_code}")


class _RssSession:
    def __init__(self, response: _Response):
        self.response = response
        self.calls: list[str] = []

    def get(self, url, **kwargs):
        self.calls.append(url)
        return self.response


def test_parse_official_feed_keeps_promo_items_with_explicit_period_and_rejects_editorial_and_offsite():
    campaigns = official.parse_official_feed(RSS_SAMPLE, "Alfagift (resmi)")

    assert [campaign["title"] for campaign in campaigns] == [
        "Promo Murah Sejagat Alfamart & Alfagift Periode 8-15 Oktober 2026: Diskon Sembako & Snack!",
        "Promo PSM Alfamart Periode 21-23 Oktober 2026, Indomilk Beli 5",
    ]
    first = campaigns[0]
    assert first["merchant_name"] == "Alfamart"
    assert first["valid_from"] == "2026-10-08"
    assert first["valid_until"] == "2026-10-15"
    assert first["period_precision"] == "range"
    assert first["url"] == "https://blog.alfagift.id/katalog-promo-murah-sejagat-alfamart/"
    assert first["published_at"] == "2026-10-07T15:22:41+07:00"
    assert first["categories"] == "Promo | Alfamart"
    assert first["campaign_key"]
    assert len({campaign["campaign_key"] for campaign in campaigns}) == 2


def test_fetch_official_campaigns_parses_rss_and_logs_success():
    session = _RssSession(_Response("https://blog.alfagift.id/promo/feed/", 200, RSS_SAMPLE))
    campaigns, log = official.fetch_official_campaigns(session, "Alfagift (resmi)")

    assert log["status"] == "ok"
    assert log["campaign_count"] == 2
    assert len(campaigns) == 2
    assert session.calls == ["https://blog.alfagift.id/promo/feed/"]


def test_fetch_official_campaigns_stops_on_429_without_retry():
    session = _RssSession(_Response("https://blog.alfagift.id/promo/feed/", 429))
    campaigns, log = official.fetch_official_campaigns(session, "Alfagift (resmi)")

    assert campaigns == []
    assert log["status"] == "blocked_or_limited"
    assert len(session.calls) == 1


def test_fetch_official_campaigns_rejects_offsite_redirect():
    session = _RssSession(_Response("https://evil.example.net/feed/", 200, RSS_SAMPLE))
    campaigns, log = official.fetch_official_campaigns(session, "Alfagift (resmi)")

    assert campaigns == []
    assert log["status"] == "redirected_offsite"


# ---------------------------------------------------------------------------
# Official campaign verification
# ---------------------------------------------------------------------------


def _offer_for_official_match(**overrides):
    row = {
        "product_text": "Kahf Vape Elektrik 30 ml",
        "merchant_name": "Alfamart",
        "campaign_title": "Promo Alfamart Serba Gratis 16-31 Oktober 2026, Kahf-Vape Elektrik Beli 1 Gratis 1",
        "promo_price": "20900",
        "normal_price": "28000",
        "valid_from": "2026-10-16",
        "valid_until": "2026-10-31",
        "period_precision": "range",
        "source_name": "Hemat.id",
        "source_names": "Hemat.id",
        "source_url": "https://www.hemat.id/katalog-alfamart/kahf",
        "source_urls": "https://www.hemat.id/katalog-alfamart/kahf",
        "scraped_at": "2026-10-20T09:00:00+07:00",
        "retained_from_previous_run": False,
        "offer_text": "Harga Promo Rp20.900",
    }
    row.update(overrides)
    return row


def _campaign(**overrides):
    row = {
        "campaign_key": "alfagift-serba-gratis-16-31-okt",
        "source_name": "Alfagift (resmi)",
        "merchant_name": "Alfamart",
        "title": "Promo Serba Gratis Alfamart & Alfagift 16-31 Oktober 2026",
        "url": "https://blog.alfagift.id/promo-serba-gratis/",
        "published_at": "2026-10-15T10:00:00+07:00",
        "valid_from": "2026-10-16",
        "valid_until": "2026-10-31",
        "period_precision": "range",
        "matched_period_text": "16-31 Oktober 2026",
        "promo_status": "active",
        "categories": "Promo | Alfamart",
        "scraped_at": "2026-10-20T09:00:00+07:00",
    }
    row.update(overrides)
    return row


def test_annotate_marks_matching_campaign_without_changing_prices():
    product = _offer_for_official_match(promo_price="20900", normal_price="28000")
    summary = official.annotate_products_with_official_campaigns([product], [_campaign()])

    assert summary == {"verified": 1, "unverified": 0, "ambiguous": 0}
    assert product["campaign_verification_status"] == "official_campaign_verified"
    assert product["official_campaign_key"] == "alfagift-serba-gratis-16-31-okt"
    assert product["official_campaign_title"] == "Promo Serba Gratis Alfamart & Alfagift 16-31 Oktober 2026"
    assert product["official_campaign_url"] == "https://blog.alfagift.id/promo-serba-gratis/"
    assert product["official_campaign_match_basis"] == "same_period+title_tokens"
    assert product["promo_price"] == "20900"
    assert product["normal_price"] == "28000"


def test_annotate_rejects_same_period_with_unrelated_title():
    product = _offer_for_official_match(
        campaign_title="Promo Alfamart Paling Murah Sejagat 16-31 Oktober 2026, Susu Anak Diskon",
    )
    summary = official.annotate_products_with_official_campaigns([product], [_campaign()])

    assert summary["verified"] == 0
    assert product["campaign_verification_status"] == "unverified"
    assert product["official_campaign_url"] is None


def test_annotate_accepts_overlapping_period_with_strong_token_match():
    product = _offer_for_official_match(
        campaign_title="Promo Alfamart Paling Murah Sejagat 21-23 Oktober 2026, Susu Anak Diskon",
        valid_from="2026-10-21",
        valid_until="2026-10-23",
    )
    campaign = _campaign(
        title="Promo Paling Murah Sejagat Alfamart Periode 16-31 Oktober 2026",
        url="https://blog.alfagift.id/promo-murah-sejagat/",
    )
    summary = official.annotate_products_with_official_campaigns([product], [campaign])

    assert summary["verified"] == 1
    assert product["official_campaign_match_basis"] == "overlapping_period+title_tokens"


def test_annotate_refuses_ambiguous_duplicate_official_campaigns():
    product = _offer_for_official_match()
    campaigns = [
        _campaign(),
        _campaign(campaign_key="duplikat", url="https://blog.alfagift.id/promo-serba-gratis-2/"),
    ]
    summary = official.annotate_products_with_official_campaigns([product], campaigns)

    assert summary["verified"] == 0
    assert summary["ambiguous"] == 1
    assert product["campaign_verification_status"] == "unverified"
    assert product["official_campaign_key"] is None


def test_annotate_clears_stale_official_match_when_campaigns_gone():
    product = _offer_for_official_match(
        campaign_verification_status="official_campaign_verified",
        official_campaign_key="old-key",
        official_campaign_title="Old official title",
        official_campaign_url="https://blog.alfagift.id/old/",
        official_campaign_match_score="0.75",
        official_campaign_match_basis="same_period+title_tokens",
    )
    official.annotate_products_with_official_campaigns([product], [])

    assert product["campaign_verification_status"] == "unverified"
    assert product["official_campaign_key"] is None
    assert product["official_campaign_title"] is None
    assert product["official_campaign_url"] is None


def test_run_source_routes_official_feed_to_campaign_articles(monkeypatch):
    campaign = _campaign()
    monkeypatch.setattr(
        collector,
        "fetch_official_campaigns",
        lambda session, source_name: ([campaign], {"source_name": source_name, "phase": "official_feed", "status": "ok", "campaign_count": 1}),
    )
    products, articles, images, log = collector.run_source(object(), "Alfagift (resmi)")

    assert products == []
    assert images == []
    assert len(articles) == 1
    assert articles[0]["source_name"] == "Alfagift (resmi)"
    assert articles[0]["title"] == campaign["title"]
    assert articles[0]["valid_from"] == "2026-10-16"
    assert articles[0]["product_rows_extracted"] == 0
    assert log[0]["status"] == "ok"


def test_source_health_marks_official_feed_role_and_campaign_count():
    report = collector.build_source_health_report(
        ["Alfagift (resmi)"],
        [],
        [{"source_name": "Alfagift (resmi)", "status": "ok"}],
        articles=[{"source_name": "Alfagift (resmi)", "product_rows_extracted": 0}],
        images=[],
    )
    entry = report["Alfagift (resmi)"]
    assert entry["source_role"] == "official_campaign_reference"
    assert entry["status"] == "fresh"
    assert entry["official_campaigns_found"] == 1
    assert entry["fresh_product_rows"] == 0


def test_collector_main_annotates_official_match_and_writes_campaign_csv(tmp_path, monkeypatch):
    import json
    import sys
    from datetime import date

    root = tmp_path / "Project"
    runtime = root / "runtime"
    output = root / "output"
    state = root / "state"
    runtime.mkdir(parents=True)
    output.mkdir(parents=True)
    campaign = _campaign()
    fresh = _offer_for_official_match()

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
    monkeypatch.setattr(collector, "OUT_OCR_QUEUE", runtime / "promo_ocr_queue.csv")
    monkeypatch.setattr(collector, "OUT_OFFICIAL_CAMPAIGNS", runtime / "promo_official_campaigns.csv")
    monkeypatch.setattr(collector, "TODAY", date(2026, 10, 20))
    monkeypatch.setattr(
        collector,
        "SOURCE_SEEDS",
        {"Hemat.id": ["https://hemat.id/"], "Alfagift (resmi)": ["https://blog.alfagift.id/promo/feed/"]},
    )

    def fake_run_source(session, source_name):
        if source_name in collector.OFFICIAL_SOURCE_CONFIG:
            return (
                [],
                [collector.campaign_to_article_record(campaign)],
                [],
                [{"source_name": source_name, "phase": "official_feed", "status": "ok", "campaign_count": 1}],
            )
        return [fresh], [], [], [{"source_name": source_name, "status": "ok"}]

    monkeypatch.setattr(collector, "run_source", fake_run_source)
    monkeypatch.setattr(sys, "argv", ["promo_multisource_collector.py"])

    collector.main()

    with (runtime / "promo_multisource_products_all.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 1
    assert rows[0]["campaign_verification_status"] == "official_campaign_verified"
    assert rows[0]["official_campaign_key"] == "alfagift-serba-gratis-16-31-okt"
    assert rows[0]["promo_price"] == "20900"

    log_payload = json.loads((runtime / "promo_multisource_runlog.json").read_text(encoding="utf-8"))
    assert log_payload["official_campaigns_found"] == 1
    assert log_payload["offer_rows_official_campaign_verified"] == 1
    assert "Alfagift (resmi)" in log_payload["official_campaign_sources"]

    with (runtime / "promo_official_campaigns.csv").open("r", encoding="utf-8-sig", newline="") as handle:
        campaign_rows = list(csv.DictReader(handle))
    assert len(campaign_rows) == 1
    assert campaign_rows[0]["campaign_key"] == "alfagift-serba-gratis-16-31-okt"
    assert campaign_rows[0]["title"] == campaign["title"]


# ---------------------------------------------------------------------------
# Enrichment / health / output integration
# ---------------------------------------------------------------------------


def _write_rows_csv(path, rows):
    with path.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(rows[0]))
        writer.writeheader()
        writer.writerows(rows)


def test_enrichment_surfaces_official_verification_without_upgrading_price_label(tmp_path):
    import enrich_existing_promo_catalog_multisource as enhancer

    raw = _offer_for_official_match(
        source_type="aggregator_product_listing",
        verification_status="aggregator_only",
        price_basis="offer_price",
        price_parse_method="source_promo_price_only",
        price_quality_flag="",
        source_item_url="https://www.hemat.id/katalog-alfamart/kahf",
        source_page_url="https://www.hemat.id/katalog-alfamart/",
        published_at="",
        campaign_verification_status="official_campaign_verified",
        official_campaign_key="alfagift-serba-gratis-16-31-okt",
        official_campaign_title="Promo Serba Gratis Alfamart & Alfagift 16-31 Oktober 2026",
        official_campaign_url="https://blog.alfagift.id/promo-serba-gratis/",
        official_campaign_match_score="0.5",
        official_campaign_match_basis="same_period+title_tokens",
    )
    path = tmp_path / "snapshot.csv"
    _write_rows_csv(path, [raw])

    loaded = enhancer.load_source(path, "promo_multisource_products_all.csv")
    row = loaded[0]
    assert row["campaign_verification_status"] == "official_campaign_verified"
    assert row["official_campaign_key"] == "alfagift-serba-gratis-16-31-okt"
    assert row["official_campaign_url"] == "https://blog.alfagift.id/promo-serba-gratis/"
    assert row["verification_status"] == "aggregator_only"

    display = enhancer.make_clean_row(row)
    assert "feed resmi" in display["Verifikasi Kampanye Resmi"].casefold()
    assert "harga tetap dari teks agregator" in display["Catatan"].casefold()
    assert display["Verifikasi Sumber"] == "Agregator; belum diverifikasi retailer"


def test_merge_rows_keeps_official_verification_from_any_duplicate_member(tmp_path):
    import enrich_existing_promo_catalog_multisource as enhancer

    verified = _offer_for_official_match(
        source_type="aggregator_product_listing",
        verification_status="aggregator_only",
        price_basis="offer_price",
        price_parse_method="source_promo_price_only",
        price_quality_flag="",
        source_item_url="https://www.hemat.id/katalog-alfamart/kahf",
        source_page_url="https://www.hemat.id/katalog-alfamart/",
        campaign_verification_status="official_campaign_verified",
        official_campaign_key="alfagift-serba-gratis-16-31-okt",
        official_campaign_title="Promo Serba Gratis Alfamart & Alfagift 16-31 Oktober 2026",
        official_campaign_url="https://blog.alfagift.id/promo-serba-gratis/",
        official_campaign_match_score="0.5",
        official_campaign_match_basis="same_period+title_tokens",
    )
    unverified = dict(verified)
    unverified.update({
        "source_name": "Katalogpromosi.com",
        "source_names": "Katalogpromosi.com",
        "source_url": "https://katalogpromosi.com/promo-serba-gratis",
        "source_urls": "https://katalogpromosi.com/promo-serba-gratis",
        "campaign_verification_status": "unverified",
        "official_campaign_key": "",
        "official_campaign_title": "",
        "official_campaign_url": "",
        "official_campaign_match_score": "",
        "official_campaign_match_basis": "",
    })
    path = tmp_path / "snapshot.csv"
    _write_rows_csv(path, [unverified, verified])

    loaded = enhancer.load_source(path, "promo_multisource_products_all.csv")
    merged = enhancer.merge_rows(loaded)

    assert len(merged) == 1
    assert merged[0]["campaign_verification_status"] == "official_campaign_verified"
    assert merged[0]["official_campaign_key"] == "alfagift-serba-gratis-16-31-okt"
    assert merged[0]["official_campaign_url"] == "https://blog.alfagift.id/promo-serba-gratis/"


def test_health_summary_passes_through_official_sources_without_changing_status():
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from source_health_check import build_summary

    now = datetime(2026, 10, 20, 12, 0, tzinfo=ZoneInfo("Asia/Jakarta"))
    log = {
        "built_at": "2026-10-20T11:59:00+07:00",
        "reference_date": "2026-10-20",
        "official_campaigns_found": 2,
        "offer_rows_official_campaign_verified": 3,
        "official_campaign_match_ambiguous": 1,
        "official_campaign_sources": {
            "Alfagift (resmi)": {"status": "fresh", "official_campaigns_found": 2},
        },
        "source_health": {
            "Hemat.id": {"status": "fresh", "product_rows_in_output": 5, "fresh_product_rows": 5},
            "Katalogpromosi.com": {"status": "fresh", "product_rows_in_output": 2, "fresh_product_rows": 2},
            "Scanharga.com": {"status": "fresh", "product_rows_in_output": 1, "fresh_product_rows": 1},
        },
    }
    result = build_summary(log, now=now)

    assert result["overall_status"] == "healthy"
    assert result["official_campaign_sources"]["Alfagift (resmi)"]["status"] == "fresh"
    assert result["official_campaigns_found"] == 2
    assert result["offer_rows_official_campaign_verified"] == 3
    assert result["official_campaign_match_ambiguous"] == 1
