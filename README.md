# ZIP Image Merger

Merges multiple ZIP files of images into a single ZIP, ordered by the number in each filename, with
every page renumbered in sequence. Built for comic and manga archives split across `vol_001.zip`,
`vol_002.zip`, …

### **▶ [Open the app — zip-img-merger](https://yaledevuni.github.io/zip-img-merger/)**

> [!IMPORTANT]
> **Serverless — everything runs in your browser, on your machine.**
> There is no backend, no upload, no account, and no network traffic while you work. The page is a
> static bundle; your ZIPs are read from and written straight to your own disk through the
> [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API).
> Files never leave your computer, so a 20 GB merge costs you nothing in bandwidth and exposes
> nothing to anyone.
>
> **서버리스 — 모든 처리가 브라우저 안, 내 컴퓨터에서만 이뤄집니다.**
> 백엔드도, 업로드도, 계정도, 작업 중 네트워크 통신도 없습니다. 페이지는 정적 번들이고,
> ZIP은 [File System Access API](https://developer.mozilla.org/ko/docs/Web/API/File_System_API)로
> 내 디스크에서 직접 읽고 바로 씁니다. 파일이 컴퓨터 밖으로 나가지 않으므로 20 GB를 병합해도
> 트래픽 비용이 없고, 아무에게도 노출되지 않습니다.

**한국어 설명은 [아래에 있습니다](#zip-image-merger-한국어).**

---

## Requirements

| | |
|---|---|
| Browser | **Chromium-based** — Chrome, Edge, Opera, Brave, Arc (desktop) |
| Install | None. No account, no extension, no runtime |
| Permission | The browser asks when you pick a folder. Deleting a ZIP you picked individually asks again, for write access |
| Not supported | **Safari and Firefox** — neither implements the File System Access API. They get a notice instead of the app |
| Mobile | Not supported — the API is desktop-only |

The interface is available in **English and Korean**, auto-selected from your browser language and
switchable at the top right.

## What makes it different

Most "ZIP merger" tools ask you to upload, or hand you one folder at a time. This one does neither.

- **One merge, many folders.** Drag & drop folders *and* individual `.zip` files — mixed, several at
  once — or pick ZIP files through the file picker. Every add **appends** to the list instead of
  replacing it, so volumes scattered across different folders end up in a single output. Rows show
  where each ZIP came from as soon as more than one source is involved.
- **Duplicates judged by file identity, not filename.** Two different folders may each hold a
  `vol_1.zip`, and both are kept. Re-adding the exact same file is a no-op, and it says so rather
  than silently doing nothing.
- **Memory stays flat.** The output is streamed to disk one entry at a time, so peak memory sits
  around the size of a *single source ZIP* — not the whole merge. Merging 50 volumes does not mean
  holding 50 volumes in RAM.
- **It knows what OS junk looks like.** AppleDouble resource forks (`._page.jpg`, and `._archive.zip`
  at the folder level), `__MACOSX/`, `.DS_Store`, `Thumbs.db`, and `desktop.ini` are excluded from
  page counts, thumbnails, and the merge itself — so page numbers stay honest.
- **Page order that matches how people number pages.** Files inside each ZIP are sorted with a
  natural, numeric-aware comparison: `2.jpg` comes before `10.jpg`, not after it.
- **It refuses to destroy your input.** If the output file would be one of the source ZIPs, the merge
  stops before writing a byte — identity again, not filename matching.
- **Nothing fails silently.** ZIPs that can't be opened are listed by name; so are duplicates, and any
  original that couldn't be cleaned up.

## Usage

1. **Add ZIPs.** Drop folders and/or `.zip` files onto the drop area, or use **Add folder** /
   **Add ZIP files**. Repeat as often as you like — each add appends to the list. The browser asks
   for permission when you pick a folder.
2. **Check the order.** New batches are sorted by the trailing number in each filename. Drag rows to
   reorder, click **×** to drop one, or hit **Auto-sort** to re-sort the whole list at once — useful
   after gathering from several folders. Each row shows its page range (`00001–00042`), so gaps and
   overlaps are visible before you commit.
3. **Set the output.** Pick the output folder and filename in the options bar. The name is derived
   from the first ZIP (`vol_01.zip` → `vol_merged.zip`) and is fully editable.
4. *(Optional)* **Clear out the originals.** Off by default. Turning it on requires confirming a
   warning dialog, because browsers have no Trash API — this is a **permanent delete**. Originals are
   only touched after the merged file is completely written.
5. **Merge.** Files across all ZIPs are renumbered `00001`, `00002`, … with no gaps, keeping each
   file's extension, and packed into one output ZIP.

> [!TIP]
> Thumbnails of the first image in each ZIP make it easy to spot a volume that's out of place.
> Sizes: 50 / 80 / 120 / 200 px, top right.

## How It Works

**Ordering.** Sorting falls back through three tiers, so a folder of inconsistently named files still
lands in a sensible order:

1. the number at the **end** of the filename — `vol_001.zip`, `vol_002.zip`
2. failing that, **any** number found in the filename
3. failing that, the file's **modification date**

**Merging.** Source entries are piped straight into the output ZIP through a `TransformStream` —
never buffered into a Blob and re-added, which would copy every page an extra time. Entries are
stored, not recompressed (`level: 0`): images are already compressed, so deflating them again costs
CPU and saves nothing. Writes are batched into 4 MB chunks, because each `write()` on a
`FileSystemWritableFileStream` crosses a browser process boundary.

**Identity.** The web adapter keeps a **handle per ZIP** rather than one source folder — that is what
lets a single merge span folders. `ZipFileInfo.path` is an opaque token into that registry, and every
"is this the same file?" question (duplicate detection, the refusal to overwrite a source ZIP) is
answered with `isSameEntry`, never by comparing names.

**Failure.** If anything throws mid-merge, the partial output file is removed rather than left behind
looking like a finished archive.

## Development

### Prerequisites

- Node.js 18+ (CI runs 22)
- npm

### Install & run

```bash
git clone https://github.com/YaleDevUni/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev:web
```

| Script | What it does |
|---|---|
| `npm run dev:web` | Dev server with hot reload |
| `npm run build:web` | Static bundle into `dist-web/` |
| `npm run preview:web` | Serve the built bundle locally |
| `npm test` | Vitest suite |
| `npm run typecheck` | `tsc --noEmit` across app and tests |

### Tests

```bash
npm test
```

Covers the three-tier sort fallback, output filename derivation, sequential renumbering, OS-metadata
filtering, the streaming relay, and — against a fake File System Access API — gathering from multiple
sources, duplicate detection, both original-deletion paths, and the output-collision refusal.

### Tech stack

| | |
|---|---|
| UI | React 18 + TypeScript |
| Filesystem | [File System Access API](https://developer.mozilla.org/en-US/docs/Web/API/File_System_API) |
| ZIP | [zip.js](https://gildas-lormeau.github.io/zip.js/) (streaming read + write) |
| Build | Vite |
| Tests | Vitest |
| Hosting | GitHub Pages (static) |

Platform-specific work sits behind one interface — `PlatformAPI` in
[src/platform/types.ts](src/platform/types.ts), implemented by the
[web adapter](src/platform/web.ts). Sorting and filename rules live in
[src/lib/sort.ts](src/lib/sort.ts), list accumulation in [src/lib/list.ts](src/lib/list.ts), both
free of any browser API so they can be tested directly.

### CI

Every pull request runs typecheck, tests, and the production build. Pushing to `master` runs the same
gate and then deploys to GitHub Pages.

## Desktop app (archived)

The Electron desktop build is **no longer maintained** and has moved to the
[`legacy/electron`](https://github.com/YaleDevUni/zip-img-merger/tree/legacy/electron) branch, frozen
at the point it was deprecated. It scans one folder at a time and has none of the multi-folder work
above. Use the web app.

---

---

# ZIP Image Merger (한국어)

여러 ZIP 파일(이미지)을 파일명의 숫자 순서대로 하나의 ZIP으로 병합하고, 모든 페이지에 연속 번호를
다시 매깁니다. `vol_001.zip`, `vol_002.zip`처럼 나뉜 만화·웹툰 아카이브를 위해 만들었습니다.

### **▶ [앱 열기 — zip-img-merger](https://yaledevuni.github.io/zip-img-merger/)**

> [!IMPORTANT]
> **서버리스 — 모든 처리가 브라우저 안, 내 컴퓨터에서만 이뤄집니다.**
> 백엔드도, 업로드도, 계정도, 작업 중 네트워크 통신도 없습니다. 페이지는 정적 번들이고, ZIP은
> [File System Access API](https://developer.mozilla.org/ko/docs/Web/API/File_System_API)로
> 내 디스크에서 직접 읽고 바로 씁니다. 파일이 컴퓨터 밖으로 나가지 않으므로 20 GB를 병합해도
> 트래픽 비용이 없고, 아무에게도 노출되지 않습니다.

## 요구 사항

| | |
|---|---|
| 브라우저 | **Chromium 기반** — Chrome, Edge, Opera, Brave, Arc (데스크탑) |
| 설치 | 불필요. 계정도, 확장 프로그램도, 별도 런타임도 없음 |
| 권한 | 폴더를 고를 때 브라우저가 한 번 물어봅니다. 개별로 고른 ZIP을 삭제할 때 쓰기 권한을 다시 묻습니다 |
| 미지원 | **Safari, Firefox** — File System Access API를 구현하지 않아 앱 대신 안내 화면이 표시됩니다 |
| 모바일 | 미지원 — 해당 API가 데스크탑 전용입니다 |

인터페이스는 **한국어와 영어**를 지원하며, 브라우저 언어에 따라 자동 선택되고 우측 상단에서 바꿀 수
있습니다.

## 차별화된 기능

대부분의 "ZIP 병합" 도구는 업로드를 요구하거나, 폴더 하나씩만 다룹니다. 이 앱은 둘 다 아닙니다.

- **한 번의 병합, 여러 폴더.** 폴더와 `.zip` 파일을 섞어서, 여러 개를 한 번에 드래그&드롭하거나
  파일 선택기로 ZIP만 골라 담을 수 있습니다. 담을 때마다 목록을 지우지 않고 **뒤에 붙이므로**,
  서로 다른 폴더에 흩어진 권들이 하나의 결과물로 모입니다. 출처가 둘 이상이 되는 순간 각 줄에
  어느 폴더에서 왔는지 표시됩니다.
- **중복은 파일명이 아니라 파일 자체로 판정.** 다른 폴더에 있는 동명의 `vol_1.zip`은 둘 다 담기고,
  완전히 같은 파일을 다시 담으면 무시합니다 — 조용히 넘어가지 않고 알려줍니다.
- **메모리가 늘지 않습니다.** 결과물을 한 항목씩 디스크로 흘려보내므로, 최대 메모리는 전체 병합
  크기가 아니라 **소스 ZIP 하나** 수준에 머뭅니다. 50권을 병합한다고 50권을 RAM에 올리지 않습니다.
- **OS 쓰레기 파일을 압니다.** macOS 리소스 포크(`._페이지.jpg`, 폴더 단위의 `._아카이브.zip`),
  `__MACOSX/`, `.DS_Store`, `Thumbs.db`, `desktop.ini`는 페이지 수·썸네일·병합에서 모두 제외되어
  페이지 번호가 어긋나지 않습니다.
- **사람이 번호를 매기는 방식대로 정렬.** ZIP 내부 파일은 숫자를 인식하는 자연 정렬로 배열합니다 —
  `2.jpg`가 `10.jpg`보다 **앞**에 옵니다.
- **원본을 망가뜨리지 않습니다.** 아웃풋이 원본 ZIP 중 하나가 되는 상황이면 한 바이트도 쓰기 전에
  병합을 멈춥니다. 이 판정 역시 파일명이 아니라 파일 정체성 기준입니다.
- **조용히 실패하지 않습니다.** 열 수 없는 ZIP, 중복으로 걸러진 항목, 삭제하지 못한 원본을 모두
  이름과 함께 알려줍니다.

## 사용법

1. **ZIP 담기.** 드롭 영역에 폴더나 `.zip` 파일을 떨어뜨리거나, **폴더 추가** / **ZIP 파일 추가**
   버튼을 쓰세요. 몇 번이든 반복할 수 있고 담을 때마다 목록에 더해집니다. 폴더를 고를 때
   브라우저가 권한을 물어봅니다.
2. **순서 확인.** 새로 담은 묶음은 파일명 끝 숫자로 정렬됩니다. 드래그로 순서를 바꾸고, **×**로 빼고,
   여러 폴더에서 모았다면 **자동 정렬**로 목록 전체를 다시 세우세요. 각 줄에 페이지 범위
   (`00001–00042`)가 표시되어, 병합 전에 빠짐과 겹침을 눈으로 확인할 수 있습니다.
3. **아웃풋 지정.** 옵션 바에서 저장 폴더와 파일명을 정합니다. 파일명은 첫 ZIP에서 자동으로
   유도되며(`vol_01.zip` → `vol_merged.zip`) 직접 고칠 수 있습니다.
4. *(선택)* **원본 정리.** 기본은 꺼져 있습니다. 켜려면 경고 창에서 확인해야 하는데, 브라우저에는
   휴지통 API가 없어 이것이 **영구 삭제**이기 때문입니다. 원본은 결과물이 완전히 기록된 뒤에만
   건드립니다.
5. **병합.** 모든 ZIP의 파일에 `00001`, `00002`, … 로 빈 번호 없이 다시 번호를 매기고(확장자는 유지)
   하나의 ZIP으로 묶습니다.

> [!TIP]
> 각 ZIP의 첫 이미지 썸네일이 있어 순서가 어긋난 권을 바로 찾을 수 있습니다.
> 크기는 우측 상단에서 50 / 80 / 120 / 200 px로 조절합니다.

## 동작 방식

**정렬.** 이름 규칙이 제각각인 폴더도 납득할 만한 순서로 놓이도록 3단계로 폴백합니다.

1. 파일명 **끝** 숫자 — `vol_001.zip`, `vol_002.zip`
2. 없으면 파일명 안의 **아무** 숫자
3. 그것도 없으면 파일 **수정일**

**병합.** 소스 항목을 `TransformStream`으로 출력 ZIP에 곧장 흘려보냅니다 — Blob으로 꺼냈다가 다시
넣으면 페이지마다 전체 복사가 한 번 더 생깁니다. 재압축하지 않고 저장만 합니다(`level: 0`).
이미지는 이미 압축돼 있어 다시 압축해도 CPU만 쓰고 얻는 게 없습니다. 쓰기는 4 MB씩 모아서 넘기는데,
`FileSystemWritableFileStream`의 `write()` 한 번이 브라우저 프로세스 경계를 넘기 때문입니다.

**정체성.** 웹 어댑터는 소스 폴더 하나가 아니라 **ZIP마다 핸들을 따로** 들고 있고, 그래서 한 번의
병합이 여러 폴더에 걸칠 수 있습니다. `ZipFileInfo.path`는 그 레지스트리의 불투명한 키이며,
"같은 파일인가?"를 묻는 모든 판정(중복 검출, 원본 덮어쓰기 거부)은 이름 비교가 아니라
`isSameEntry`로 답합니다.

**실패.** 병합 도중 예외가 나면 만들다 만 결과 파일을 지웁니다 — 완성된 아카이브처럼 보이는
찌꺼기를 남기지 않습니다.

## 개발

### 사전 요구사항

- Node.js 18 이상 (CI는 22)
- npm

### 설치 및 실행

```bash
git clone https://github.com/YaleDevUni/zip-img-merger.git
cd zip-img-merger
npm install
npm run dev:web
```

| 스크립트 | 설명 |
|---|---|
| `npm run dev:web` | 개발 서버 (핫 리로드) |
| `npm run build:web` | `dist-web/`에 정적 번들 생성 |
| `npm run preview:web` | 빌드된 번들을 로컬에서 서빙 |
| `npm test` | Vitest 테스트 |
| `npm run typecheck` | 앱·테스트 전체 타입 검사 |

### 테스트

```bash
npm test
```

3단계 정렬 폴백, 아웃풋 파일명 유도, 연속 번호 부여, OS 메타데이터 필터, 스트리밍 릴레이를 검증하고,
가짜 File System Access API로 다중 출처 담기·중복 검출·원본 삭제 두 경로·아웃풋 충돌 거부까지 확인합니다.

### 기술 스택

| | |
|---|---|
| UI | React 18 + TypeScript |
| 파일 접근 | [File System Access API](https://developer.mozilla.org/ko/docs/Web/API/File_System_API) |
| ZIP | [zip.js](https://gildas-lormeau.github.io/zip.js/) (스트리밍 읽기·쓰기) |
| 빌드 | Vite |
| 테스트 | Vitest |
| 호스팅 | GitHub Pages (정적) |

플랫폼에 의존하는 부분은 [src/platform/types.ts](src/platform/types.ts)의 `PlatformAPI` 인터페이스
뒤에 있고 [웹 어댑터](src/platform/web.ts)가 구현합니다. 정렬·파일명 규칙은
[src/lib/sort.ts](src/lib/sort.ts)에, 목록 누적 로직은 [src/lib/list.ts](src/lib/list.ts)에 있으며
둘 다 브라우저 API를 쓰지 않아 그대로 테스트할 수 있습니다.

### CI

모든 PR에서 타입 검사·테스트·프로덕션 빌드가 돌고, `master`에 푸시하면 같은 검사를 거쳐 GitHub
Pages로 배포됩니다.

## 데스크탑 앱 (보관됨)

Electron 데스크탑 빌드는 **더 이상 유지보수하지 않으며**,
[`legacy/electron`](https://github.com/YaleDevUni/zip-img-merger/tree/legacy/electron) 브랜치에
deprecated 시점 그대로 동결해 두었습니다. 폴더 하나만 스캔하고 위의 다중 폴더 기능이 전혀 없습니다.
웹 앱을 사용하세요.

## 라이선스

MIT
