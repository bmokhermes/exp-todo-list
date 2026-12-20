# 待辦 — 我嘅 Todo List（個人版）

個人用嘅待辦清單 PWA，繁中介面、手機優先、完全本機儲存（唔上傳任何資料）。

## 功能

- **今日 / 全部 / 已完成** 三個檢視（hash route，電話返回掣行得通）
- 快速新增（Enter，連鍵盤候選字 IME guard）＋「詳情」底層面板：到期日（今天/明天/下星期/自訂）、優先級（高/中/低）、專案標籤、備註
- 子任務：展開、新增、完成、刪除；子任務計數顯示喺標題行
- 搜尋（標題/備註/標籤）＋標籤 chips 篩選（含「未分類」）
- 進度：今日完成 % 圓環 + 進度條；過期紅標、今天到期綠標
- 設定頁（齒輪入）：外觀（跟隨系統/淺/深）、顯示已完成、完成劃線動畫、匯出/匯入 JSON、清除已完成、刪走全部、重新載入（清快取）
- 刪除用「撳兩下確認」防誤撳；資料版本化 `localStorage` key（`todo.v1` / `todo.prefs.v1`）
- 離線可用：service worker network-first，斷網開得返
- 可安裝到主畫面：iPhone 分享 → 加入主畫面；Android 瀏覽器選單 → 安裝應用程式

## 本地預覽

```sh
cd /opt/data/profiles/webdev-bot/projects/todo-list
python3 -m http.server 8765
# 開 http://localhost:8765/
```

第一次開會入 4 項示範待辦（可刪），設定頁「全部刪除」會還原示範資料。

## 部署狀態

- 沙盒公開版：<https://bmokhermes.github.io/exp-todo-list/>（repo `bmokhermes/exp-todo-list`，Pages 由 `main` 分支根目錄服務）
- 公開只係公開個 app 外殼：待辦資料只存喺訪客自己部裝置嘅 localStorage，唔上傳、唔同步，他人開同一條 link 見唔到你啲待辦。
- Google 同步（v2 已實作，待 Client ID）：設定頁「Google 同步」卡 — 登入你自己 Google 帳戶（scope 淨係 `drive.appdata`），資料存去你 Drive 隱藏 appdata 嘅 `own-todo.json`，改動約 1 秒後自動上傳，返嚟部裝置會拉雲端較新版本；token 只存記憶體，登出會 revoke。未設定 Client ID 之前，設定頁貼一次 Web 類型 Client ID（每部裝置貼一次，存本機）；或者提供 Client ID 由我寫入 code 再部署。**唔好提供 Client Secret。**
- 同步流程已用假 GIS + 假 Drive 喺瀏覽器驗證（登入→首推→自動推→拉另一部機更改→登出 revoke）；真帳戶登入要等 Client ID 嚟到先驗到。

## 重新產生 icon

```sh
python3 make_icons.py   # 深青圓角底 + 白色 checklist 字形，4x 縮放
```

## 已驗證（2026-12-20，headless Chrome 390×844）

- 新增/完成（寫回 localStorage 讀返 `done:true`）/子任務新增+完成/搜尋篩選（1 項命中）/標籤 chip 篩選
- 編輯面板：改名、優先級高、到期改到明天，localStorage 讀返三項一致
- IME 合成期間 Enter 唔會誤加待辦
- 設定切深色：`--bg` 實測 `#171512`；分段掣 390px 冇截字
- Reload 後資料同主題保留；斷網 reload 仍 render 到快取待辦（SW 控制中）
- `node --check app.js` 通過；preview 截圖喺 `preview/`（01 今日、02 子任務、03 設定深色）
