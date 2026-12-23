"""Process a selective OCR review queue locally or in Google Colab.

The worker downloads queued poster URLs, runs a pluggable OCR engine, and
writes evidence rows. It does not modify the catalog, prices, or verification
status. Public access limits (401/403/429) are reported without retrying or
bypassing them.
"""
from __future__ import annotations

import argparse
import csv
import io
import re
import sys
from collections import Counter
from datetime import datetime
from pathlib import Path
from typing import Callable
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_QUEUE = ROOT / "runtime" / "promo_ocr_queue.csv"
DEFAULT_OUTPUT = ROOT / "runtime" / "promo_ocr_results.csv"
TZ = ZoneInfo("Asia/Jakarta")
TIMEOUT = 20
MAX_IMAGE_BYTES = 15_000_000

OCR_RESULT_FIELDS = (
    "queue_id",
    "source_name",
    "source_url",
    "image_url",
    "ocr_status",
    "ocr_text",
    "ocr_engine",
    "ocr_confidence",
    "error",
    "processed_at",
)


def _now_iso() -> str:
    return datetime.now(TZ).isoformat(timespec="seconds")


def _text(value: object) -> str:
    return re.sub(r"\s+", " ", str(value or "")).strip()


def _ocr_text(value: object) -> str:
    raw = str(value or "").replace("\r\n", "\n").replace("\r", "\n")
    lines = [re.sub(r"[ \t]+", " ", line).strip() for line in raw.split("\n")]
    return "\n".join(line for line in lines if line)


def fetch_image(url: str, *, session=None, timeout: int = TIMEOUT) -> dict:
    """Fetch a public image URL with conservative status reporting."""
    import requests

    http = session or requests.Session()
    try:
        response = http.get(url, timeout=timeout, allow_redirects=True)
    except Exception as exc:
        return {"status": "download_error", "error": f"{type(exc).__name__}: {exc}"}
    finally:
        if session is None and hasattr(http, "close"):
            http.close()

    status_code = int(getattr(response, "status_code", 0) or 0)
    if status_code in {401, 403, 429}:
        return {
            "status": "blocked_or_limited",
            "error": f"HTTP {status_code}; tidak mencoba melewati pembatasan.",
        }
    if status_code >= 400:
        return {"status": "download_error", "error": f"HTTP {status_code}."}
    content_type = str((getattr(response, "headers", {}) or {}).get("Content-Type") or "")
    content_type = content_type.split(";", 1)[0].strip().casefold()
    if not content_type.startswith("image/"):
        return {
            "status": "not_image",
            "error": f"Content-Type bukan gambar: {content_type or 'tidak diketahui'}.",
        }
    content = bytes(getattr(response, "content", b"") or b"")
    if not content:
        return {"status": "download_error", "error": "Respons gambar kosong."}
    if len(content) > MAX_IMAGE_BYTES:
        return {
            "status": "download_error",
            "error": f"Ukuran gambar melampaui batas {MAX_IMAGE_BYTES} byte.",
        }
    return {"status": "ok", "content": content, "content_type": content_type}


def run_ocr_worker(
    queue_rows: list[dict],
    *,
    fetch_image: Callable[[str], dict],
    ocr_image: Callable[[bytes, str], object],
    engine_name: str,
    now_iso: Callable[[], str] | None = None,
) -> list[dict]:
    """Run OCR for pending queue rows and return result rows.

    Only rows with pending/empty status are processed. Failures are recorded
    per row and never stop the whole batch.
    """
    now_fn = now_iso or _now_iso
    results: list[dict] = []
    for row in queue_rows:
        status = _text(row.get("status") or "pending").casefold()
        if status not in {"", "pending"}:
            continue
        result = {
            "queue_id": _text(row.get("queue_id")),
            "source_name": _text(row.get("source_name")),
            "source_url": _text(row.get("source_url")),
            "image_url": _text(row.get("image_url")),
            "ocr_status": "",
            "ocr_text": "",
            "ocr_engine": engine_name,
            "ocr_confidence": "",
            "error": "",
            "processed_at": now_fn(),
        }
        fetched = fetch_image(result["image_url"])
        fetched_status = _text((fetched or {}).get("status")) or "download_error"
        if fetched_status != "ok":
            result["ocr_status"] = fetched_status
            result["error"] = _text((fetched or {}).get("error"))
            results.append(result)
            continue
        content_type = _text((fetched or {}).get("content_type")) or "image/jpeg"
        try:
            ocr_value = ocr_image((fetched or {}).get("content") or b"", content_type)
            if isinstance(ocr_value, dict):
                text = ocr_value.get("text")
                confidence = ocr_value.get("confidence")
            elif isinstance(ocr_value, (tuple, list)):
                text = ocr_value[0] if ocr_value else ""
                confidence = ocr_value[1] if len(ocr_value) > 1 else ""
            else:
                text = ocr_value
                confidence = ""
        except Exception as exc:
            result["ocr_status"] = "ocr_error"
            result["error"] = f"{type(exc).__name__}: {exc}"
            results.append(result)
            continue
        cleaned_text = _ocr_text(text)
        result["ocr_text"] = cleaned_text
        result["ocr_confidence"] = _text(confidence)
        if not cleaned_text:
            result["ocr_status"] = "empty_text"
        else:
            result["ocr_status"] = "ok"
        results.append(result)
    return results


def _write_csv_atomic(path: Path, rows: list[dict], fields: tuple[str, ...]) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    temp = path.with_suffix(path.suffix + ".tmp")
    with temp.open("w", encoding="utf-8-sig", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(fields), extrasaction="ignore")
        writer.writeheader()
        writer.writerows(rows)
    temp.replace(path)


def write_ocr_results(path: Path, rows: list[dict]) -> None:
    _write_csv_atomic(Path(path), rows, OCR_RESULT_FIELDS)


def _tesseract_engine(lang: str = "eng") -> Callable[[bytes, str], tuple[str, str]]:
    def ocr(content: bytes, content_type: str) -> tuple[str, str]:
        import pytesseract
        from PIL import Image

        with Image.open(io.BytesIO(content)) as image:
            text = pytesseract.image_to_string(image, lang=lang)
        return text, ""
    return ocr


def _format_rapidocr_result(result) -> tuple[str, str]:
    lines: list[str] = []
    scores: list[float] = []
    for item in result or []:
        if isinstance(item, (list, tuple)) and len(item) >= 2:
            text = _text(item[1])
            if text:
                lines.append(text)
                if len(item) >= 3:
                    try:
                        scores.append(float(item[2]))
                    except (TypeError, ValueError):
                        pass
        elif isinstance(item, str) and _text(item):
            lines.append(_text(item))
    confidence = f"{sum(scores) / len(scores):.4f}" if scores else ""
    return "\n".join(lines), confidence


def _rapidocr_engine() -> Callable[[bytes, str], tuple[str, str]]:
    from rapidocr_onnxruntime import RapidOCR

    engine = RapidOCR()

    def ocr(content: bytes, content_type: str) -> tuple[str, str]:
        import numpy as np
        from PIL import Image

        with Image.open(io.BytesIO(content)) as image:
            array = np.asarray(image.convert("RGB"))
        result, _ = engine(array)
        return _format_rapidocr_result(result)
    return ocr


def _read_queue(path: Path) -> list[dict]:
    with Path(path).open("r", encoding="utf-8-sig", newline="") as handle:
        return list(csv.DictReader(handle))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--queue", type=Path, default=DEFAULT_QUEUE, help="CSV antrean OCR")
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT, help="CSV hasil OCR")
    parser.add_argument(
        "--engine", choices=("tesseract", "rapidocr"), default="tesseract",
        help="Engine OCR: tesseract (butuh Tesseract) atau rapidocr (CPU, tanpa Tesseract)",
    )
    parser.add_argument("--lang", default="eng", help="Bahasa Tesseract, misalnya eng atau eng+ind")
    args = parser.parse_args(argv)
    if not args.queue.is_file():
        print(f"ERROR: antrean OCR tidak ditemukan: {args.queue}", file=sys.stderr)
        return 1
    queue_rows = _read_queue(args.queue)
    ocr_fn = _rapidocr_engine() if args.engine == "rapidocr" else _tesseract_engine(args.lang)
    results = run_ocr_worker(
        queue_rows,
        fetch_image=fetch_image,
        ocr_image=ocr_fn,
        engine_name=args.engine,
    )
    write_ocr_results(args.output, results)
    counts = Counter(row["ocr_status"] for row in results)
    print(f"Antrean OCR: {len(queue_rows)} baris | diproses: {len(results)}")
    for status, count in sorted(counts.items()):
        print(f" - {status}: {count}")
    print(f"Hasil: {args.output}")
    print("Hasil OCR hanya bukti review; tidak mengubah harga atau status verifikasi.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
