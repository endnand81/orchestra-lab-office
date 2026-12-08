# tools/langextract — 비정형 텍스트를 비교 가능한 JSON으로

가전 스펙표, 판촉 안내, 뉴스 기사를 **원문 근거와 함께** 구조화 JSON으로 뽑는 도구입니다.
[google/langextract](https://github.com/google/langextract)를 얇게 감싸서, 이 저장소의 일(가전 상담 자료·판촉 문서·뉴스 요약)에 맞는 스키마 3종을 기본으로 넣었습니다.

## 왜 필요한가

| 지금 | 이 도구를 쓰면 |
| --- | --- |
| 제품 페이지 문장을 눈으로 읽고 비교표를 손으로 만든다 | `spec`·`price`·`promotion` 항목이 JSON으로 떨어져 표가 바로 만들어진다 |
| 판촉 공지에서 기간·조건을 사람이 다시 확인한다 | `period`·`condition`·`caveat`가 분리되어 나온다 |
| 뉴스 요약에서 숫자가 원문과 맞는지 매번 대조한다 | 모든 항목이 **원문 문자 위치(`char_start`~`char_end`)와 함께** 나온다. 원문에 없는 문장은 버려진다 |

핵심은 **환각 차단**입니다. LLM이 뽑은 문장을 원문에서 다시 찾아보고(`find_span`), 못 찾으면 결과에서 버리고 `dropped`에 이유를 남깁니다.

## 설치

```bash
cd tools/langextract
python3 -m venv .venv && source .venv/bin/activate   # 선택
pip install -r requirements.txt
```

Python 3.10 이상이 필요합니다(검증: 3.12, langextract 1.7).

## API 키 — 저장소에 절대 넣지 않습니다

```bash
export LANGEXTRACT_API_KEY="..."     # Gemini 사용 시
```

- 키는 **환경변수**로만 씁니다. `.env`를 쓰면 이 폴더의 `.gitignore`가 막습니다.
- 이 저장소는 **공개**입니다. 키가 한 번 커밋되면 히스토리에 남습니다. 실수로 올렸다면 즉시 키를 폐기하고 재발급하세요.
- 로컬 모델(Ollama)을 쓰면 키가 필요 없습니다: `--model qwen3` 처럼 `--model`만 바꿉니다.

## 쓰는 법

```bash
# 0) 설치 없이 파이프라인만 점검 (스키마 lint · 인용 대조 · 오류 검출)
python3 extract.py --selftest

# 1) 실제 호출 없이 프롬프트·예시 확인 (비용 0)
python3 extract.py --dry-run --schema appliance-spec --input samples/appliance-page.txt

# 2) 추출
python3 extract.py --schema promo-notice --input samples/promo-notice.txt --out out/

# 3) 표준입력으로
cat notice.txt | python3 extract.py --schema promo-notice --input - 
```

| 옵션 | 뜻 | 기본 |
| --- | --- | --- |
| `--schema` | `appliance-spec` · `promo-notice` · `news-summary` | (필수) |
| `--input` | 입력 파일, `-`는 표준입력 | (필수) |
| `--out` | 결과 폴더 | `tools/langextract/out/` |
| `--model` | 모델 ID | `gemini-3.5-flash` |
| `--passes` | 반복 추출 횟수(재현율↑·비용↑) | `2` |
| `--buffer` | 한 번에 보는 글자 수 — 작으면 정확, 크면 빠름 | `1000` |
| `--workers` | 병렬 처리 수 | `8` |
| `--strict` | 스키마 위반 항목도 버림 | 꺼짐 |

모델 ID는 시점에 따라 바뀝니다. 비용을 아끼려면 Flash 계열, 복잡한 표는 Pro 계열을 공식 문서에서 확인해 지정하세요.

## 결과 형식

`out/<입력이름>.json`

```json
{
  "schema": "appliance-spec",
  "model": "gemini-3.5-flash",
  "source": "samples/appliance-page.txt",
  "extracted_at": "2026-12-09T06:20:00+09:00",
  "counts": { "kept": 6, "dropped": 1 },
  "items": [
    {
      "class": "price",
      "text": "매장 판매가 2,690,000원",
      "attributes": { "amount_krw": 2690000, "price_type": "판매가" },
      "char_start": 118, "char_end": 135,
      "grounded": true
    }
  ],
  "dropped": [
    { "class": "spec", "text": "1,200L", "reason": "원문에서 찾을 수 없음(환각 의심)" }
  ]
}
```

`out/<입력이름>.jsonl` — `items` 1건이 1줄. 스프레드시트·DB 적재용.

- `char_start`·`char_end`는 **원문 기준 문자 위치**입니다. 원문에서 그 구간만 잘라 보면 인용이 맞는지 눈으로 확인할 수 있습니다.
- `warnings`가 있으면 스키마와 어긋난 항목입니다(예: 숫자여야 하는데 "2,690,000원" 문자열). `--strict`면 아예 버립니다.

## 스키마 3종

| 스키마 | 뽑는 항목 | 쓰는 곳 |
| --- | --- | --- |
| `appliance-spec` | product · spec · feature · price · promotion · caveat | 제품 페이지, 상담 팜플렛, 비교표 만들기 |
| `promo-notice` | period · target · benefit · condition · channel · caveat | 매장 판촉 공지, 문자, 게시물 |
| `news-summary` | event · actor · number · date · claim | 뉴스 요약 재료, 팩트체크 |

### 새 스키마 추가

1. `schemas/<이름>.json`을 만들고 `name`을 파일명과 같게 합니다.
   ```json
   {
     "name": "my-schema",
     "title": "…",
     "description": "…",
     "instructions": ["…"],
     "extraction_classes": [
       { "class": "field", "description": "…", "attributes": { "value": "number" } }
     ]
   }
   ```
   속성 타입은 `string` · `number` · `boolean` · `A|B|C`(허용값)만 씁니다.
2. `examples/<이름>.json`에 예시 1~3건을 넣습니다. **`text`는 예시 원문에 실제로 들어 있는 문장**이어야 합니다(자체 점검이 확인합니다).
3. `python3 extract.py --selftest`로 검증합니다.

## 지켜야 할 것

- **개인정보·실제 고객 데이터를 저장소에 넣지 않습니다.** `samples/`·`examples/`는 가상 문장만. 실제 문서는 `out/`이나 저장소 밖에서 다룹니다(`out/`은 `.gitignore`에 있습니다).
- `examples/`에 넣은 예시는 **공개**됩니다.
- 추출 결과를 그대로 믿지 않습니다. `char_start`~`char_end`로 원문을 확인하고, 금액·기간은 사람이 마지막으로 봅니다.
- 긴 문서는 청크·병렬 처리로 나뉘어 처리되므로, 같은 문장이 두 번 나올 수 있습니다. 집계 전에 중복을 제거하세요.

## 문제가 생기면

| 증상 | 원인·해결 |
| --- | --- |
| `ModuleNotFoundError: langextract` | `pip install -r requirements.txt` |
| 401/403 | `LANGEXTRACT_API_KEY` 미설정 또는 폐기된 키 |
| 결과가 거의 다 `dropped` | `--buffer`를 키우거나 `--passes`를 늘림. 원문 인코딩(UTF-8) 확인 |
| 속성 타입 경고가 많음 | 모델이 "2,690,000원"처럼 단위를 붙여 반환. 스키마를 `string`으로 바꾸거나 `instructions`에 "숫자만"을 명시 |
