#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""비정형 텍스트 → 구조화 JSON 추출 (google/langextract 기반).

왜 이 도구가 있나
  가전 스펙표, 판촉 안내, 뉴스 기사는 사람이 읽기 좋게 쓰여 있어서 그대로는 비교·집계가 안 됩니다.
  이 스크립트는 스키마(무엇을 뽑을지)와 예시(어떻게 뽑을지)를 주고, LLM이 원문에서
  **근거 문장을 그대로** 뽑게 한 뒤, 그 문장이 정말 원문에 있는지 다시 대조합니다.
  원문에 없는 문장은 버립니다(환각 차단).

쓰는 법
  python3 extract.py --selftest                     # 설치 없이 파이프라인 자체 점검
  python3 extract.py --dry-run --schema appliance-spec --input sample.txt
  pip install -r requirements.txt
  export LANGEXTRACT_API_KEY=...                    # 키는 절대 저장소에 넣지 않습니다
  python3 extract.py --schema promo-notice --input notice.txt --out out/

결과
  out/<입력이름>.json   전체 결과(원문 대조 결과·버린 항목 포함)
  out/<입력이름>.jsonl  항목 1건 = 1줄 (스프레드시트·후속 처리용)
"""

from __future__ import annotations

import argparse
import datetime as _dt
import json
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
SCHEMA_DIR = HERE / "schemas"
EXAMPLE_DIR = HERE / "examples"
DEFAULT_MODEL = "gemini-3.5-flash"  # langextract README 권장 기본값. 최신 모델은 공식 문서 확인.


# ───────────────────────────── 스키마 ─────────────────────────────

def list_schemas() -> list[str]:
    return sorted(p.stem for p in SCHEMA_DIR.glob("*.json"))


def load_schema(name: str) -> dict:
    path = SCHEMA_DIR / f"{name}.json"
    if not path.exists():
        raise SystemExit(f"스키마가 없습니다: {path} (있는 것: {', '.join(list_schemas())})")
    schema = json.loads(path.read_text(encoding="utf-8"))
    lint_schema(schema, path.name)
    return schema


def lint_schema(schema: dict, where: str = "") -> None:
    """스키마가 스스로 모순되지 않는지 확인한다. 틀리면 즉시 멈춘다."""
    for key in ("name", "title", "description", "extraction_classes"):
        if not schema.get(key):
            raise ValueError(f"[{where}] '{key}' 가 비어 있습니다")
    seen = set()
    for cls in schema["extraction_classes"]:
        if not cls.get("class"):
            raise ValueError(f"[{where}] class 이름이 없는 항목이 있습니다")
        if cls["class"] in seen:
            raise ValueError(f"[{where}] class 중복: {cls['class']}")
        seen.add(cls["class"])
        for attr, typ in (cls.get("attributes") or {}).items():
            if not isinstance(typ, str) or not typ:
                raise ValueError(f"[{where}] {cls['class']}.{attr} 타입 표기가 올바르지 않습니다")
            if "|" not in typ and typ not in ("string", "number", "boolean"):
                raise ValueError(f"[{where}] {cls['class']}.{attr}: 알 수 없는 타입 '{typ}'")


def build_prompt(schema: dict) -> str:
    """스키마 → LLM 지시문. 예시(few-shot)와 함께 쓴다."""
    lines = [
        f"다음 글에서 '{schema['title']}'에 필요한 정보만 뽑아라.",
        schema["description"],
        "",
        "규칙:",
    ]
    lines += [f"- {rule}" for rule in schema.get("instructions", [])]
    lines += [
        "- extraction_text에는 원문에 있는 문장을 글자 그대로 옮겨 적어라. 바꿔 쓰거나 요약하지 마라.",
        "- 원문에 없는 내용을 추측해서 채우지 마라.",
        "",
        "뽑을 항목(extraction_class):",
    ]
    for cls in schema["extraction_classes"]:
        attrs = ", ".join(f"{k}({v})" for k, v in (cls.get("attributes") or {}).items())
        lines.append(f"- {cls['class']}: {cls['description']}" + (f" — 속성: {attrs}" if attrs else ""))
    return "\n".join(lines)


# ───────────────────────────── 예시 ─────────────────────────────

def load_examples(schema_name: str) -> list[dict]:
    path = EXAMPLE_DIR / f"{schema_name}.json"
    if not path.exists():
        return []
    return json.loads(path.read_text(encoding="utf-8")).get("examples", [])


# ───────────────────────────── 대조·검증 ─────────────────────────────

_WS = re.compile(r"\s+")


def _norm(text: str) -> str:
    return _WS.sub(" ", text).strip()


def find_span(source: str, text: str) -> tuple[int, int] | None:
    """원문에서 text의 위치를 찾는다. 공백 차이는 용인하고, 줄바꿈도 넘어간다."""
    if not text:
        return None
    idx = source.find(text)
    if idx >= 0:
        return idx, idx + len(text)
    # 공백이 뭉개진 경우: 정규화 문자열에서 찾고 원문 위치로 되돌린다
    flat, mapping = [], []
    for i, ch in enumerate(source):
        if ch.isspace():
            if flat and flat[-1] == " ":
                continue
            flat.append(" ")
            mapping.append(i)
        else:
            flat.append(ch)
            mapping.append(i)
    flat_s, target = "".join(flat), _norm(text)
    j = flat_s.find(target)
    if j < 0:
        return None
    start = mapping[j]
    end = mapping[min(j + len(target) - 1, len(mapping) - 1)] + 1
    return start, end


def validate_attributes(schema: dict, cls_name: str, attrs: dict) -> list[str]:
    """스키마에 정의된 class·속성·타입과 맞는지. 반환값은 경고/오류 문자열."""
    problems: list[str] = []
    by_name = {c["class"]: c for c in schema["extraction_classes"]}
    if cls_name not in by_name:
        return [f"스키마에 없는 class: {cls_name}"]
    declared = by_name[cls_name].get("attributes") or {}
    for key, value in (attrs or {}).items():
        if key not in declared:
            problems.append(f"선언되지 않은 속성: {cls_name}.{key}")
            continue
        spec = declared[key]
        if "|" in spec:
            allowed = [s for s in spec.split("|")]
            if str(value) not in allowed:
                problems.append(f"{cls_name}.{key}='{value}' 는 허용값({spec}) 밖")
        elif spec == "number":
            if not isinstance(value, (int, float)) or isinstance(value, bool):
                problems.append(f"{cls_name}.{key} 는 숫자여야 하는데 {type(value).__name__}")
        elif spec == "boolean":
            if not isinstance(value, bool):
                problems.append(f"{cls_name}.{key} 는 true/false 여야 함")
        elif spec == "string":
            if not isinstance(value, str):
                problems.append(f"{cls_name}.{key} 는 문자열이어야 함")
    for key in declared:
        if key not in (attrs or {}):
            problems.append(f"속성 누락: {cls_name}.{key} (값을 모르면 비워 두는 대신 원문 확인)")
    return problems


def to_items(source: str, raw_extractions: list, schema: dict, strict: bool) -> tuple[list[dict], list[dict]]:
    """LLM 결과 → 근거가 확인된 항목과 버린 항목."""
    items, dropped = [], []
    for ex in raw_extractions:
        cls_name = getattr(ex, "extraction_class", None) or ""
        text = getattr(ex, "extraction_text", None) or ""
        attrs = dict(getattr(ex, "attributes", None) or {})
        span = find_span(source, text)
        problems = validate_attributes(schema, cls_name, attrs)
        interval = getattr(ex, "char_interval", None)

        if span is None:
            dropped.append({"class": cls_name, "text": text, "reason": "원문에서 찾을 수 없음(환각 의심)"})
            continue
        if strict and problems:
            dropped.append({"class": cls_name, "text": text, "reason": "; ".join(problems)})
            continue
        item = {
            "class": cls_name,
            "text": text,
            "attributes": attrs,
            "char_start": span[0],
            "char_end": span[1],
            "grounded": True,
        }
        if interval is not None and int(interval.start_char) != span[0]:
            item["char_start_reported"] = [int(interval.start_char), int(interval.end_char)]  # 참고용
        if problems:
            item["warnings"] = problems
        items.append(item)
    return items, dropped


# ───────────────────────────── 실행 ─────────────────────────────

def lx_examples(examples: list[dict]):
    import langextract as lx  # 지연 import: selftest·dry-run은 설치 없이 돈다

    out = []
    for eg in examples:
        out.append(
            lx.data.ExampleData(
                text=eg["text"],
                extractions=[
                    lx.data.Extraction(
                        extraction_class=e["class"],
                        extraction_text=e["text"],
                        attributes=e.get("attributes", {}),
                    )
                    for e in eg["extractions"]
                ],
            )
        )
    return out


def run(args) -> int:
    schema = load_schema(args.schema)
    prompt = build_prompt(schema)
    examples = load_examples(args.schema)

    source = sys.stdin.read() if args.input == "-" else pathlib.Path(args.input).read_text(encoding="utf-8")
    source = source.strip()
    if not source:
        raise SystemExit("입력이 비어 있습니다.")

    if args.dry_run:
        print("── 프롬프트 ─────────────────────────────")
        print(prompt)
        print("\n── 예시(few-shot) ───────────────────────")
        print(f"{len(examples)}건 · 스키마 {args.schema} · 모델 {args.model}")
        print(f"입력 {len(source)}자")
        return 0

    import langextract as lx

    print(f"[1/3] 추출 중… 스키마={args.schema} 모델={args.model} 글자수={len(source)}", file=sys.stderr)
    result = lx.extract(
        text_or_documents=source,
        prompt_description=prompt,
        examples=lx_examples(examples),
        model_id=args.model,
        extraction_passes=args.passes,
        max_char_buffer=args.buffer,
        max_workers=args.workers,
    )
    raw = list(getattr(result, "extractions", []) or [])

    print(f"[2/3] 원문 대조 중… 추출 {len(raw)}건", file=sys.stderr)
    items, dropped = to_items(source, raw, schema, strict=args.strict)

    doc = {
        "schema": args.schema,
        "title": schema["title"],
        "model": args.model,
        "source": args.input,
        "source_chars": len(source),
        "extracted_at": _dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "counts": {"kept": len(items), "dropped": len(dropped)},
        "items": items,
        "dropped": dropped,
    }

    out_dir = pathlib.Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)
    stem = "stdin" if args.input == "-" else pathlib.Path(args.input).stem
    json_path = out_dir / f"{stem}.json"
    jsonl_path = out_dir / f"{stem}.jsonl"
    json_path.write_text(json.dumps(doc, ensure_ascii=False, indent=2), encoding="utf-8")
    with jsonl_path.open("w", encoding="utf-8") as f:
        for it in items:
            f.write(json.dumps(it, ensure_ascii=False) + "\n")

    print(f"[3/3] 저장 완료: {json_path} · {jsonl_path}", file=sys.stderr)
    print(f"남김 {len(items)}건 / 버림 {len(dropped)}건")
    for d in dropped:
        print(f"  버림: [{d['class']}] {d['text'][:40]}… — {d['reason']}")
    return 0


# ───────────────────────────── 자체 점검 ─────────────────────────────

class _FakeExtraction:
    def __init__(self, cls, text, attrs=None, interval=None):
        self.extraction_class = cls
        self.extraction_text = text
        self.attributes = attrs or {}
        self.char_interval = interval


def selftest() -> int:
    """네트워크·API 키 없이 파이프라인 규칙만 검사한다."""
    ok = 0
    print("① 스키마 로드·lint")
    for name in list_schemas():
        schema = load_schema(name)
        assert build_prompt(schema), name
        ok += 1
    print(f"   {ok}개 통과: {', '.join(list_schemas())}")

    print("② 예시의 extraction_text가 예시 원문에 실제로 있는가")
    total = 0
    for name in list_schemas():
        for eg in load_examples(name):
            for e in eg["extractions"]:
                span = find_span(eg["text"], e["text"])
                if span is None:
                    raise AssertionError(f"[{name}] 예시 원문에 없는 인용: {e['text']}")
                total += 1
    print(f"   {total}개 인용 모두 원문에서 확인")

    print("③ 원문 대조: 있는 문장은 살리고, 없는 문장은 버리는가")
    schema = load_schema("appliance-spec")
    eg = load_examples("appliance-spec")[0]
    good = _FakeExtraction("spec", "870L", {"metric": "용량", "value": 870, "unit": "L"})
    fake = _FakeExtraction("spec", "1,200L 대용량", {"metric": "용량", "value": 1200, "unit": "L"})
    items, dropped = to_items(eg["text"], [good, fake], schema, strict=True)
    assert len(items) == 1 and items[0]["text"] == "870L", items
    assert len(dropped) == 1 and "원문에서 찾을 수 없음" in dropped[0]["reason"], dropped
    print("   통과")

    print("④ 공백이 뭉개진 인용도 원문 위치를 찾는가")
    src = "정가 2,490,000원,\n   행사가 1,890,000원입니다."
    span = find_span(src, "정가 2,490,000원, 행사가 1,890,000원입니다")
    assert span is not None, "줄바꿈을 넘는 인용을 못 찾음"
    print(f"   통과 (위치 {span[0]}~{span[1]})")

    print("⑤ 스키마 위반을 잡는가")
    probs = validate_attributes(schema, "price", {"amount_krw": "1,890,000원", "price_type": "할인가"})
    assert any("숫자여야" in p for p in probs), probs
    assert any("허용값" in p for p in probs), probs
    assert any("스키마에 없는 class" in p for p in validate_attributes(schema, "nope", {}))
    print("   통과")

    print("\n자체 점검 완료. 실제 추출은 LANGEXTRACT_API_KEY를 설정하고 --schema/--input으로 실행하세요.")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="비정형 텍스트 → 구조화 JSON (LangExtract)")
    ap.add_argument("--schema", help=f"스키마 이름: {', '.join(list_schemas())}")
    ap.add_argument("--input", help="입력 텍스트 파일 경로 ('-' 는 표준입력)")
    ap.add_argument("--out", default=str(HERE / "out"), help="출력 폴더 (기본 tools/langextract/out)")
    ap.add_argument("--model", default=DEFAULT_MODEL, help=f"모델 ID (기본 {DEFAULT_MODEL})")
    ap.add_argument("--passes", type=int, default=2, help="반복 추출 횟수(재현율↑, 비용↑)")
    ap.add_argument("--buffer", type=int, default=1000, help="한 번에 볼 글자 수")
    ap.add_argument("--workers", type=int, default=8, help="병렬 처리 수")
    ap.add_argument("--strict", action="store_true", help="스키마 위반 항목은 버린다")
    ap.add_argument("--dry-run", action="store_true", help="프롬프트만 확인하고 호출하지 않는다")
    ap.add_argument("--selftest", action="store_true", help="설치 없이 파이프라인 자체 점검")
    args = ap.parse_args()

    if args.selftest:
        return selftest()
    if not args.schema or not args.input:
        ap.error("--schema 와 --input 이 필요합니다 (또는 --selftest)")
    try:
        return run(args)
    except ModuleNotFoundError as exc:
        print(f"langextract가 설치되어 있지 않습니다: {exc}\n  pip install -r requirements.txt", file=sys.stderr)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
