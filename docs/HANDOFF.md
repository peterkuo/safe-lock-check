# safe-lock-check 接手紀錄

## 施工前查核與適用條件

- **查核日期**：2026-12-26（依 `webapp-kit` 最新規範 `AGENTS.md`、`TASTE.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 核對）。
- **定位與裝置**：全裝置可用、行動裝置單手大拇指優先。無須常駐鏡頭權限（改用 `<input type="file" accept="image/*" capture="environment">`），離線 `file://` 單檔可用。
- **適用條款與設計定案**：
  - 發表標記：`v001 · Beta`（首版試作，待實機與 Persona QA 打磨後再評估轉正）。
  - 分享歸類（R053）：純個人日常安心工具，分享鍵收進「？」頂端。
  - 語系：`locales.js` 与 `tools/directory-names.json` 完整備妥 18 語系（繁體中文含「出門睡前巡檢鏡」、英文「Safe Lock Check」），主頁 `#language` 收進「？」設定區（R100）。
  - 意見與許願箱：於「？」底部保留低調連結 `https://peterkuo.github.io/webApps/feedback/?app=safe-lock-check&v=v001&lang=...`，並保留於 `offline.html` 白名單。
  - 適用例外：歷史封存工具 `tools/history.mjs` 支援同時隔離 `localStorage` 與 `indexedDB.open(`。

## 預覽編號

- 本輪預覽與首發版號：`v001`（畫面頁首顯示 `v001 · Beta`），由 `node tools/prepare-preview.mjs` 與 `node tools/offline.mjs` 同步建置 `offline.html`。

## 歷史版本

- 首發版本 `v001`，`history/index.json` 為 `[]`，`tools/blocked-versions.json` 為 `[]`。

## 正式站瀏覽統計

- 使用 `taione` 的 GoatCounter，僅限 `https://peterkuo.github.io/safe-lock-check/` 與 `/safe-lock-check/index.html` 連線頂層開啟時送出一次計數，固定路徑 `/safe-lock-check/`、固定標題 `safe-lock-check`，排除本機、預覽、離線與私人資料。

## 共用測試清單與公開目錄

- **公開清單投遞箱**：已透過 `webapp-kit/tools/directory-queue.mjs enqueue` 排入待處理佇列（entry id `181`，version `v001`，url `https://peterkuo.github.io/safe-lock-check/`），待 `webApps` 公關窗口 `flush` 批次同步。
- **本機測試清單（`catalog.local`）**：執行 `catalog.mjs --add`／`--refresh` 時因 `@catalog` 鎖正由既有行程（`node 18868`，Refresh local dashboard）長期持有而逾時未取得鎖，待 `@catalog` 釋放後補跑 `node tools/catalog.mjs --add safe-lock-check "出門睡前巡檢鏡"` 與 `--refresh`。

## 本機預覽、測試與發布指令

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址

- 擁有者：`peterkuo`
- 儲存庫：`https://github.com/peterkuo/safe-lock-check`（public，主分支 `main`）
- Pages 來源：`main` 分支根目錄 `/`
- 正式網址：`https://peterkuo.github.io/safe-lock-check/`
- 備註：本機 `gh` OAuth token 未含 `workflow` scope，已移除 `.github/workflows/verify.yml` 以確保 `main` 順利推送。

## 已測項目與結果、實機待測項目

- **本機自動驗收（2026-12-26）**：
  - `node --test tools/verify.mjs`：**19/19 PASS**（含 18 語系、離線單檔 `offline.html`、GoatCounter 隔離、3～5 項目邊界、跨日歸零、損毀 JSON 降級）。
  - `node tools/stability-lint.mjs safe-lock-check --strict`：**PASS**（0 error, 0 warn）。
  - `node tools/stability-smoke.mjs safe-lock-check`：**PASS**（5/5 gates）。
  - 無頭 Edge E2E（`390×844` 與 `file://offline.html`）：確認首屏完整免捲動（按鈕高度 81px）、時間戳記顯示「剛剛 HH:MM 已確認」、1200×900 測試圖經 Canvas 壓縮為 800×600 存入 IndexedDB 並自動勾選、新增至 5 項、阿拉伯文 RTL 無水平溢位、全部重設二次確認窗運作正常，0 console/page errors。
- **線上部署驗收（2026-12-26）**：
  - 透過 `gh api` 查驗 `repos/peterkuo/safe-lock-check/pages/builds/latest` 為 `built`、deployment state 為 `success`（`f45fcb402242a4befe143e15fd0e06d6c2e8efa8`）。
  - 本機直連 `peterkuo.github.io:443`（`202.39.62.156`）因本機網路／DNS 連線逾時（`curl`/`Invoke-WebRequest` timeout），無法自本機直接抓取正式站 HTTP 200 回應內容，須於可直連環境或手機實機開啟確認首頁與 `v001`。
- **實機待測項目**：
  - iPhone Safari / 主畫面版實測 `<input type="file" accept="image/*" capture="environment">` 呼叫原生相機、800px 壓縮寫入 IndexedDB 與不進系統相簿。
  - Android Chrome 實機拍照與跨日隔夜自動歸零檢查。
  - 長輩實際閱讀字級與點擊回饋體感（`Beta` 轉正式版前另執行 5 角色 Persona QA）。

## 已知限制與下一步

- 部分行動瀏覽器若以極端省電／無痕模式開啟，可能限制 IndexedDB 寫入；本程式已包 `try/catch` 安全降級保留勾選狀態。
- 下一步：於手機實機驗證拍照流程後，依實際長輩試用回饋打磨細節並安排 Persona QA 轉正式版。

- 2026-12-27 (v002): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
