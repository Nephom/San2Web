# San2Web 軍務簿

iPad 觸控存檔編輯器原型。可選 41 座城市、查看 255 個武將槽位、修改兵力（0–10,000）、復原、保留一份裝置草稿及匯出副本。目前未包含遊戲引擎、完整回合、FPE 即時修改、姓名對照或原版資源。

## Cloudflare Workers 連接設定

在 Workers & Pages 建立 Worker，連接 GitHub 的 Nephom/San2Web。

|設定|值|
|---|---|
|Worker 名稱|san2web|
|正式分支|main|
|根目錄|儲存庫根目錄|
|Build command|留空|
|Deploy command|npx wrangler deploy|

[Workers Builds 設定](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/get-started/)

wrangler.jsonc 僅發布 public/。無需 API 金鑰寫入原始碼，無需資料庫綁定。若要限制網址使用者，需另行設定存取控制。公開儲存庫請勿提交遊戲、存檔及私人修改表。

## iPad 使用

1. Safari 開啟部署後的 HTTPS 網址，選「分享」→「加入主畫面」。從主畫面開啟一次，等「可離線開啟」出現再測試斷網。
2. 練習局使用合成資料，無法匯出。點城市 → 武將卡片 → 數字鍵或補滿 → 套用修改。
3. 點「開啟存檔」，選擇自己的 SAV、SAV1 或 Game.dat 副本。僅初步檢查 30,752 bytes 與日期標記。編號是槽位，尚未核對每個版本或空槽。直接改兵力不會平衡兵池。
4. 「儲存草稿」在此瀏覽器的 IndexedDB 保存一份快照。重開後點「繼續草稿」。清除網站資料或裝置回收儲存空間可能移除草稿。重新開啟後復原紀錄會重設。
5. 點「匯出副本」下載 SAVEDIT，先備份，再於測試目錄按原遊戲所需檔名改名並驗證讀檔。頁面不會把存檔上傳到伺服器。

## 開發驗證

在專案根目錄執行以下指令。Playwright 只供本機測試，部署不需要安裝。

```sh
npx wrangler deploy --dry-run
npx wrangler dev
```

另開終端機執行合成存檔測試。

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/touch.cjs
```

測試使用 Chromium 的觸控模擬，涵蓋改值、復原、離線重開、草稿、逐位元組比對及刪除。仍需在 iPad Safari 和原版遊戲驗證。
