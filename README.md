# MEDE AI · 스마트 매장 모니터링(HTML 시연판)

> **바로 보기 (GitHub Pages):** https://yumso3-sudo.github.io/mede-ai-demo/

이 저장소는 **MEDE AI · 스마트 매장 모니터링** 시스템을 별도의 GPU 서버나 카메라 연결 없이 브라우저에서 바로 체험할 수 있도록 구성한 **예시 HTML 전용 저장소(형태 1)**입니다.

- 전체 서버 소스코드(WSL2 YOLO 서버, Canon EOS 70D Windows C# 브리지, Body Guard, 3D 매장 레이아웃 백엔드, systemd/nginx 설정)와 **모든 AI 모델 가중치 파일(13종 — 평면도 전체 51종 YOLO26s V2 포함 + Release 대용량 모델)**은 별도 비공개 저장소 [`yumso3-sudo/mede-ai-full`](https://github.com/yumso3-sudo/mede-ai-full)에 보관되어 있습니다.

---

## 포함된 HTML 시연 화면

| 화면 | 경로 | 설명 |
|---|---|---|
| **메인 시연 포털** | [`index.html`](./index.html) | 시스템 개요, 아키텍처, 전체 AI 모델 목록 및 데모 바로가기 |
| **실시간 매대 서버 UI (`/`)** | [`server/index.html`](./server/index.html) | 실제 운영 서버와 1:1 동일한 화면: 67종 상품별 진열 잔량(%) 평면도·검색/필터, 라이브뷰+촬영 사진, 보충 알림 기준·알림음 테스트, Body Guard 신체 감지 차단 시연, 기존 감지내역 모달 |
| **3D 매장 배치 & 카메라 FOV (`/twin/`)** | [`twin/index.html`](./twin/index.html) | Three.js 기반 3D/2D 매장 배치, **흰색 기둥(클릭 차단)**, 상품 팝업(**상품명·이미지·매대 모형 로컬 저장**), 천장 카메라 17대(+2.0m) 화각 및 카메라 실시간 스캔 팝업 |
| **YOLO 학습 스튜디오 (`/train`)** | [`train/index.html`](./train/index.html) | 사진 위 드래그 바운딩 박스 라벨링, 자동 박스 따기, 51종/7종/YOLOE 3종 모델 전환, 로컬 사진 업로드, RTX 4060 GPU 학습 진행 시연 |
| **실제 YOLO26s 추론 검사기** | [`demos/produce-check.html`](./demos/produce-check.html) | RTX 4060 커스텀 학습 모델의 실제 추론 결과 4건 내장 (품목별 토글) |
| **3D 매대 모형 뷰어** | [`twin/models.html`](./twin/models.html) | Three.js 기반 매대 집기 3D 회전, 치수선 및 참고 사진 뷰어 |
| **ONNX 한 장 분석 리포트** | [`demos/mede-one-analysis.html`](./demos/mede-one-analysis.html) | Grounding DINO Tiny + FastSAM-s 정지 사진 분석 보고서 |
| **초기 1안·2안 프로토타입** | [`demos/mede-plan-1-count.html`](./demos/mede-plan-1-count.html), [`demos/mede-plan-2-vacancy.html`](./demos/mede-plan-2-vacancy.html) | 1안(AI 수량) / 2안(AI 빈자리 면적) UX 비교 프로토타입 |

---

## 프로젝트에 사용된 전체 AI 모델 & 도구 목록

| # | AI 이름 / 모델명 | 역할 및 인식 클래스 | 파일명 & 크기 (`mede-ai-full`) | 엔진 / 라이선스 |
|---|---|---|---|---|
| 1 | **YOLO26s (Base)** | COCO 80종 기본 검출기, 파인튜닝 베이스, Body Guard 전신(사람) 1차 감지 | `yolo26s.pt` (19.48 MB) | Ultralytics 8.4 / PyTorch 2.16 (AGPL-3.0) |
| 2 | **YOLOE-26s-seg** | 오픈-보캐뷸러리 제로샷 상품 검출·분할 + 손·머리·팔다리 2차 감지 | `yoloe-26s-seg.pt` (29.63 MB) | Ultralytics YOLOE (AGPL-3.0) |
| 3 | **MobileCLIP2-B** | `YOLOE-26s-seg` 텍스트 프롬프트 임베딩 TorchScript 인코더 | `mobileclip2_b.ts` (242.04 MB, Release) | Apple MobileCLIP2 (Apple Sample Code License) |
| 4 | **Custom YOLO26s (`mede-floorplan-51-v2`)** | 평면도 전체 43종 + 확장 8종 **총 51종 농산물** 통합 인식 (Precision 71.3%, mAP50 41.8%) | `models/floorplan_all/best.pt` (19.45 MB) | Ultralytics YOLO26s Fine-tuned |
| 5 | **Custom YOLO26s (`mede-produce-03`)** | 실운영 농산물 7종 (`알배기`, `콜라비`, `레몬`, `자몽`, `라임`, `망포장 과일`, `메로골드자몽`) | `models/custom/best.pt` (19.40 MB) | Ultralytics YOLO26s Fine-tuned |
| 6 | **Custom YOLO26s (`baglabels`)** | 봉지 라벨 검출 (`가지 봉지 라벨`) + OpenCV 5.1 SIFT 정합 | `models/baglabels/labels.pt` (19.36 MB) | Ultralytics YOLO26s Fine-tuned + OpenCV |
| 7 | **Custom YOLO26s (`mixed01/mixed`)** | 혼합 매대 6종 (`알배추`, `콜라비`, `파란 라벨 고추`, `빨간 라벨 고추`, `주황 라벨 봉지`, `상자 콜라비`) | `models/mixed01/mixed.pt` (19.39 MB) | Ultralytics YOLO26s Fine-tuned |
| 8 | **Custom YOLO26s (`mixed01/side`)** | 측면 매대 3종 (`가지 봉지`, `잎채소 봉지`, `마늘망 추정`) | `models/mixed01/side.pt` (19.37 MB) | Ultralytics YOLO26s Fine-tuned |
| 9 | **Custom YOLO26s (`body_guard_01`)** | 프라이버시 신체 일부(`body_part`) 3차 전용 감지 및 메모리 단계 차단 | `body_guard_01/weights/best.pt` (19.37 MB) | Ultralytics YOLO26s Fine-tuned |
| 10 | **Grounding DINO Tiny (ONNX)** | 텍스트 프롬프트 기반 상품 검출 (+ BERT WordPiece `vocab.txt`) | `grounding-dino-tiny.onnx` (685.46 MB, Release) + `vocab.txt` (0.22 MB) | ONNX Runtime 1.23.2 (Apache-2.0) |
| 11 | **FastSAM-s (ONNX)** | 상품 윤곽 세그멘테이션 및 매대 빈자리(결품) 면적 비율 추정 | `FastSAM-s.onnx` (45.06 MB, Release) | ONNX Runtime 1.23.2 (GPL-3.0 / AGPL-3.0) |
| 12 | **Pilot YOLO26s (`pilot_veg_01`)** | 1차 채소 파일럿 (`알배기`, `콜라비`) | `pilots/pilot_veg_01_best.pt` (19.38 MB) | Ultralytics YOLO26s Fine-tuned |
| 13 | **Pilot YOLO26s (`pilot_citrus_01`)** | 2차 감귤·채소 파일럿 (`알배기`, `콜라비`, `레몬`, `자몽`, `라임`, `망포장 과일`) | `pilots/pilot_citrus_01_best.pt` (19.40 MB) | Ultralytics YOLO26s Fine-tuned |
| 14 | **Google Antigravity (Gemini)** | 시스템 설계·구축, WSL2/폐쇄 Wi-Fi 네트워크, Canon 70D C# 브리지, YOLO 파이프라인, 3D 매장 레이아웃 및 배포 | AI 개발 에이전트 | Google DeepMind / Antigravity |

---

## 프라이버시 & 오픈소스 라이선스 고지

- **프라이버시 검증:** 이 공개 데모 저장소에 포함된 모든 샘플 매대 이미지는 자체 `mede-body-guard` 신체 감지 모델 검증(`CLEAR`)을 통과한 순수 농산물 매대 이미지로만 구성되어 있으며 사람/얼굴/신체 이미지는 일절 포함되지 않았습니다.
- **라이선스:**
  - `Three.js` (3D 매장 레이아웃): MIT License ([`twin/THREE-LICENSE.txt`](./twin/THREE-LICENSE.txt))
  - `Ultralytics YOLO26s / YOLOE-26s-seg`: AGPL-3.0
  - `Grounding DINO Tiny (ONNX)`: Apache-2.0
  - `FastSAM-s (ONNX)`: GPL-3.0 (ONNX 내부 메타데이터 AGPL-3.0)
  - `MobileCLIP2-B`: Apple Sample Code License
