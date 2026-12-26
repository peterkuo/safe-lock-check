# safe-lock-check 專案規則

此為獨立的 GitHub Pages Web App（產品定位：**老人專用｜出門睡前巡檢鏡**）。先讀全域指示指定的共用庫，或相鄰的 `../webapp-kit/AGENTS.md` 及其共用章節。無法存取時，讀 [完整規則快照](docs/WEBAPP-RULES.md)。本專案的具體例外優先。用繁體中文溝通。

- 每次施工先依共用開工流程檢查規範更新。已登記時從共用庫執行 `node tools/audit.mjs changes safe-lock-check`，核對收件匣和適用範圍。再按固定順序查本專案的 `README.md`、`docs/HANDOFF.md`、`docs/KNOWLEDGE.md`（**必先完整讀完第一層「願景／憲法／真人原話」與第二層「給人看的技術真相」，絕不擅改真人原話與憲法**）、`docs/RIGHTS.md` 和 Git 工作區；預設嚴格隔離不讀其他專案。
- App 交付內容修改後先核對 `origin/main`，第一次預覽前執行 `node tools/prepare-preview.mjs` 編下一版並建置單檔，再跑 `node --test tools/verify.mjs`、共用庫 `stability-lint.mjs` 與 `stability-smoke.mjs`，確認離線檔與來源同步。
- 明確同意 Git 與 GH 後才依共用流程存檔並發布。乾淨的 `main` 推送後更新公開清單投遞箱（`directory-queue.mjs`）與 Local 清單（`catalog.mjs`）。

## 本專案特有需求與已確認取捨

1. **Beta 發表階段（`v001 · Beta`）**：`version.js` 維持 `const RELEASE = 'v001';` 供工具解析；畫面頁首版號旁顯示低調 `v001 · Beta` 與純文字不可點擊的 `by TaiOne`。日後拍板轉正移除 `Beta` 前，須先通過 5 角色黑盒假人驗貨（`PERSONA-QA.md`）。
2. **純個人即時工具（R053 二分）**：分享按鈕置於「？」說明與設定視窗頂端，不增加主頁按鈕，守住長輩主畫面極簡與 80/20 克制。
3. **本機定心照與隔日自動歸零**：
   - 使用 `<input type="file" accept="image/*" capture="environment">` 呼叫系統原生相機，免常駐鏡頭權限且 `file://` 離線可用。
   - Canvas 壓縮至長邊 ≤ 800px（JPEG）存於本機 IndexedDB（`safe-lock-check-photos`），絕不存進手機系統相簿、絕不上傳。
   - 跨日（`localDateKey` 變更）自動清空昨日勾選與定心照；「全部重設」採用二次確認 `<dialog>` 防誤觸。
4. **歷史版本儲存隔離例外**：`tools/history.mjs` 已同步擴充支援隔離 `indexedDB.open(` 與 `localStorage.*`，讓未來 `v002+` 封存 `v001` 單檔時能完整隔離 IndexedDB 與 localStorage。
5. **極簡無印長輩友善美學**：嚴禁花俏 emoji 當主介面圖示、嚴禁卡通插畫、嚴禁哄小孩語氣或慶祝動畫；所有按鈕 ≥ 48px（主巡檢卡 ≥ 80px），數字與時間戳記採 `tabular-nums` 不抖動。
