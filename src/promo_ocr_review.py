"""Conservative review extraction for OCR poster results.

OCR results are review evidence only. This module validates the result CSV,
extracts explicit Rp price mentions with surrounding context, and writes a
candidate CSV for human review. It never imports or modifies the catalog,
prices, or verification_status.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import re
import sys
from collections import Counter
from pathlib import Path

from promo_ocr_worker import OCR_RESULT_FIELDS

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_QUEUE = ROOT / "runtime" / "promo_ocr_queue.csv"
DEFAULT_RESULTS = ROOT / "runtime" / "promo_ocr_results.csv"
DEFAULT_OUTPUT = ROOT / "runtime" / "promo_ocr_review_candidates.csv"

ALLOWED_OCR_STATUSES = frozenset({
    "ok",
    "empty_text",
    "blocked_or_limited",
    "not_image",
    "download_error",
    "ocr_error",
})
MIN_PRICE_AMOUNT = 100
MAX_PRICE_AMOUNT = 50_000_000
PRICE_PATTERN = re.compile(
    r"(?i)(?<![A-Za-z0-9])Rp\.?\s*"
    r"((?:\d{1,3}(?:[.,]\d{3})+)|(?:\d{3,8}))(?!\d)"
)
SPACE_RE = re.compile(r"\s+")

OCR_REVIEW_FIELDS = (
    "review_id",
    "queue_id",
    "source_name",
    "source_url",
    "image_url",
    "campaign_title",
    "merchant_name",
    "candidate_kind",
    "ocr_status",
    "ocr_engine",
    "ocr_confidence",
    "review_status",
    "candidate_price_text",
    "candidate_price_amount",
    "evidence_context",
    "reviewer_product_name",
    "reviewer_decision",
    "reviewer_notes",
)


def _text(value: object) -> str:
    return SPACE_RE.sub(" ", str(value or "")).strip()


def _normalize_text(value: object) -> str:
    raw = str(value or "").replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw.split("\n")]
    return "\n".join(line for line in lines if line)


def _context(text: str, start: int, end: int, radius: int = 60) -> str:
    snippet = text[max(0, start - radius):min(len(text), end + radius)]
    lines = [_text(line) for line in snippet.split("\n")]
    return " | ".join(line for line in lines if line)[:240]


def extract_price_mentions(text: object) -> list[dict]:
    """Extract explicit Rp price mentions and normalize the amount."""
    source = str(text or "")
    mentions: list[dict] = []
    for match in PRICE_PATTERN.finditer(source):
        digits = re.sub(r"\D", "", match.group(1))
        if not digits:
            continue
        amount = int(digits)
        if amount < MIN_PRICE_AMOUNT or amount > MAX_PRICE_AMOUNT:
            continue
        mentions.append({
            "raw": _text(match.group(0)),
            "amount": amount,
            "context": _context(source, match.start(), match.end()),
        })
    return mentions


def validate_ocr_results(
    queue_rows: list[dict],
    result_rows: list[dict],
    fieldnames=None,
) -> dict:
    errors: list[str] = []
    if fieldnames is not None:
        present = set(fieldnames)
        missing_fields = [name for name in OCR_RESULT_FIELDS if name not in present]
        if missing_fields:
            errors.append("Kolom hasil OCR hilang: " + ", ".join(missing_fields))

    queue_ids = {_text(row.get("queue_id")) for row in queue_rows if _text(row.get("queue_id"))}
    expected_ids = []
    for row in queue_rows:
        queue_id = _text(row.get("queue_id"))
        status = _text(row.get("status") or "pending").casefold()
        if queue_id and status in {"", "pending"}:
            expected_ids.append(queue_id)

    seen_ids: set[str] = set()
    for index, row in enumerate(result_rows, start=1):
        queue_id = _text(row.get("queue_id"))
        status = _text(row.get("ocr_status"))
        text = _normalize_text(row.get("ocr_text"))
        if not queue_id:
            errors.append(f"Baris hasil #{index}: queue_id kosong.")
        elif queue_id not in queue_ids:
            errors.append(f"Baris hasil #{index}: queue_id {queue_id} tidak ada di antrean.")
        if queue_id:
            if queue_id in seen_ids:
                errors.append(f"Baris hasil #{index}: queue_id duplikat {queue_id}.")
            seen_ids.add(queue_id)
        if status not in ALLOWED_OCR_STATUSES:
            errors.append(
                f"Baris hasil #{index}: ocr_status tidak dikenal: {status or 'kosong'}."
            )
        elif status == "ok" and not text:
            errors.append(f"Baris hasil #{index}: status ok tetapi teks OCR kosong.")

    missing = [queue_id for queue_id in expected_ids if queue_id not in seen_ids]
    return {"errors": errors, "missing_queue_ids": missing}


def summarize_ocr_results(queue_rows: list[dict], result_rows: list[dict]) -> dict:
    by_status = Counter(_text(row.get("ocr_status")) or "unknown" for row in result_rows)
    expected_ids = []
    for row in queue_rows:
        queue_id = _text(row.get("queue_id"))
        if queue_id and _text(row.get("status") or "pending").casefold() in {"", "pending"}:
            expected_ids.append(queue_id)
    seen_ids = {_text(row.get("queue_id")) for row in result_rows}
    missing = [queue_id for queue_id in expected_ids if queue_id not in seen_ids]
    return {
        "queue_rows": len(queue_rows),
        "results_processed": len(result_rows),
        "by_status": dict(sorted(by_status.items())),
        "missing_queue_ids": missing,
    }


def build_review_candidates(queue_rows: list[dict], result_rows: list[dict]) -> list[dict]:
    queue_by_id = {_text(row.get("queue_id")): row for row in queue_rows}
    candidates: list[dict] = []
    for result in result_rows:
        status = _text(result.get("ocr_status"))
        if status != "ok":
            continue
        queue_id = _text(result.get("queue_id"))
        queue_row = queue_by_id.get(queue_id, {})
        text = _normalize_text(result.get("ocr_text"))
        for rank, mention in enumerate(extract_price_mentions(text), start=1):
            review_id = hashlib.sha1(
                f"{queue_id}|{rank}|{mention['amount']}|{mention['context']}".encode("utf-8")
            ).hexdigest()[:12]
            candidates.append({
                "review_id": review_id,
                "queue_id": queue_id,
                "source_name": _text(queue_row.get("source_name") or result.get("source_name")),
                "source_url": _text(queue_row.get("source_url") or result.get("source_url")),
                "image_url": _text(queue_row.get("image_url") or result.get("image_url")),
                "campaign_title": _text(queue_row.get("campaign_title")),
                "merchant_name": _text(queue_row.get("merchant_name")),
                "candidate_kind": _text(queue_row.get("candidate_kind")),
                "ocr_status": status,
                "ocr_engine": _text(result.get("ocr_engine")),
                "ocr_confidence": _text(result.get("ocr_confidence")),
                "review_status": "needs_human_review",
                "candidate_price_text": mention["raw"],
                "candidate_price_amount": str(mention["amount"]),
                "evidence_context": mention["context"],
                "reviewer_product_name": "",
                "reviewer_decision": "",
                "reviewer_notes": "",
            })
    return candidates


def _write_csv_atomic(path: Path, rows: list[dict], fields: tuple[str, ...]) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(fields), extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    temp.replace(path)


def write_review_candidates(path: Path, rows: list[dict]) -> None:
    _write_csv_atomic(Path(path), rows, OCR_REVIEW_FIELDS)


def _read_csv(path: Path) -> tuple[list[dict], list[str]]:
    with Path(path).open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        fieldnames = list(reader.fieldnames or [])
        rows = list(reader)
    return rows, fieldnames


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", type=Path, default=DEFAULT_QUEUE, help="CSV antrean OCR")
    parser.add_argument("--results", type=Path, default=DEFAULT_RESULTS, help="CSV hasil OCR")
    parser.add_argument(
        "--output", type=Path, default=DEFAULT_OUTPUT,
        help="CSV kandidat harga untuk review manusia",
    )
    args = parser.parse_args(argv)
    if not args.queue.is_file():
        print(f"ERROR: antrean OCR tidak ditemukan: {args.queue}", file=sys.stderr)
        return 1
    if not args.results.is_file():
        print(f"ERROR: hasil OCR tidak ditemukan: {args.results}", file=sys.stderr)
        return 1

    queue_rows, _ = _read_csv(args.queue)
    result_rows, result_fields = _read_csv(args.results)
    validation = validate_ocr_results(queue_rows, result_rows, fieldnames=result_fields)
    if validation["errors"]:
        print(
            f"ERROR: ditemukan {len(validation['errors'])} masalah pada hasil OCR:",
            file=sys.stderr,
        )
        for error in validation["errors"][:20]:
            print(f" - {error}", file=sys.stderr)
        if len(validation["errors"]) > 20:
            print(
                f" - ... dan {len(validation['errors']) - 20} masalah lain.",
                file=sys.stderr,
            )
        print("File review tidak ditulis; perbaiki hasil OCR terlebih dahulu.", file=sys.stderr)
        return 2

    candidates = build_review_candidates(queue_rows, result_rows)
    write_review_candidates(args.output, candidates)
    summary = summarize_ocr_results(queue_rows, result_rows)
    print("Ringkasan review OCR:")
    print(f" - Baris antrean           : {summary['queue_rows']}")
    print(f" - Hasil OCR diproses      : {summary['results_processed']}")
    for status, count in summary["by_status"].items():
        print(f"   * {status}: {count}")
    if summary["missing_queue_ids"]:
        print(f" - Belum ada hasil OCR     : {len(summary['missing_queue_ids'])}")
    posters_with_price = len({row["queue_id"] for row in candidates})
    print(f" - Kandidat harga eksplisit: {len(candidates)} (dari {posters_with_price} poster)")
    print(f"File review: {args.output}")
    print("Hanya bukti review untuk ditinjau manusia; harga dan verification_status katalog tidak diubah.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
