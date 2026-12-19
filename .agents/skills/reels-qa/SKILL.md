---
name: reels-qa
description: 세로형 릴스(1080×1920)를 발행하기 전에 첫 2초·음소거 가독성·한 화면 한 문장·느린 구간·음량·엔딩과 프레임을 ffmpeg와 Python으로 실측하는 체크리스트. Leonxlnx/cinetic(cinetic-studio v3, MIT) 기준을 요약했다. 릴스·모션 인포그래픽을 내보낸 뒤 읽는다.
license: 원문 요약·정리본 (원본: Leonxlnx/cinetic, cinetic-studio v3, MIT)
metadata:
  repo: endnand81/orchestra-lab-office
  origin: Leonxlnx/cinetic (MIT, cinetic-studio v3) 요약
  version: "1.1"
  date: 2026-12-20
---

# reels-qa — 릴스 발행 전 6줄 점검

내보낸 MP4를 그대로 실측한다. 하나라도 X면 이유를 적고 보완한 뒤 다시 잰다.

## 1. 발행 전 6줄

1. **첫 2초** — 주제에만 해당하는 시각 변화가 첫 2초 안에 있는가. 정지 타이틀·빈 도입으로 시작하지 않는다
2. **음소거 + 390px** — 소리를 끄고 390px 폰 폭에서 핵심 메시지가 전달되는가
3. **한 화면 한 문장** — 읽을 문장은 한 화면에 하나(1~5어), 베이스라인은 고정, 휴대폰 크기에서 실제 서체로 읽히는가
4. **느린 구간** — 3초 넘게 커서·느린 노출·장식 루프뿐인 구간이 없는가. 있으면 컷·결과·길이를 조정한다
5. **음량** — 웹 마스터 기준 −15~−14 LUFS integrated, −1 dBTP 이하 (소리가 있는 릴스. 무음 릴스는 오디오 스트림 0건임을 확인·기록)
6. **엔딩·프레임** — 엔딩 1~1.5초 깨끗한 정지, 잔상·깜빡임·꼬리 잘림 0, 디코딩 프레임 수·타임스탬프·색(Rec.709 limited) 확인

## 2. 실측 명령

```bash
# 규격 — 1080×1920 · h264 · yuv420p · 30fps
ffprobe -v error -select_streams v:0 \
  -show_entries stream=codec_name,width,height,r_frame_rate,nb_frames,duration,pix_fmt \
  -of default=nw=1 reel.mp4

# 디코딩 프레임 수 = fps × 길이 (예: 30fps × 18.0초 = 540)
ffprobe -v error -count_frames -select_streams v:0 \
  -show_entries stream=nb_read_frames -of default=nw=1 reel.mp4

# 음량 — Integrated −15~−14 LUFS, True peak ≤ −1 dBTP (오디오가 있을 때)
ffmpeg -hide_banner -nostats -i reel.mp4 -filter_complex ebur128=peak=true -f null -

# 오디오 스트림 확인 (무음 릴스는 0건이어야 한다)
ffprobe -v error -select_streams a -show_entries stream=index,codec_name -of csv=p=0 reel.mp4
```

cinetic-studio의 보조 스크립트가 있으면 함께 쓴다.

```bash
python <cinetic-studio>/scripts/tempo.py reel.mp4 --out pace.json --tail 1.2
python <cinetic-studio>/scripts/review.py reel.mp4 --color-only
```

## 3. 자막 세이프존 (1080×1920)

플랫폼 UI(상단 프로필·하단 캡션·우측 버튼)에 글자가 가리지 않는 안전 영역을 픽셀로 잰다.

| 가장자리 | 기준 |
| --- | --- |
| 위 | 텍스트·카드 top ≥ 130px |
| 오른쪽 | 텍스트·카드 right ≤ 860px (우측 220px 여유) |
| 아래 | 텍스트·카드 bottom ≤ 1646px (하단 274px 여유) |

Pillow·OpenCV로 잉크 바운딩박스를 재거나, 최종 프레임에서 카드 모서리 좌표를 읽어 판정한다.

## 4. 모션형 전환 기준 (2026-12-20 확정)

컷별 정지 슬라이드(예: 4.4초) 대신 다음을 적용해 6줄을 모두 통과시킨다.

1. **원화 레이어 모션** — 배경·일러스트 원화 레이어에 부드러운 줌/패닝(Ken Burns 등)을 적용한다
2. **컷 전환** — 컷 사이에 전환 효과를 넣어 첫 2초 안에 시각 변화를 만들고 3초를 넘는 정지 구간을 없앤다(`tempo.py`로 확인)
3. **텍스트 레이어 고정** — 하단 흰 텍스트 카드와 좌상단 배지는 모션 레이어와 분리해 세이프존(top≥130 / right≤860 / bottom≤1646px) 안에서 흔들리지 않고 또렷하게 읽히게 유지한다
4. **엔딩** — 마지막 1~1.5초는 깔끔한 정지 홀드로 끝낸다

이미 발행한 정지 슬라이드형 릴스는 소급 재작업하지 않는다.

## 5. 보고

검토 보고서에 측정값을 그대로 남긴다. 예) `reels-qa: 1080×1920·h264·30fps·18.0s·540f·오디오 0 · 세이프존 통과 · 4번 X(정지 4.4s · 모션형 전환 필요)`

## 출처

[Leonxlnx/cinetic](https://github.com/Leonxlnx/cinetic)의 `cinetic-studio` v3(MIT) 기준을 요약·재정리했습니다. 원문을 그대로 복사하지 않았습니다.
