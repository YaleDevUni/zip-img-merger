# ZIP Image Merger

A desktop app that merges multiple ZIP files (containing images) into a single ZIP, sorted by the number in each filename.

**한국어 설명은 아래에 있습니다.**

---

## Features

- **Drag & drop** a folder or type an absolute path to scan for ZIP files
- **Auto sort** by trailing number in filename (e.g. `vol_001.zip`, `vol_002.zip`)
  - Falls back to any number found in the filename
  - Falls back to file modification date if no numbers exist
- **Sequential renumbering** — files across all ZIPs are renumbered `00001`, `00002`, … with no gaps
- **Internal order preserved** — files inside each ZIP keep their original order
- **Thumbnail preview** of the first image in each ZIP (adjustable size: 50 / 80 / 120 / 200 px)
- **Drag to reorder** ZIP files before merging
- **Remove individual ZIPs** from the list without deleting them from disk
- **Configurable options**
  - Output folder path (drag & drop supported)
  - Output filename (auto-derived from first ZIP, fully editable)
  - Delete original ZIPs after merging (checked by default)

## Tech Stack

| | |
|---|---|
| Runtime | [Electron](https://www.electronjs.org/) v31 |
| UI | React 18 + TypeScript |
| ZIP processing | [JSZip](https://stuk.github.io/jszip/) |
| Build | Vite + vite-plugin-electron |
| Packaging | electron-builder |

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install & Run (Development)

```bash
git clone https://github.com/yeilpark/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev
```

### Build macOS App

```bash
npm run dist
# Output: release/ZIP Image Merger-1.0.0-arm64.dmg
```

> **Note:** The app is not code-signed. On first launch macOS may show a security warning.
> Go to **System Settings → Privacy & Security** and click **Open Anyway**,
> or run: `xattr -cr "/Applications/ZIP Image Merger.app"`

## How It Works

1. Drop a folder containing ZIP files
2. The app scans and sorts them by the trailing number in each filename
3. Preview the sorted list — drag rows to reorder, click × to remove
4. Set output path and filename in the options bar
5. Click **Merge** — files inside each ZIP are renumbered sequentially and packed into one output ZIP

---

---

# ZIP Image Merger (한국어)

여러 ZIP 파일(이미지 포함)을 파일명의 숫자 순서대로 하나의 ZIP으로 병합하는 데스크탑 앱입니다.

## 기능

- 폴더 **드래그&드롭** 또는 절대경로 직접 입력으로 ZIP 파일 스캔
- **자동 정렬** — 파일명 끝 숫자 기준 (예: `vol_001.zip`, `vol_002.zip`)
  - 끝 숫자 없으면 파일명 안의 숫자로 정렬
  - 숫자가 전혀 없으면 수정일 순 정렬
- **연속 번호 부여** — 모든 ZIP의 파일을 `00001`, `00002`, … 순으로 번호 재부여 (빈 번호 없음)
- **내부 순서 유지** — 각 ZIP 내 파일의 원래 순서 보존
- **썸네일 미리보기** — 각 ZIP의 첫 번째 이미지 표시 (50 / 80 / 120 / 200 px 조절 가능)
- **드래그로 순서 변경** — 병합 전 ZIP 순서를 직접 조정
- **개별 제거** — 목록에서 특정 ZIP을 제외 (실제 파일 삭제 아님)
- **옵션 설정**
  - 아웃풋 폴더 경로 (드래그&드롭 지원)
  - 아웃풋 파일명 (첫 번째 ZIP 이름 기반 자동 설정, 직접 수정 가능)
  - 병합 후 원본 ZIP 삭제 여부 (기본 체크)

## 기술 스택

| | |
|---|---|
| 런타임 | [Electron](https://www.electronjs.org/) v31 |
| UI | React 18 + TypeScript |
| ZIP 처리 | [JSZip](https://stuk.github.io/jszip/) |
| 빌드 | Vite + vite-plugin-electron |
| 패키징 | electron-builder |

## 시작하기

### 사전 요구사항

- Node.js 18 이상
- npm

### 설치 및 실행 (개발 모드)

```bash
git clone https://github.com/yeilpark/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev
```

> **참고:** `ELECTRON_RUN_AS_NODE` 환경변수가 설정된 경우 `npm run dev`가 자동으로 해제합니다.

### macOS 앱 빌드

```bash
npm run dist
# 결과물: release/ZIP Image Merger-1.0.0-arm64.dmg
```

> **코드 서명 없음 주의:** 처음 실행 시 macOS 보안 경고가 뜰 수 있습니다.
> **시스템 설정 → 개인정보 보호 및 보안**에서 **그래도 열기** 클릭,
> 또는 터미널에서 `xattr -cr "/Applications/ZIP Image Merger.app"` 실행

## 동작 방식

1. ZIP 파일이 있는 폴더를 드롭
2. 앱이 파일명 끝 숫자를 파싱해 정렬된 목록 표시
3. 목록에서 드래그로 순서 변경, × 버튼으로 개별 제거
4. 옵션에서 저장 경로와 파일명 설정
5. **병합하기** 클릭 → 각 ZIP의 파일이 순서대로 번호 부여되어 하나의 ZIP으로 출력

## 라이선스

MIT
