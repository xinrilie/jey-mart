"""Selective OCR review queue for poster images.

The collector records poster URLs but does not download images or run OCR.
This module links poster URLs to review candidates that lack usable product
text, so the resulting queue can be processed locally or in a separate worker
(for example Google Colab). OCR output is review evidence only and never
overwrites prices automatically.
"""
from __future__ import annotations

import csv
import hashlib
import re
from collections import OrderedDict
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Asia/Jakarta")
MAX_OCR_IMAGES_PER_ARTICLE = 5
NON_POSTER_TOKENS = {"logo", "icon", "avatar", "favicon", "sprite", "placeholder"}
UNIDENTIFIED_PRODUCT_LABELS = {
    "produk belum teridentifikasi",
    "produk tidak teridentifikasi",
    "unknown product",
}

OCR_QUEUE_FIELDS = (
    "queue_id",
    "source_name",
    "source_url",
    "image_url",
    "image_alt",
    "campaign_title",
    "merchant_name",
    "candidate_kind",
    "candidate_row_count",
    "product_text",
    "offer_text",
    "promo_price",
    "normal_price",
    "review_reason",
    "queue_reason",
    "priority",
    "status",
    "queued_at",
)


def _now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def _text(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _is_review_candidate(row: dict) -> bool:
    status = _text(row.get("product_validation_status")).casefold()
    if status == "review":
        return True
    return bool(_text(row.get("review_reason")) or _text(row.get("product_review_reason")))


def _is_missing_product_text(row: dict) -> bool:
    product = _text(row.get("product_text"))
    if not product:
        return True
    return product.casefold() in UNIDENTIFIED_PRODUCT_LABELS


def _is_poster_image(url: str, alt: str) -> bool:
    try:
        parsed = urlparse(url)
    except ValueError:
        return False
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        return False
    path = parsed.path.casefold()
    if path.endswith((".svg", ".ico")):
        return False
    tokens = set(re.findall(r"[a-z0-9]+", f"{path} {alt.casefold()}"))
    return not (tokens & NON_POSTER_TOKENS)


def _unique_reasons(rows: list[dict]) -> str:
    reasons = []
    for row in rows:
        reason = _text(row.get("review_reason")) or _text(row.get("product_review_reason"))
        if reason and reason not in reasons:
            reasons.append(reason)
    return " | ".join(reasons)


def build_ocr_queue(
    products: list[dict],
    articles: list[dict],
    images: list[dict],
    *,
    queued_at: str | None = None,
    max_images_per_article: int = MAX_OCR_IMAGES_PER_ARTICLE,
) -> list[dict]:
    """Build a selective OCR queue from poster URLs and review candidates.

    Only images tied to (a) review rows whose product text is missing or
    unidentified, or (b) successful articles with zero extracted textual
    product rows, enter the queue. Each poster is queued once per article.
    """
    queued_at = queued_at or _now_iso()
    max_images = max(1, int(max_images_per_article or MAX_OCR_IMAGES_PER_ARTICLE))

    images_by_article: OrderedDict[tuple[str, str], list[dict]] = OrderedDict()
    for image in images:
        source_name = _text(image.get("source_name"))
        article_url = _text(image.get("article_url"))
        image_url = _text(image.get("image_url"))
        alt = _text(image.get("image_alt"))
        if not source_name or not article_url or not image_url:
            continue
        if not _is_poster_image(image_url, alt):
            continue
        images_by_article.setdefault((source_name, article_url), []).append(image)

    review_rows_by_article: OrderedDict[tuple[str, str], list[dict]] = OrderedDict()
    for row in products:
        if not (_is_review_candidate(row) and _is_missing_product_text(row)):
            continue
        source_name = _text(row.get("source_name"))
        article_url = _text(row.get("source_url")) or _text(row.get("source_page_url"))
        if not source_name or not article_url:
            continue
        review_rows_by_article.setdefault((source_name, article_url), []).append(row)

    article_without_text: dict[tuple[str, str], dict] = {}
    for article in articles:
        source_name = _text(article.get("source_name"))
        article_url = _text(article.get("source_url"))
        if not source_name or not article_url:
            continue
        if _text(article.get("scrape_status") or "ok").casefold() != "ok":
            continue
        try:
            extracted = int(article.get("product_rows_extracted") or 0)
        except (TypeError, ValueError):
            extracted = 0
        if extracted == 0:
            article_without_text[(source_name, article_url)] = article

    keys = list(OrderedDict.fromkeys([
        *review_rows_by_article.keys(),
        *article_without_text.keys(),
    ]))
    queue: list[dict] = []
    seen_ids: set[str] = set()
    for key in keys:
        source_name, article_url = key
        article_images = images_by_article.get(key, [])
        if not article_images:
            continue
        rows = review_rows_by_article.get(key, [])
        article = article_without_text.get(key) if not rows else None
        if not rows and article is None:
            continue

        first_image = article_images[0]
        if rows:
            representative = rows[0]
            candidate_kind = "missing_product_text_review_row"
            queue_reason = "missing_product_text_review_candidate"
            priority = "1"
            campaign_title = _text(representative.get("campaign_title")) or _text(article.get("title") if article else "") or _text(first_image.get("campaign_title"))
            merchant_name = _text(representative.get("merchant_name"))
            product_text = _text(representative.get("product_text"))
            offer_text = _text(representative.get("offer_text"))
            promo_price = _text(representative.get("promo_price"))
            normal_price = _text(representative.get("normal_price"))
            review_reason = _unique_reasons(rows) or "missing_product_text"
            candidate_row_count = str(len(rows))
        else:
            candidate_kind = "article_without_textual_rows"
            queue_reason = "article_without_textual_rows"
            priority = "2"
            campaign_title = _text(article.get("title") or article.get("campaign_title")) or _text(first_image.get("campaign_title"))
            merchant_name = _text(article.get("merchant_name"))
            product_text = ""
            offer_text = ""
            promo_price = ""
            normal_price = ""
            review_reason = "article_without_textual_product_rows"
            candidate_row_count = "0"

        seen_image_urls: set[str] = set()
        added = 0
        for image in article_images:
            if added >= max_images:
                break
            image_url = _text(image.get("image_url"))
            if not image_url or image_url in seen_image_urls:
                continue
            seen_image_urls.add(image_url)
            queue_id = hashlib.sha1(
                f"{source_name}|{article_url}|{image_url}".encode("utf-8")
            ).hexdigest()[:16]
            if queue_id in seen_ids:
                continue
            seen_ids.add(queue_id)
            queue.append({
                "queue_id": queue_id,
                "source_name": source_name,
                "source_url": article_url,
                "image_url": image_url,
                "image_alt": _text(image.get("image_alt")),
                "campaign_title": campaign_title,
                "merchant_name": merchant_name,
                "candidate_kind": candidate_kind,
                "candidate_row_count": candidate_row_count,
                "product_text": product_text,
                "offer_text": offer_text,
                "promo_price": promo_price,
                "normal_price": normal_price,
                "review_reason": review_reason,
                "queue_reason": queue_reason,
                "priority": priority,
                "status": "pending",
                "queued_at": queued_at,
            })
            added += 1

    queue.sort(key=lambda row: (
        row["priority"], row["source_name"], row["source_url"], row["image_url"]
    ))
    return queue


def summarize_ocr_queue(rows: list[dict]) -> dict:
    by_kind: OrderedDict[str, int] = OrderedDict()
    by_source: OrderedDict[str, int] = OrderedDict()
    pending = 0
    for row in rows:
        kind = _text(row.get("candidate_kind")) or "unknown"
        source = _text(row.get("source_name")) or "UNKNOWN"
        by_kind[kind] = by_kind.get(kind, 0) + 1
        by_source[source] = by_source.get(source, 0) + 1
        if _text(row.get("status") or "pending").casefold() == "pending":
            pending += 1
    return {
        "queued_images": len(rows),
        "pending": pending,
        "by_candidate_kind": dict(by_kind),
        "by_source": dict(by_source),
    }


def _write_csv_atomic(path: Path, rows: list[dict], fields: tuple[str, ...]) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(fields), extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    temp.replace(path)


def write_ocr_queue(path: Path, rows: list[dict]) -> None:
    _write_csv_atomic(Path(path), rows, OCR_QUEUE_FIELDS)
