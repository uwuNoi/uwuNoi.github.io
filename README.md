# Menko

https://uwunoi.github.io

首頁是星空上可以往下捲的一頁：關於我、作品、聯絡，每一段旁邊的星球都可以飛進去。每個專案是一顆行星，「關於我」是地球。

選單裡的「宇宙」（`#/map`）是可以連續縮放的星圖：宇宙、銀河、恆星系、行星，再往內穿過去又回到宇宙。

純靜態網頁，用 Three.js 繪製，有中文和英文。

宇宙那一層有幾個真實的鄰近星系，方向和距離照實際數字放，資料在 `js/neighbours.js`。

## 授權

字型是 Schibsted Grotesk、Noto Sans TC 和 Noto Sans JP，都採 SIL Open Font License 1.1，授權檔在 `fonts/home/`。星星的位置取自 d3-celestial 的星表（BSD 3-Clause，Copyright (c) 2015, Olaf Frohn）；銀河的塵埃圖改作自 Kevin M. Loch 用 ESA/Gaia/DPAC 資料製作的「Milky Way 360 equirectangular rendering」（CC BY-SA 4.0），`images/sky/` 裡改作後的檔案也以同樣的授權分享。`vendor/three/` 是 Three.js，採 MIT 授權，授權檔在同一個資料夾。`js/brands.js` 的平台圖案取自 Simple Icons（CC0），商標屬於各平台。樣張原圖是 Stefan van der Walt 拍攝的 CC0 照片。`images/unknown/` 的地表與夜間燈光取自 NASA Visible Earth（Blue Marble、Black Marble），再由這個網站重新拼貼；雲與地形高度取自 three-globe（MIT，Vasco Asturiano）附帶的圖。`images/tour/`、`images/heirs/` 與 `video/` 用的是《崩壞：星穹鐵道》的官方圖片，版權屬 miHoYo／HoYoverse，這裡是非商業粉絲作品，與官方無關；開場配樂剪輯自遊戲原聲〈翁法羅斯英雄紀〉（HOYO-MiX），版權同樣屬 miHoYo。字卡字形改作自 Noto Serif TC、Almendra、Berkshire Swash 與 GFS Didot（SIL Open Font License 1.1）。其他程式、文案與圖像屬於 Menko，保留所有權利。
