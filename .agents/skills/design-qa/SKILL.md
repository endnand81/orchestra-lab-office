---
name: design-qa
description: HTML 화면(오피스 대시보드·미니앱·본문 템플릿)을 고치거나 배포하기 전에 디자인 안티패턴과 접근성 대비를 기계적으로 점검하는 체크리스트. pbakaus/impeccable 탐지기 규칙(63개)에서 자주 걸리는 것과 이 저장소의 화면 기준을 요약했다. HTML·CSS를 고치거나 발행하기 전에 읽는다.
license: 원문 요약·정리본 (원본: pbakaus/impeccable Apache-2.0)
metadata:
  repo: endnand81/orchestra-lab-office
  origin: pbakaus/impeccable (Apache-2.0, engine 0.1.51, 63 rules) 요약
  version: "1.0"
  date: 2026-12-20
---

# design-qa — HTML 디자인 QA 발행 전 점검

기계가 잡는 결함(대비·강조 테두리와 둥근 모서리·활자 단계)을 발행 전에 먼저 걸러 낸다. 눈으로 보는 390px 검수는 그대로 한다.

## 0. 우선순위

1. 이 저장소의 `DESIGN.md`와 화면 기준(390px, 가로 스크롤 0, 터치 44px, 글씨 최소 10px)이 먼저다.
2. 탐지기 지적은 고치거나, 고치지 않을 사유를 남긴다.
3. 탐지기 0건은 품질 보증이 아니다. 렌더된 화면을 크기별로 확인한다.

## 1. 탐지기 실행

Node가 있으면 `npx impeccable detect`, 없으면 릴리스의 정적 엔진 바이너리를 직접 쓴다.

```bash
npx impeccable detect --json --no-config index.html   # 파일 1개
npx impeccable detect --json src/                     # 폴더
```

- `--json` 결과가 빈 배열 `[]` 이면 0건이다. 종료 코드 2는 findings 있음이다.
- `--no-config` 는 프로젝트 설정과 인라인 예외를 무시한다.
- URL·렌더 페이지 스캔은 Chrome/Edge가 필요하다. HTML 파일 스캔은 브라우저 없이 동작한다.

## 2. 자주 걸리는 3종과 고치는 법

| 규칙 | 무엇을 잡나 | 고치는 법 |
| --- | --- | --- |
| `border-accent-on-rounded` | 두꺼운 강조 테두리(상단 3px 룰·왼쪽 컬러바) + 둥근 모서리 | 둥근 모서리를 0으로. 상단 룰 카드는 `border-radius: 0` (2px도 걸린다) |
| `low-contrast` | WCAG AA 4.5:1 미만 글자 색 | 4.5:1 이상으로. 흰 바탕 회색 `#94a3b8`(2.56:1) → `#64748b`(4.76:1) 이상, `#eef1f5` 위 `#64748b`(4.2:1) → `#475569`(6.69:1) |
| `flat-type-hierarchy` | 본문–h3–h2 단계가 1.25배 미만 | 한 단계를 1.25배 이상으로. 예: h2 22px · h3 17px · 본문 14~16px |

## 3. 이 저장소 화면의 기준

- `DESIGN.md`의 `:root` 토큰 밖 색을 만들지 않는다.
- 본문 대비 4.5:1 이상. 10px 캡션은 `DESIGN.md`에 적힌 허용 조합에서만 쓴다.
- 상단 3px 룰·왼쪽 4px 컬러바가 있는 카드는 `border-radius: 0`.
- `verify/`에 390·768·1440px 스크린샷을 남긴다.

## 4. 허용 목록

규칙을 끄거나 값을 허용하려면 사유를 반드시 적는다.

```html
<!-- impeccable-disable low-contrast: 장식용 배경 위 캡션, 대체 텍스트 제공 -->
```

`npx impeccable ignores add-value <rule> <value> --reason "..."` 로 프로젝트 단위 허용도 한다. 사유 없는 예외는 다음 결함을 가린다.

## 5. 보고

검토 보고서에 `design-qa: findings 0`(또는 남은 findings 수와 사유)을 한 줄로 남긴다.

## 출처

[pbakaus/impeccable](https://github.com/pbakaus/impeccable)(Apache-2.0, engine 0.1.51) 탐지기 규칙을 요약·재정리했습니다. 원문을 그대로 복사하지 않았습니다.
