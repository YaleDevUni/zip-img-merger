# ZIP Image Merger — Electron branch (archived)

> [!CAUTION]
> **This branch exists only to preserve the Electron desktop build.** It is frozen at the point where
> the desktop app was deprecated and receives no further work — no features, no fixes.
>
> **Active development is on [`master`](https://github.com/YaleDevUni/zip-img-merger/tree/master),
> which is web-only.** Use the web app: **[zip-img-merger →](https://yaledevuni.github.io/zip-img-merger/)**
>
> Anything the web app gained after this point — merging ZIPs gathered from several different folders,
> picking individual ZIP files — is not here. This branch still scans one folder at a time.
>
> ---
>
> **이 브랜치는 Electron 데스크탑 빌드를 보존하기 위해서만 존재합니다.** 데스크탑 앱이 deprecated된
> 시점에 동결되었고, 기능 추가도 수정도 더 이상 없습니다.
>
> **실제 개발은 웹 전용인 [`master`](https://github.com/YaleDevUni/zip-img-merger/tree/master)에서
> 이어집니다.** 웹 앱을 사용하세요: **[zip-img-merger 열기 →](https://yaledevuni.github.io/zip-img-merger/)**
>
> 이 시점 이후 웹 앱에 추가된 기능(여러 폴더에 흩어진 ZIP 병합, ZIP 개별 선택)은 여기 없습니다.
> 이 브랜치는 여전히 폴더 하나만 스캔합니다.

---

Merges multiple ZIP files (containing images) into a single ZIP, sorted by the number in each filename.

**한국어 설명은 아래에 있습니다.**

---

## ▶ Use it in your browser

### **[zip-img-merger →](https://yaledevuni.github.io/zip-img-merger/)**

Nothing is uploaded anywhere. Your files are read and written directly on your own disk through the
[File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API); there is no
server and no network traffic. The page is a static bundle.

> [!IMPORTANT]
> Requires a **Chromium-based browser** — Chrome, Edge, or Opera.
> Safari and Firefox do not implement the directory picker this app needs, and will show a notice
> instead of the app. On those browsers, use the [desktop app](#download--install-macos).

The interface is available in **English and Korean**, auto-selected from your browser language and
switchable at the top right.

## Features

- **Build the list from anywhere** (web) — drag & drop folders *and* individual `.zip` files, mixed and
  several at once, or pick ZIP files through the file picker. Every add appends to the list instead of
  replacing it, so a single merge can pull ZIPs out of **different folders**. Rows show where each ZIP
  came from once more than one source is involved. (Desktop app: one folder at a time — deprecated.)
- **Duplicates are skipped**, compared by actual file identity — two different folders may each hold a
  `vol_1.zip` and both are kept
- **Auto sort** by trailing number in filename (e.g. `vol_001.zip`, `vol_002.zip`), on the list as a
  whole — including ZIPs gathered from different folders — via the *Auto-sort* button
  - Falls back to any number found in the filename
  - Falls back to file modification date if no numbers exist
- **Sequential renumbering** — files across all ZIPs are renumbered `00001`, `00002`, … with no gaps
- **Page order preserved** — files inside each ZIP are sorted by filename using a natural (numeric-aware) sort, so `2.jpg` comes before `10.jpg`
- **OS metadata ignored** — AppleDouble resource forks (`._page.jpg`, and `._archive.zip` at the folder level), `__MACOSX/`, `.DS_Store`, `Thumbs.db`, and `desktop.ini` are excluded from the ZIP list, page counts, thumbnails, and the merge
- **Streaming output** — the merged ZIP is written to disk one entry at a time, so peak memory stays around the size of a single source ZIP rather than the whole merge
- **Unreadable ZIPs are reported**, never silently dropped
- **Overwrite protection** — merging refuses to run if the output file would overwrite one of the source ZIPs
- **Thumbnail preview** of the first image in each ZIP (adjustable size: 50 / 80 / 120 / 200 px)
- **Drag to reorder** ZIP files before merging
- **Remove individual ZIPs** from the list, or clear the list, without deleting anything from disk
- **Configurable options**
  - Output folder path (drag & drop supported)
  - Output filename (auto-derived from first ZIP, fully editable)
  - Clear out the original ZIPs after merging — **off by default**, and turning it on requires confirming a warning dialog. The desktop app moves them to the **Trash** (`shell.trashItem`), so a bad merge is recoverable. The web version can only delete them permanently — browsers have no Trash API — and the dialog says so explicitly. Either way, originals are only touched after the merged file is fully written

## Download & Install (macOS)

Grab the latest `.dmg` from the [Releases page](https://github.com/YaleDevUni/zip-img-merger/releases),
open it, and drag **ZIP Image Merger** into your Applications folder.

Requires **Apple Silicon** (M1 or later). The release build is arm64-only.

### First launch: the security warning is expected

This app is **not notarized by Apple** — notarization requires a paid Apple Developer Program
membership ($99/year), which this project does not have. So on first launch macOS shows:

> **"Apple could not verify "ZIP Image Merger" is free of malware that may harm your Mac
> or compromise your privacy."**

> [!WARNING]
> The default button in this dialog is **Move to Trash**, which **deletes the app**.
> Click **Done** instead.

To allow the app, pick either method:

**Option 1 — System Settings** (no Terminal needed)

1. Try to open the app once and click **Done** on the warning
2. Open **System Settings → Privacy & Security**
3. Scroll to the **Security** section — you'll see *"ZIP Image Merger" was blocked…*
4. Click **Open Anyway**, then confirm with Touch ID or your password

**Option 2 — Terminal** (one command, no dialogs afterwards)

```bash
xattr -dr com.apple.quarantine "/Applications/ZIP Image Merger.app"
```

> **Note:** On macOS 15 and later, the old **right-click → Open** trick no longer bypasses this
> warning. Use one of the two methods above.

If you'd rather not trust a pre-built binary, [build it yourself](#build-macos-app) — a local build
is ad-hoc signed automatically and launches with no warning at all.

## Tech Stack

| | |
|---|---|
| UI (shared) | React 18 + TypeScript |
| Desktop runtime | [Electron](https://www.electronjs.org/) v31 |
| Web runtime | [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API) |
| ZIP — desktop | [JSZip](https://stuk.github.io/jszip/) (read) + [yazl](https://github.com/thejoshwolfe/yazl) (streaming write) |
| ZIP — web | [zip.js](https://gildas-lormeau.github.io/zip.js/) (streaming read + write) |
| Build | Vite (+ vite-plugin-electron for desktop) |
| Tests | Vitest |
| Packaging | electron-builder / GitHub Pages |

The React UI is shared by both targets. Everything platform-specific sits behind one interface
(`PlatformAPI` in [src/platform/types.ts](src/platform/types.ts)), with an
[Electron adapter](src/platform/electron.ts) and a [web adapter](src/platform/web.ts);
[src/platform/index.ts](src/platform/index.ts) picks one at runtime by checking whether the
preload script injected `electronAPI`. Sorting and filename rules live in
[src/lib/sort.ts](src/lib/sort.ts) so both adapters behave identically.

Where the two genuinely differ, the interface exposes a capability flag rather than letting the
UI test for a platform by name:

| Flag | Desktop | Web | Why |
|---|---|---|---|
| `supportsPathInput` | ✅ | ❌ | Browsers never expose real filesystem paths |
| `deletesToTrash` | ✅ | ❌ | `shell.trashItem` has no File System Access API equivalent |
| `supportsFilePick` | ❌ | ✅ | Picking individual ZIPs and mixing folders is web-only (the desktop adapter is deprecated and stays folder-at-a-time) |

The web adapter keeps a **handle per ZIP** rather than one source folder, which is what lets a single
merge span several folders: `ZipFileInfo.path` is an opaque token into that registry, and identity
(duplicates, and the refusal to overwrite a source ZIP) is decided with `isSameEntry`, not by filename.

The UI reads those flags to decide what to render and which warning to show, so adding a third
target would not require touching the components.

## Getting Started

### Prerequisites

- Node.js 18+
- npm

### Install & Run (Development)

```bash
git clone https://github.com/YaleDevUni/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev       # desktop (Electron)
npm run dev:web   # browser only
```

| Script | What it does |
|---|---|
| `npm run dev` | Electron app with hot reload |
| `npm run dev:web` | Web version on a local dev server |
| `npm run build:web` | Static bundle into `dist-web/` |
| `npm run dist` | Packaged, ad-hoc signed macOS `.dmg` |
| `npm test` | Vitest suite |
| `npm run typecheck` | `tsc --noEmit` across app, adapters, and tests |

### Tests

```bash
npm test
```

### Build macOS App

```bash
npm run dist
# Output: release/ZIP Image Merger-1.0.0-arm64.dmg
```

#### Code signing

The build **ad-hoc signs** the app ([scripts/afterPack.cjs](scripts/afterPack.cjs)). This is required, not optional:
electron-builder skips macOS signing when it finds no valid *Developer ID Application* certificate,
and an app with no valid signature is blocked on macOS 15+/26 with
*"Apple could not verify … is free of malware"* — whose default button is **Move to Trash**,
so the app gets deleted.

An ad-hoc signature has no certificate and never expires, but it also carries no identity, so it
cannot satisfy Gatekeeper's notarization policy. Practically:

- **Built locally** → no quarantine flag, launches with no warning
- **Downloaded from Releases** → macOS attaches a quarantine flag, and the user has to allow it once
  (see [Download & Install](#download--install-macos))

To remove that friction entirely, the app has to be notarized:

1. Join the Apple Developer Program and issue a *Developer ID Application* certificate
2. Set `mac.identity` in `package.json` to that certificate name (replacing `null`) —
   the afterPack hook detects this and skips ad-hoc signing so it can't clobber the real signature
3. Notarize with `notarytool`, then staple the ticket to the DMG

The entitlements in [build/entitlements.mac.plist](build/entitlements.mac.plist) (JIT, unsigned executable
memory, library validation) are what Electron needs under the Hardened Runtime, and are already the
correct base for notarization.

## How It Works

1. Drop folders and/or `.zip` files onto the app — or use **Add folder** / **Add ZIP files**. Repeat as
   often as you like; each add appends, so the list can span several folders
2. The app scans each new batch and sorts it by the trailing number in each filename. **Auto-sort**
   re-sorts the whole list at once
3. Preview the sorted list — drag rows to reorder, click × to remove
4. Set output folder and filename in the options bar
5. Click **Merge** — files inside each ZIP are renumbered sequentially and packed into one output ZIP

---

---

# ZIP Image Merger (한국어)

여러 ZIP 파일(이미지 포함)을 파일명의 숫자 순서대로 하나의 ZIP으로 병합합니다.

> [!NOTE]
> **웹 앱이 기준 버전입니다.** Electron 데스크탑 빌드는 **deprecated** 상태로, 빌드와 실행은 되지만
> 새 기능은 더 이상 들어가지 않습니다. 특히 **서로 다른 폴더의 ZIP을 모아 담거나 ZIP 파일을 개별로
> 고르는 기능은 웹 전용**이며, 데스크탑 앱은 여전히 폴더 하나만 스캔합니다.

## ▶ 브라우저에서 바로 사용

### **[zip-img-merger 열기 →](https://yaledevuni.github.io/zip-img-merger/)**

파일은 어디에도 업로드되지 않습니다.
[File System Access API](https://developer.mozilla.org/ko/docs/Web/API/File_System_API)로 내 디스크에서 직접 읽고 쓰며,
서버도 네트워크 전송도 없습니다. 페이지 자체가 정적 번들입니다.

> [!IMPORTANT]
> **Chromium 기반 브라우저**(Chrome, Edge, Opera)가 필요합니다.
> Safari와 Firefox는 이 앱이 쓰는 폴더 선택 API를 지원하지 않아, 앱 대신 안내 화면이 표시됩니다.
> 해당 브라우저에서는 [데스크탑 앱](#다운로드-및-설치-macos)을 사용하세요.

인터페이스는 **한국어와 영어**를 지원하며, 브라우저 언어에 따라 자동 선택되고 우측 상단에서 바꿀 수 있습니다.

## 기능

- **어디서든 목록에 담기** (웹) — 폴더와 `.zip` 파일을 섞어서, 여러 개를 한 번에 **드래그&드롭**하거나
  파일 선택기로 ZIP만 골라 담을 수 있습니다. 담을 때마다 기존 목록을 지우지 않고 뒤에 붙이므로
  **서로 다른 폴더에 흩어진 ZIP도 한 번에 병합**할 수 있습니다. 출처가 둘 이상이면 각 줄에 어느
  폴더에서 왔는지 표시됩니다. (데스크탑 앱은 폴더 하나만 — deprecated)
- **중복 자동 제외** — 파일명이 아니라 실제 파일 자체로 비교하므로, 다른 폴더에 있는 동명의
  `vol_1.zip`은 둘 다 담깁니다
- **자동 정렬** — 파일명 끝 숫자 기준 (예: `vol_001.zip`, `vol_002.zip`). *자동 정렬* 버튼으로
  여러 폴더에서 모은 목록 전체를 다시 세울 수 있습니다
  - 끝 숫자 없으면 파일명 안의 숫자로 정렬
  - 숫자가 전혀 없으면 수정일 순 정렬
- **연속 번호 부여** — 모든 ZIP의 파일을 `00001`, `00002`, … 순으로 번호 재부여 (빈 번호 없음)
- **페이지 순서 유지** — 각 ZIP 내부 파일을 숫자를 인식하는 자연 정렬로 배열 (`2.jpg`가 `10.jpg`보다 앞)
- **OS 메타데이터 무시** — macOS 리소스 포크(`._페이지.jpg`, 폴더 단위의 `._아카이브.zip`), `__MACOSX/`, `.DS_Store`, `Thumbs.db`, `desktop.ini`는 ZIP 목록·페이지 수·썸네일·병합에서 모두 제외
- **스트리밍 출력** — 결과 ZIP을 한 항목씩 디스크에 기록해, 최대 메모리 사용량이 전체 병합 크기가 아니라 소스 ZIP 하나 수준으로 유지됨
- **읽을 수 없는 ZIP 표시** — 조용히 건너뛰지 않고 목록으로 알림
- **덮어쓰기 방지** — 아웃풋 파일이 원본 ZIP과 겹치면 병합을 거부
- **썸네일 미리보기** — 각 ZIP의 첫 번째 이미지 표시 (50 / 80 / 120 / 200 px 조절 가능)
- **드래그로 순서 변경** — 병합 전 ZIP 순서를 직접 조정
- **개별 제거 / 목록 비우기** — 목록에서만 빼며 실제 파일은 그대로 둠
- **옵션 설정**
  - 아웃풋 폴더 경로 (드래그&드롭 지원)
  - 아웃풋 파일명 (첫 번째 ZIP 이름 기반 자동 설정, 직접 수정 가능)
  - 병합 후 원본 ZIP 정리 — **기본 해제**이며, 켜려면 경고 창에서 확인해야 함. 데스크탑 앱은 **휴지통으로 이동**(`shell.trashItem`)하므로 잘못돼도 되돌릴 수 있음. 웹 버전은 브라우저에 휴지통 API가 없어 영구 삭제만 가능하며, 경고 창이 이를 명시함. 어느 쪽이든 결과물이 완전히 기록된 뒤에만 원본을 건드림

## 다운로드 및 설치 (macOS)

[Releases 페이지](https://github.com/YaleDevUni/zip-img-merger/releases)에서 최신 `.dmg`를 받아 열고,
**ZIP Image Merger**를 응용 프로그램 폴더로 드래그하세요.

**Apple Silicon(M1 이상)** 전용입니다. 배포 빌드는 arm64만 지원합니다.

### 첫 실행 시 나오는 보안 경고는 정상입니다

이 앱은 **Apple 공증(notarization)을 받지 않았습니다.** 공증에는 연 $99의 Apple Developer Program
멤버십이 필요한데, 이 프로젝트는 가입돼 있지 않습니다. 그래서 처음 실행하면 이런 창이 뜹니다:

> **"Apple이 'ZIP Image Merger'에 Mac에 손상을 입히거나 개인정보를 침해할 수 있는
> 악성 코드가 없음을 확인할 수 없습니다."**

> [!WARNING]
> 이 창의 기본 버튼은 **휴지통으로 이동**이며, 누르면 **앱이 삭제됩니다.**
> 대신 **완료**를 누르세요.

실행을 허용하는 방법은 두 가지입니다.

**방법 1 — 시스템 설정** (터미널 불필요)

1. 앱을 한 번 실행해 보고, 경고창에서 **완료** 클릭
2. **시스템 설정 → 개인정보 보호 및 보안** 열기
3. **보안** 항목까지 스크롤하면 *"ZIP Image Merger"이(가) 차단되었습니다…* 문구가 보입니다
4. **확인 없이 열기** 클릭 후 Touch ID 또는 암호로 확인

**방법 2 — 터미널** (명령 한 줄이면 이후 경고 없음)

```bash
xattr -dr com.apple.quarantine "/Applications/ZIP Image Merger.app"
```

> **참고:** macOS 15부터는 기존의 **우클릭 → 열기** 우회가 더 이상 통하지 않습니다.
> 위 두 가지 방법 중 하나를 사용하세요.

미리 빌드된 바이너리를 쓰기 꺼려진다면 [직접 빌드](#macos-앱-빌드)하셔도 됩니다.
로컬 빌드는 ad-hoc 서명이 자동 적용되어 경고 없이 바로 실행됩니다.

## 기술 스택

| | |
|---|---|
| UI (공통) | React 18 + TypeScript |
| 데스크탑 런타임 | [Electron](https://www.electronjs.org/) v31 |
| 웹 런타임 | [File System Access API](https://developer.mozilla.org/ko/docs/Web/API/File_System_API) |
| ZIP — 데스크탑 | [JSZip](https://stuk.github.io/jszip/) (읽기) + [yazl](https://github.com/thejoshwolfe/yazl) (스트리밍 쓰기) |
| ZIP — 웹 | [zip.js](https://gildas-lormeau.github.io/zip.js/) (스트리밍 읽기·쓰기) |
| 빌드 | Vite (데스크탑은 vite-plugin-electron 추가) |
| 테스트 | Vitest |
| 패키징 | electron-builder / GitHub Pages |

React UI는 두 타깃이 공유합니다. 플랫폼에 의존하는 부분은 전부
[src/platform/types.ts](src/platform/types.ts)의 `PlatformAPI` 인터페이스 뒤에 있고,
[Electron 어댑터](src/platform/electron.ts)와 [웹 어댑터](src/platform/web.ts)가 각각 구현합니다.
[src/platform/index.ts](src/platform/index.ts)가 preload의 `electronAPI` 주입 여부를 보고 런타임에 하나를 고릅니다.
정렬과 파일명 규칙은 [src/lib/sort.ts](src/lib/sort.ts)에 모아, 두 어댑터가 동일하게 동작하도록 했습니다.

실제로 동작이 갈리는 지점은 UI가 플랫폼 이름을 검사하는 대신 능력 플래그로 판단합니다:

| 플래그 | 데스크탑 | 웹 | 이유 |
|---|---|---|---|
| `supportsPathInput` | ✅ | ❌ | 브라우저는 실제 파일 경로를 절대 노출하지 않음 |
| `deletesToTrash` | ✅ | ❌ | `shell.trashItem`에 대응하는 File System Access API가 없음 |
| `supportsFilePick` | ❌ | ✅ | ZIP 개별 선택과 여러 폴더 혼합은 웹 전용 (Electron 어댑터는 deprecated라 폴더 단위 유지) |

웹 어댑터는 소스 폴더 하나가 아니라 **ZIP마다 핸들을 따로** 들고 있고, 그래서 한 번의 병합이 여러
폴더에 걸칠 수 있습니다. `ZipFileInfo.path`는 그 레지스트리의 불투명한 키이며, 중복 판정과
"원본을 덮어쓰는 아웃풋 거부"는 파일명이 아니라 `isSameEntry`로 판단합니다.

UI는 이 플래그만 보고 무엇을 그릴지, 어떤 경고를 띄울지 정하므로, 세 번째 타깃이 생겨도 컴포넌트를 고칠 필요가 없습니다.

## 시작하기

### 사전 요구사항

- Node.js 18 이상
- npm

### 설치 및 실행 (개발 모드)

```bash
git clone https://github.com/YaleDevUni/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev       # 데스크탑 (Electron)
npm run dev:web   # 브라우저 버전
```

| 스크립트 | 설명 |
|---|---|
| `npm run dev` | Electron 앱 (핫 리로드) |
| `npm run dev:web` | 웹 버전 로컬 개발 서버 |
| `npm run build:web` | `dist-web/`에 정적 번들 생성 |
| `npm run dist` | ad-hoc 서명된 macOS `.dmg` 패키징 |
| `npm test` | Vitest 테스트 |
| `npm run typecheck` | 앱·어댑터·테스트 전체 타입 검사 |

> **참고:** `ELECTRON_RUN_AS_NODE` 환경변수가 설정된 경우 `npm run dev`가 자동으로 해제합니다.

### 테스트

```bash
npm test
```

정렬 폴백 3단계, 아웃풋 파일명 유도, 병합 결과(연번·순서·원본 삭제·충돌 거부)를 검증합니다.

### macOS 앱 빌드

```bash
npm run dist
# 결과물: release/ZIP Image Merger-1.0.0-arm64.dmg
```

#### 코드 서명

빌드 시 앱에 **ad-hoc 서명**이 자동 적용됩니다([scripts/afterPack.cjs](scripts/afterPack.cjs)). 선택 사항이 아니라 필수입니다 —
electron-builder는 유효한 *Developer ID Application* 인증서가 없으면 macOS 서명을 통째로 건너뛰는데,
서명이 없는 앱은 macOS 15+/26에서 **"Apple이 악성코드 포함 여부를 확인할 수 없습니다"**로 차단되고
기본 버튼이 **휴지통으로 이동**이라 앱이 그대로 삭제됩니다.

ad-hoc 서명은 인증서를 쓰지 않아 만료가 없지만, 신원 정보도 없어서 Gatekeeper의 공증 정책은 통과하지 못합니다.
실제로는 이렇게 갈립니다:

- **직접 빌드** → quarantine 속성이 없어 경고 없이 바로 실행
- **Releases에서 다운로드** → macOS가 quarantine 속성을 붙이므로 사용자가 한 번 허용해야 함
  ([다운로드 및 설치](#다운로드-및-설치-macos) 참고)

이 마찰을 완전히 없애려면 공증이 필요합니다:

1. Apple Developer Program 가입 후 *Developer ID Application* 인증서 발급
2. `package.json`의 `mac.identity`를 `null` 대신 해당 인증서 이름으로 변경 —
   afterPack 훅이 이를 감지해 ad-hoc 서명을 건너뛰므로 진짜 서명을 덮어쓰지 않습니다
3. `notarytool`로 공증(notarization) 후 DMG에 스테이플링

[build/entitlements.mac.plist](build/entitlements.mac.plist)의 entitlements(JIT, unsigned executable memory,
library validation)는 Hardened Runtime에서 Electron이 요구하는 항목이며, 공증에도 그대로 쓸 수 있습니다.

## 동작 방식

1. 폴더나 `.zip` 파일을 앱에 드롭 — 또는 **폴더 추가** / **ZIP 파일 추가** 버튼 사용.
   담을 때마다 목록 뒤에 붙으므로 여러 폴더에서 계속 모아 담을 수 있음
2. 새로 담은 묶음을 파일명 끝 숫자로 정렬해 목록에 표시 (**자동 정렬** 버튼으로 목록 전체를 다시 정렬)
3. 목록에서 드래그로 순서 변경, × 버튼으로 개별 제거
4. 옵션에서 저장 폴더와 파일명 설정
5. **병합하기** 클릭 → 각 ZIP의 파일이 순서대로 번호 부여되어 하나의 ZIP으로 출력

## 라이선스

MIT
