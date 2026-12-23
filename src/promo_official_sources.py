from __future__ import annotations

"""Official retailer campaign feeds used to verify campaign title and period.

Official feeds in this module never produce SKU prices. They produce campaign
records that collector rows can reference when title tokens and periods agree.
Only public endpoints that answer without login are used; 401/403/429 stops
the source for the run.
"""

import hashlib
import html
import re
from collections import OrderedDict
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlparse
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo

from promo_campaign_utils import parse_period_details, promo_status

TZ = ZoneInfo("Asia/Jakarta")
TIMEOUT = 15

OFFICIAL_SOURCE_CONFIG = {
    "Alfagift (resmi)": {
        "feed_url": "https://blog.alfagift.id/promo/feed/",
        "merchant_name": "Alfamart",
        "allowed_hosts": frozenset({"blog.alfagift.id"}),
        "source_type": "retailer_official_feed",
    },
}

OFFICIAL_CAMPAIGN_FIELDS = (
    "campaign_key",
    "source_name",
    "merchant_name",
    "title",
    "url",
    "published_at",
    "valid_from",
    "valid_until",
    "period_precision",
    "matched_period_text",
    "promo_status",
    "categories",
    "scraped_at",
)

PROMO_TITLE_RE = re.compile(
    r"\bpromo\b|murah sejagat|serba gratis|diskon|voucher|cashback|gajian|"
    r"semarak ulang tahun|\bbeli\b.{0,45}\bgratis\b|\bhanya\s+1\s+hari\b",
    re.IGNORECASE,
)
EDITORIAL_TITLE_RE = re.compile(
    r"update harga|daftar harga|harga terbaru|rekomendasi|\bcara\b|\btips\b|"
    r"\bmanfaat\b|\bresep\b|\bpanduan\b|\bperbandingan\b",
    re.IGNORECASE,
)
OFFICIAL_MATCH_FIELDS = (
    "campaign_verification_status",
    "official_campaign_key",
    "official_campaign_title",
    "official_campaign_url",
    "official_campaign_match_score",
    "official_campaign_match_basis",
)


def _text(value: object) -> str:
    return re.sub(r"\s+", " ", html.unescape(str(value or "")).replace("\xa0", " ")).strip()


def _local_name(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].casefold()


def _now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def _publication_iso(raw: str | None) -> str | None:
    if not raw:
        return None
    try:
        parsed = parsedate_to_datetime(raw)
    except (TypeError, ValueError, OverflowError):
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(TZ).isoformat(timespec="seconds")


def _allowed_url(url: str, allowed_hosts: frozenset[str]) -> bool:
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return False
    return parsed.hostname.casefold() in allowed_hosts


def parse_official_feed(xml_text: str, source_name: str) -> list[dict]:
    """Parse promo items from an official RSS feed into campaign records."""
    config = OFFICIAL_SOURCE_CONFIG[source_name]
    root = ET.fromstring(xml_text)
    campaigns: OrderedDict[str, dict] = OrderedDict()
    scraped_at = _now_iso()
    for item in root.iter():
        if _local_name(item.tag) != "item":
            continue
        title = link = pub_date = ""
        categories: list[str] = []
        for child in item:
            name = _local_name(child.tag)
            value = _text(child.text)
            if name == "title":
                title = value
            elif name == "link":
                link = value
            elif name == "pubdate":
                pub_date = value
            elif name == "category" and value:
                categories.append(value)
        if not title or not link:
            continue
        if not _allowed_url(link, config["allowed_hosts"]):
            continue
        if not PROMO_TITLE_RE.search(title) or EDITORIAL_TITLE_RE.search(title):
            continue
        period = parse_period_details(title)
        key = hashlib.sha1(f"{source_name}|{link}".encode("utf-8")).hexdigest()[:16]
        if key in campaigns:
            continue
        campaigns[key] = {
            "campaign_key": key,
            "source_name": source_name,
            "merchant_name": config["merchant_name"],
            "title": title,
            "url": link,
            "published_at": _publication_iso(pub_date),
            "valid_from": period.get("valid_from"),
            "valid_until": period.get("valid_until"),
            "period_precision": period.get("period_precision") or "unknown",
            "matched_period_text": period.get("matched_period_text"),
            "promo_status": promo_status(
                period.get("valid_from"),
                period.get("valid_until"),
                period.get("period_precision"),
            ),
            "categories": " | ".join(OrderedDict.fromkeys(categories)),
            "scraped_at": scraped_at,
        }
    return list(campaigns.values())


def fetch_official_campaigns(session, source_name: str) -> tuple[list[dict], dict]:
    """Fetch one official feed. Returns campaigns plus one run-log entry."""
    config = OFFICIAL_SOURCE_CONFIG[source_name]
    feed_url = config["feed_url"]
    log = {
        "source_name": source_name,
        "phase": "official_feed",
        "url": feed_url,
        "status": "unknown",
        "http_status": None,
        "error": None,
        "final_url": None,
        "campaign_count": 0,
    }
    try:
        response = session.get(feed_url, timeout=TIMEOUT, allow_redirects=True)
        log["http_status"] = response.status_code
        final_url = getattr(response, "url", None) or feed_url
        log["final_url"] = final_url
        if response.status_code in {401, 403, 429}:
            log["status"] = "blocked_or_limited"
            log["error"] = f"HTTP {response.status_code}; tidak mencoba melewati pembatasan."
            return [], log
        if 500 <= response.status_code < 600:
            log["status"] = "server_error"
            log["error"] = f"HTTP {response.status_code}; feed resmi dihentikan untuk run ini."
            return [], log
        if response.status_code == 404:
            log["status"] = "not_found"
            log["error"] = "HTTP 404; URL feed resmi tidak ditemukan."
            return [], log
        if response.status_code == 410:
            log["status"] = "gone"
            log["error"] = "HTTP 410; URL feed resmi telah dihapus."
            return [], log
        if 400 <= response.status_code < 500:
            log["status"] = "client_error"
            log["error"] = f"HTTP {response.status_code}; feed resmi tidak dapat diproses."
            return [], log
        response.raise_for_status()
        if not _allowed_url(final_url, config["allowed_hosts"]):
            log["status"] = "redirected_offsite"
            log["error"] = "Redirect keluar dari domain resmi; feed tidak diproses."
            return [], log
        content_type = str(response.headers.get("Content-Type") or "").casefold()
        body_start = str(response.text or "").lstrip().casefold()
        if "xml" not in content_type and "rss" not in content_type and not body_start.startswith(("<?xml", "<rss")):
            log["status"] = "invalid_feed"
            log["error"] = "Respons bukan RSS/XML."
            return [], log
        try:
            campaigns = parse_official_feed(response.text, source_name)
        except ET.ParseError as exc:
            log["status"] = "invalid_feed"
            log["error"] = f"RSS tidak dapat diparse: {exc}"
            return [], log
        log["status"] = "ok"
        log["campaign_count"] = len(campaigns)
        return campaigns, log
    except Exception as exc:  # requests.RequestException and defensive session errors
        log["status"] = "request_error"
        log["error"] = f"{type(exc).__name__}: {exc}"
        return [], log


def campaign_to_article_record(campaign: dict) -> dict:
    """Map a campaign record to the collector's article-record shape."""
    return {
        "source_name": campaign["source_name"],
        "title": campaign["title"],
        "source_url": campaign["url"],
        "published_at": campaign.get("published_at"),
        "merchant_name": campaign.get("merchant_name"),
        "valid_from": campaign.get("valid_from"),
        "valid_until": campaign.get("valid_until"),
        "period_precision": campaign.get("period_precision"),
        "promo_status": campaign.get("promo_status"),
        "product_rows_extracted": 0,
        "period_evidence_text": campaign.get("matched_period_text"),
        "period_evidence_source": "official_feed_title",
        "image_count": 0,
        "scrape_status": "ok",
        "note": "Feed resmi kampanye; bukan baris produk/harga.",
        "scraped_at": campaign.get("scraped_at"),
        **campaign,
    }


TITLE_STOPWORDS = {
    "promo", "alfamart", "alfagift", "periode", "diskon", "spesial", "besar",
    "besaran", "hingga", "sampai", "untuk", "dengan", "yang", "dari", "harga",
    "terbaru", "januari", "februari", "maret", "april", "mei", "juni", "juli",
    "agustus", "september", "oktober", "november", "desember", "carnaval",
}


def _title_tokens(title: object) -> set[str]:
    text = _text(title).casefold()
    text = re.sub(r"\b\d{1,4}\b", " ", text)
    text = re.sub(r"[^a-z0-9]+", " ", text)
    tokens = set()
    for token in text.split():
        if len(token) < 3 or token in TITLE_STOPWORDS or token.isdigit():
            continue
        tokens.add(token)
    return tokens


def _campaign_match(row: dict, campaign: dict) -> dict | None:
    if str(row.get("merchant_name") or "").strip().casefold() != str(campaign.get("merchant_name") or "").strip().casefold():
        return None
    if row.get("period_precision") not in {"range", "single_day"}:
        return None
    row_start = str(row.get("valid_from") or "").strip()
    row_end = str(row.get("valid_until") or "").strip()
    camp_start = str(campaign.get("valid_from") or "").strip()
    camp_end = str(campaign.get("valid_until") or "").strip()
    if not (row_start and row_end and camp_start and camp_end):
        return None
    if max(row_start, camp_start) > min(row_end, camp_end):
        return None
    row_tokens = _title_tokens(row.get("campaign_title") or row.get("campaign_title"))
    camp_tokens = _title_tokens(campaign.get("title"))
    shared = row_tokens & camp_tokens
    if not shared:
        return None
    exact_period = row_start == camp_start and row_end == camp_end
    if exact_period:
        if len(shared) < 2:
            return None
        basis = "same_period+title_tokens"
    else:
        union = row_tokens | camp_tokens
        overlap = len(shared) / len(union) if union else 0.0
        if len(shared) < 3 or overlap < 0.4:
            return None
        basis = "overlapping_period+title_tokens"
    union = row_tokens | camp_tokens
    score = round(len(shared) / len(union), 3) if union else 0.0
    return {"campaign": campaign, "score": score, "basis": basis, "shared_tokens": sorted(shared)}


def best_official_campaign_match(row: dict, campaigns: list[dict]) -> dict | None:
    """Return a unique best matching official campaign, or None when ambiguous/weak."""
    matches = []
    for campaign in campaigns:
        match = _campaign_match(row, campaign)
        if match:
            matches.append(match)
    if not matches:
        return None
    matches.sort(key=lambda m: (m["score"], len(m["shared_tokens"])), reverse=True)
    if len(matches) > 1 and matches[0]["score"] == matches[1]["score"]:
        return None
    return matches[0]


def annotate_products_with_official_campaigns(products: list[dict], campaigns: list[dict]) -> dict:
    """Attach official campaign verification fields. Never modifies price fields."""
    verified = ambiguous = 0
    for row in products:
        row["campaign_verification_status"] = "unverified"
        for field in OFFICIAL_MATCH_FIELDS[1:]:
            row[field] = None
        matches = [m for m in (_campaign_match(row, c) for c in campaigns) if m]
        if not matches:
            continue
        matches.sort(key=lambda m: (m["score"], len(m["shared_tokens"])), reverse=True)
        if len(matches) > 1 and matches[0]["score"] == matches[1]["score"]:
            ambiguous += 1
            continue
        best = matches[0]
        campaign = best["campaign"]
        row["campaign_verification_status"] = "official_campaign_verified"
        row["official_campaign_key"] = campaign.get("campaign_key")
        row["official_campaign_title"] = campaign.get("title")
        row["official_campaign_url"] = campaign.get("url")
        row["official_campaign_match_score"] = best["score"]
        row["official_campaign_match_basis"] = best["basis"]
        verified += 1
    return {"verified": verified, "unverified": len(products) - verified, "ambiguous": ambiguous}
