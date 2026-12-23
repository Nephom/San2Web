# San2Web 模擬遊戲網

在手機、平板或桌面瀏覽器執行自備的 DOS 遊戲。原版程式負責劇本、對手決策、戰鬥與音樂。網頁提供觸控選單、41 城勢力圖、兵力修改與手動雲端同步。儲存庫不含原版遊戲包或玩家存檔。

## 第一次遊玩

1. 在要使用的瀏覽器或主畫面 App 選「匯入遊戲包」，開啟自備的 SAN2-Play.zip 或相容的 IPAD.zip。程式依 public/gamefiles.js 驗證檔案，只將符合版本的遊戲檔保留在本機 IndexedDB。換裝置或清除網站資料後需重新匯入。
2. 點「啟動原版」。預設略過片頭，遇到開場提示會自動送出 Enter。設定可調整音量、靜音與片頭。點劇本、玩家人數、君主肖像或姓名，再選難度及玩法。
3. 主指令可直接點選。無對應選單時請依原版提示點數字捷徑、是、否或確定。多位數請展開「數字、方向與文字鍵」逐位輸入再確認。
4. 進入本局主指令後點「修改器」。選城與武將 → 改兵力 → 套用修改 → 寫回並繼續。可一次調整多位武將。「取消」會放棄這次尚未寫回的修改。原版畫面重繪後會顯示新數字。
5. 回到主指令，在頁首點「匯出存檔」或「儲存至雲端」，程式會自動取出本局原版存檔。關閉前請先儲存。匯入或讀取雲端後點「讀取這份存檔」才能替換遊戲進度。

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
2. 尚未啟動遊戲時，匯入檔案後可點「修改存檔」。遊戲執行時，「修改器」只修改本局。即時寫入僅支援兵力，未整合完整 FPE。
3. 由「匯入存檔」選擇 SAV、SAV1 或 Game.dat 的副本。只檢查 30,752 bytes 與日期標記。直接修改兵力不會平衡兵池。已驗證本版第一劇本的兵力存讀，其他版本和異常存檔需另行確認。
4. 「匯出存檔」會把原格式副本交給瀏覽器，請先備份原件。支援檔案選擇器的 Mac 瀏覽器會嘗試從桌面開啟，其他瀏覽器依下載設定處理。iPhone、iPad 請查看「檔案」的下載項目。
5. 帳號為 3–32 個英數字或底線，英文不分大小寫。密碼請使用至少 10 字元。登入後點「儲存至雲端」才會上傳遊戲存檔。另一台裝置登入後點「讀取雲端」。同一帳號共用最新一份進度，版本衝突時請匯出本機副本，再讀取新版。
6. 停用雲端時，註冊與雲端讀寫會一併暫停，既有帳號仍可登入。離線與訪客可匯入匯出。離開頁面前請自行儲存。若有舊版草稿，可從設定讀取後匯出。

## 本機驗證

執行 `npm ci` 後用 `npx wrangler deploy --dry-run` 檢查打包。用 `npx wrangler dev --local --port 8794` 開啟本機測試站。

tests/touch.cjs 使用 Playwright Chromium 及合成存檔。僅在隔離的本機測試資料庫執行。設定 TEST_ACCOUNT、TEST_KEY（啟用檔路徑）與 TEST_SUFFIX（測試專用字串），安裝 playwright 與 Chromium 後執行 `node tests/touch.cjs`。測試涵蓋登入、跨裝置同步、帳號隔離、版本衝突、開關權限、離線匯入與匯出。測試不代表已驗證 iPad Safari 或正式站。

啟動本機測試站後，在有 Playwright 與 Chromium 的環境執行 `GAME_ZIP=/path/to/SAN2-Play.zip node tests/game.cjs`，驗證原版開局、同一回合寫回、匯出及重新讀取。可另用 `node tests/atlas.cjs` 檢查地圖與名單。

## 執行環境

保留 Workers Builds 自動安裝 npm 相依套件的設定。Wrangler 透過 build.cjs 複製鎖定版本的瀏覽器執行檔與授權文件，並將 live-worker.js 的兵力讀寫介面加入 DOSBox Worker。使用 [emulators 8.5.3 原始碼](https://github.com/js-dos/emulators/tree/e6f4e5449a5b17ae3ea0fdccfd453c8d299e9ea5)（/runtime/emulators-LICENSE.txt）及 fflate 0.8.4（/runtime/fflate-LICENSE.txt）。

## 地圖與姓名

城位和州別按此版本的資料欄位定位，地形、河流、分區為示意圖，不能據此判定接壤或行軍距離。匯入自己的存檔後會按實際城池鏈結與勢力重畫。窄螢幕可按「放大」或切換城池列表。

姓名採用存檔內的字碼，槽號可能因劇本、登場和回收而不同。全部武將會排除空白及已辨認的回收槽。未支援的自訂字模或異常資料以「待辨識」和槽號顯示。回收鏈異常時，無法確認全部名單的活躍狀態。
