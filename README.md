# San2Web 軍務簿

適合手機、平板與桌面的存檔編輯器。可點選 41 城勢力圖、瀏覽武將姓名、修改兵力、復原、匯入及匯出。登入後可在裝置間手動同步一份進度。尚未整合遊戲引擎、音樂、原版回合或 FPE 即時修改。

## Cloudflare Workers

在 Workers & Pages 連接此 GitHub 儲存庫，使用 Workers Free。

|設定|值|
|---|---|
|Worker|san2web|
|正式分支|main|
|路徑|/|
|組建命令|留空|
|部署命令|npx wrangler deploy|
|預覽建置|建議關閉|
|環境變數|無|

[Workers Builds 設定](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/) · [SQLite Durable Objects 免費額度](https://developers.cloudflare.com/durable-objects/platform/pricing/)

Wrangler 會依 wrangler.jsonc 建立 SQLite 型 Durable Object 與 VAULT 綁定。請保留類別名稱、物件名稱及遷移紀錄。無需手動建立 D1、KV 或 R2。免費額度用盡可能暫時無法登入或同步。靜態資源包含 public/，請勿把個人檔案、啟用檔、遊戲資料或 API Token 放入儲存庫。

首次啟用需持有部署時對應的私人啟用檔，在正式 HTTPS 網址首次登入時自行設定密碼。啟用檔只用於初始化，請私下備份。此版無自助找回密碼功能。

## 使用

1. Safari 開啟部署網址，選分享 → 加入主畫面。從主畫面開啟一次，等「可離線開啟」出現再測試斷網。
2. 練習局使用合成資料，不提供匯出或同步。點地圖或列表選城 → 武將卡片 → 數字鍵或補滿 → 套用修改。
3. 由「匯入存檔」選擇 SAV、SAV1 或 Game.dat 的副本。只檢查 30,752 bytes 與日期標記。直接修改兵力不會平衡兵池。不同版本、空槽與原版讀回仍需驗證。
4. 「匯出存檔」會把原格式副本交給瀏覽器，請先備份原件。支援檔案選擇器的 Mac 瀏覽器會嘗試從桌面開啟，其他瀏覽器依下載設定處理。iPhone、iPad 請查看「檔案」的下載項目。
5. 帳號為 3–32 個英數字或底線，英文不分大小寫。密碼請使用至少 10 字元。登入後點「儲存至雲端」才會上傳遊戲存檔。另一台裝置登入後點「讀取雲端」。同一帳號共用最新一份進度，版本衝突時請匯出本機副本，再讀取新版。
6. 停用雲端時，註冊與雲端讀寫會一併暫停，既有帳號仍可登入。離線與訪客可匯入匯出。離開頁面前請自行儲存。若有舊版草稿，可從設定讀取後匯出。

## 本機驗證

執行 `npx wrangler deploy --dry-run` 檢查打包。用 `npx wrangler dev --local --port 8794` 開啟本機測試站。

tests/touch.cjs 使用 Playwright Chromium 及合成存檔。僅在隔離的本機測試資料庫執行。設定 TEST_ACCOUNT、TEST_KEY（啟用檔路徑）與 TEST_SUFFIX（測試專用字串），安裝 playwright 與 Chromium 後執行 `node tests/touch.cjs`。測試涵蓋登入、跨裝置同步、帳號隔離、版本衝突、開關權限、離線匯入與匯出。測試不代表已驗證 iPad Safari 或正式站。

## 地圖與姓名

城位和州別按此版本的資料欄位定位，地形、河流、分區為示意圖，不能據此判定接壤或行軍距離。練習局兵力與駐軍為合成範例。匯入自己的存檔後會按實際城池鏈結與勢力重畫。窄螢幕可按「放大」或切換城池列表。

姓名採用存檔內的字碼，槽號可能因劇本、登場和回收而不同。全部武將會排除空白及已辨認的回收槽。未支援的自訂字模或異常資料以「待辨識」和槽號顯示。回收鏈異常時，無法確認全部名單的活躍狀態。
