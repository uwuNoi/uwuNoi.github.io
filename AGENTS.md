# 給 Codex：先讀這一頁

這是 Menko 的個人網站，純靜態，線上是 https://uwunoi.github.io/ 。你的任務寫在 `docs/redesign.md`，動手前請整份讀完，並看過 `docs/now/` 的截圖。

用繁體中文、白話、簡短地跟 Menko 說話。Menko 不一定懂程式，請用畫面說明，不要只貼程式碼。

## 執行

沒有建置步驟，在根目錄開伺服器就能看：

```sh
python3 -m http.server 8213 --bind 127.0.0.1
```

打開 `http://localhost:8213/`。網址加 `?quality=high`、`phone` 或 `low` 可以固定 3D 畫質。

## 測試

第一次要先裝瀏覽器（需要網路）：

```sh
cd tests && npm install && npx playwright install --with-deps chromium
```

伺服器開著，另開一個終端機，在 `tests/` 裡跑：

```sh
node routes.cjs 1280 800 enter   # 一次跑一組；不寫組名就全部跑，在沒有顯示卡的機器上要很久
node edit.cjs                    # 編輯模式。GitHub 是假的，不會真的存檔
node edit-inside.cjs
node shots.cjs desktop zh        # 每個畫面拍一張，放在 tests/out/
node shots.cjs phone zh
```

測試是照現在的首頁寫的。你改了入口，就要更新 `routes.cjs` 最上面的 `SEL`，但不要為了通過而刪掉檢查。

## 一定要守的規則

1. `main` 就是線上網站。不要直接推 `main`，不要合併，也不要強制推送。在你自己的新分支做，開 PR，等 Menko 說可以。
2. 美術方向先出圖給 Menko 選，選定才寫正式程式。
3. 文字只用 `content/*.json` 裡的原話，不改寫、不自己加文案。
4. 不要改 `content/*.json`。Menko 會在線上直接編輯，新版在 `main`。需要新欄位時，先問過，而且舊檔案要照樣能用。
5. 不要加外部服務、追蹤程式、CDN 或建置工具，也不要放寬 `index.html` 的 CSP。
6. 不要把密碼、金鑰、信箱或私人資料寫進檔案、commit 或 PR。這個 repo 是公開的。
7. 不要移除授權和出處（`README.md`、`fonts/home/`、`vendor/three/`、首頁最下面的星空出處）。
8. 沒測過的就說沒測過，特別是真的手機、Safari 和 Firefox。
