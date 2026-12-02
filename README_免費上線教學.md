# 永信・人生四季清單｜官方 LINE Bot 免費上線教學（約 8 分鐘完成）

本專案已完整寫好《永信・人生四季清單 × 四季拾光・自在奧捷 12 天》企劃書中的 **LINE 官方帳號機器人程式碼**，並附帶設計完成的 **2500×1686 大地森綠 6 格圖文選單底圖**（`assets/richmenu_main.jpg`）。

你完全不需要花錢租伺服器，只要照以下 4 步驟就能在自己手機上掃真實 QR Code 互動演示！

---

## 內建完整功能（100% 對應企劃書重算版）
1. **🧭 旅行偏好互動工具〔非心理測驗〕**：配對收藏家類型、推薦四季與實名領隊 IP。
2. **🟢 四季奧捷 12 天橫滑卡片＋即時成團燈號**：春／夏主力／秋／冬測試售價、12 天精選規格。
3. **🎁 行前輕奢禮遇 3 選 1（或一鍵換 500 點）**：選擇「一鍵換 500 點」會即時匯入該好友的 LINE 錢包。
4. **🛂 護照 × 任務 × 錢包三合一會員中心**：
   - 海外出團點數採「基本 1,400＋護照任務 600＝**同池封頂 2,000 點**」防膨脹。
   - 台灣沙龍掃碼核發獨立「**台灣生活體驗章 +50 點**」（個人年上限 300 點）。
   - 內建「下趟折抵試算」，自動檢核「沙龍券限 1 張（\$1,200）」並鎖死 **單筆併用上限 NT\$3,000**！
5. **🛡️ 旅中安全回報 SOP ＋ 🚨 中英德捷四語緊急聯絡卡（歐盟 112）**。
6. **🍷 文化沙龍簽到 ＋ 🗳️ 下一季線索預告與即時共創票選**。
7. **💬 23 類旅遊 Q&A 關鍵字秒回**：直接輸入「步數」「長輩」「退稅」「防盜」「小費」「相冊」「見面會」「重置」。

---

## 步驟一：在 LINE 建立免費官方帳號（約 2 分鐘）
1. 用電腦開啟 [LINE Official Account Manager](https://manager.line.biz/)，用你本人的 LINE 帳號登入。
2. 點選 **「建立」** → 建立一個免費的測試官方帳號：
   - 帳號名稱：`永信・人生四季清單（企劃展示）`
   - 業種選「旅遊／觀光」→ 免費方案即可。
3. 進到帳號後台右上角 **「設定（齒輪）」**：
   - 點左側 **「回應設定」**：
     - 關閉「自動回應訊息」（改由我們的機器人智慧回覆）
     - 開啟 **「Webhook」**
   - 點左側 **「Messaging API」** → 點「啟用 Messaging API」→ 隨便建一個 Provider 名稱（例如 `YongshinDemo`）。
4. 開啟 [LINE Developers Console](https://developers.line.biz/console/)，點進剛剛建好的 Messaging API Channel，複製兩個金鑰先存起來：
   - **Basic settings** 分頁最下方：`Channel secret`
   - **Messaging API** 分頁最下方點 Issue 產生：`Channel access token (long-lived)`

---

## 步驟二：免費部署到 Render（約 3 分鐘）
1. 把整個 `yongshin-line-bot` 資料夾上傳到你自己的 GitHub 帳號（建立一個新 repo 上傳即可）。
2. 前往 [Render.com](https://render.com/) 用 GitHub 免費登入。
3. 點右上角 **New + → Web Service** → 選擇剛上傳的 `yongshin-line-bot` 專案：
   - Runtime：`Node`
   - Build Command：`npm install`
   - Start Command：`npm start`
   - Plan：選 **Free**
4. 在下方 **Environment Variables** 新增兩組變數（貼上步驟一複製的金鑰）：
   - `LINE_CHANNEL_SECRET` ＝ 你的 Channel secret
   - `LINE_CHANNEL_ACCESS_TOKEN` ＝ 你的 Channel access token
5. 按 **Create Web Service**，等約 1–2 分鐘看到 `Live` 後，複製 Render 給你的網址（例如 `https://yongshin-line-bot.onrender.com`）。

---

## 步驟三：接上 Webhook 與 6 格圖文選單（約 2 分鐘）
1. 回到 [LINE Developers Console](https://developers.line.biz/console/) → **Messaging API** 分頁：
   - 在 **Webhook URL** 貼上：`https://你的Render網址/webhook`
   - 點 **Verify** 顯示 `Success`，並打開下方的 **Use webhook** 開關！
2. **啟用大地森綠 6 格圖文選單（二選一超簡單）**：
   - **方法 1（電腦一行指令自動完成）**：在本資料夾建立 `.env`（參考 `.env.example`）後執行：
     ```bash
     npm install
     npm run setup-menu
     ```
     系統就會自動把 `assets/richmenu_main.jpg` 上傳並設為所有好友預設選單！
   - **方法 2（不跑指令，直接在 LINE 後台上傳圖片）**：
     回到 `manager.line.biz` → 左側「圖文選單」→ 建立 → 版型選「大型 6 格（3×2）」→ 上傳 `assets/richmenu_main.jpg` → 6 格動作全選「文字」並分別填入：
     - 上排左：`偏好`｜上排中：`四季`｜上排右：`禮遇`
     - 下排左：`護照`｜下排中：`安全回報`｜下排右：`沙龍`

---

## 步驟四：手機掃碼加好友開始玩！
到 `manager.line.biz` → 左側「增加好友指南」複製你的官方帳號 QR Code，用手機 LINE 掃描加好友，就能讓老師、同學或評審直接點選所有功能！（輸入 **`重置`** 可隨時把點數重設回初始狀態方便重複演示）
