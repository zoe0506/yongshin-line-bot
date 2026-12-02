// 永信・人生四季清單 × 四季拾光・自在奧捷 12 天｜官方 LINE Bot（單檔免資料夾精簡版）
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const line = require('@line/bot-sdk');

const store = (() => {
  const module = { exports: {} };
  


const DATA_FILE = path.join(__dirname, 'users.json');

const DEFAULT_DB = {
  users: {},
  votes: {
    swiss: 12,
    benelux: 8,
    nordic: 5,
  },
};

function loadDb() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      return {
        users: parsed.users || {},
        votes: { ...DEFAULT_DB.votes, ...(parsed.votes || {}) },
      };
    }
  } catch (err) {
    console.warn('[store] Failed to read users.json, using fresh store:', err.message);
  }
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

let db = loadDb();

function saveDb() {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch (err) {
    console.warn('[store] Non-fatal write warning (ephemeral FS):', err.message);
  }
}

function createDefaultUser() {
  return {
    basePoints: 1400, // 預設示範已完成首趟夏奧捷之自在會員（1,400 基本出團回饋）
    overseasSeasons: ['summer'], // 主軌：跨國歐洲四季（夏・奧捷已開章）
    tasks: {
      stamp: false, // 首旅開章 +300（與基本 1,400 同池封頂 2,000）
      wish: false,  // 完成 1 項人生願望 +150
      story: false, // 返台故事或問卷 +150
    },
    taiwanStamps: 0, // 獨立台灣生活體驗章（每次 +50 點，年上限 300 點）
    giftChoice: null, // 'esim' | 'theft' | 'charger' | 'points500'
    safetyStatus: 'pending', // 'pending' | 'departed' | 'safe' | 'late'
    voteChoice: null, // 'swiss' | 'benelux' | 'nordic'
    useSalonVoucher: true, // 每筆訂單限折 1 張（$1,200、效期 6 個月）
    useReferral: false, // 親友推薦折抵（單筆上限 $1,000）
  };
}

function getUser(userId) {
  if (!db.users[userId]) {
    db.users[userId] = createDefaultUser();
    saveDb();
  }
  return db.users[userId];
}

function resetUser(userId) {
  db.users[userId] = createDefaultUser();
  saveDb();
  return db.users[userId];
}

function getTripPoolPoints(user) {
  const raw =
    user.basePoints +
    (user.tasks.stamp ? 300 : 0) +
    (user.tasks.wish ? 150 : 0) +
    (user.tasks.story ? 150 : 0);
  return Math.min(raw, 2000); // 海外單趟嚴格同池封頂 2,000 點
}

function getTaiwanPoints(user) {
  return Math.min(user.taiwanStamps * 50, 300); // 台灣章個人年上限 300 點
}

function getGiftPoints(user) {
  return user.giftChoice === 'points500' ? 500 : 0;
}

function getTotalPoints(user) {
  return getTripPoolPoints(user) + getTaiwanPoints(user) + getGiftPoints(user);
}

function unlockTask(userId, taskKey) {
  const user = getUser(userId);
  const rewardMap = {
    stamp: { label: '首旅開章（夏季奧捷章）', pts: 300 },
    wish: { label: '完成 1 項人生願望打卡', pts: 150 },
    story: { label: '分享旅後故事／完成問卷', pts: 150 },
  };
  const info = rewardMap[taskKey];
  if (!info) return { ok: false, reason: '未知任務' };
  if (user.tasks[taskKey]) {
    return { ok: false, alreadyDone: true, info, user };
  }
  user.tasks[taskKey] = true;
  saveDb();
  return { ok: true, info, user };
}

function addTaiwanStamp(userId) {
  const user = getUser(userId);
  const prevPts = getTaiwanPoints(user);
  user.taiwanStamps += 1;
  const newPts = getTaiwanPoints(user);
  saveDb();
  return {
    user,
    addedPoints: newPts - prevPts,
    capped: newPts === prevPts,
  };
}

function setGiftChoice(userId, choice) {
  const user = getUser(userId);
  user.giftChoice = choice;
  saveDb();
  return user;
}

function setSafetyStatus(userId, status) {
  const user = getUser(userId);
  user.safetyStatus = status;
  saveDb();
  return user;
}

function castVote(userId, optionKey) {
  const user = getUser(userId);
  if (!['swiss', 'benelux', 'nordic'].includes(optionKey)) {
    return { ok: false, votes: db.votes, user };
  }
  if (user.voteChoice && db.votes[user.voteChoice] > 0) {
    db.votes[user.voteChoice] -= 1;
  }
  user.voteChoice = optionKey;
  db.votes[optionKey] = (db.votes[optionKey] || 0) + 1;
  saveDb();
  return { ok: true, votes: db.votes, user };
}

function getVotes() {
  return db.votes;
}

function toggleRedemptionOption(userId, field) {
  const user = getUser(userId);
  if (field === 'salon') user.useSalonVoucher = !user.useSalonVoucher;
  if (field === 'referral') user.useReferral = !user.useReferral;
  saveDb();
  return user;
}

function calculateRedemption(user) {
  const totalPoints = getTotalPoints(user);
  const salonDiscount = user.useSalonVoucher ? 1200 : 0; // 每筆限折 1 張
  const referralDiscount = user.useReferral ? 1000 : 0;  // 親友推薦單筆上限 $1,000
  const rawTotal = salonDiscount + totalPoints + referralDiscount;
  const maxAllowed = 3000; // 單筆優惠併用總上限 NT$3,000（鎖死壓測 5 底線）
  const finalDiscount = Math.min(rawTotal, maxAllowed);
  const remainingPoints = Math.max(0, totalPoints - Math.max(0, finalDiscount - salonDiscount - referralDiscount));
  return {
    salonDiscount,
    totalPoints,
    referralDiscount,
    rawTotal,
    finalDiscount,
    capped: rawTotal > maxAllowed,
    remainingPoints,
  };
}

module.exports = {
  getUser,
  resetUser,
  getTripPoolPoints,
  getTaiwanPoints,
  getGiftPoints,
  getTotalPoints,
  unlockTask,
  addTaiwanStamp,
  setGiftChoice,
  setSafetyStatus,
  castVote,
  getVotes,
  toggleRedemptionOption,
  calculateRedemption,
};

  return module.exports;
})();

const { matchQA } = (() => {
  const module = { exports: {} };
  // 對應企劃書《附錄 A：完整 23 類旅遊 Q&A 知識庫》與雙領隊 P0–P3 分級回覆

const QA_RULES = [
  {
    keywords: ['步數', '走太多', '很累', '長輩', '老人', '爸媽', '省力'],
    category: '第 1／10 類｜行程節奏與長輩適配',
    answer:
      '🌿《四季拾光・自在奧捷 12 天》專為怕累族群與長輩設計：\n' +
      '• 日均目標約 5,720 步、預估車程約 1.2h，取消溫泉城長途拉車。\n' +
      '• 三城 7 晚連泊（布拉格 3、湖區 2、維也納 2），減少打包換飯店。\n' +
      '• 布拉格城堡專車送上最高點「由上往下逛」、哈修塔特搭斜坡纜車免爬山，D4/D10 也可選「安心同行」或回飯店休整！',
  },
  {
    keywords: ['退稅', '免稅', '購物', '買東西'],
    category: '第 19 類｜歐洲購物退稅指南',
    answer:
      '🛍️ 歐洲退稅貼心提醒：\n' +
      '• 奧地利單筆退稅門檻 €75.01、捷克 2,001 CZK。\n' +
      '• LINE 內建合法商家標示與單據填寫教學；Day 11 維也納機場由海外隨團領隊全程協助辦理退稅，並堅持「無強制購物」！',
  },
  {
    keywords: ['防盜', '小偷', '安全', '治安', '手機遺失', '不見'],
    category: '第 7／9 類｜治安防盜與手機遺失備援',
    answer:
      '🛡️ 永信四層安全網保護您：\n' +
      '1. 行前輕奢禮遇 3 選 1 可直接挑選「品牌防盜隨身收納組」。\n' +
      '2. D4/D10 自由活動採「出發報到 → 90 分鐘一鍵平安 → 60/30/15 分鐘集合提醒」（不強制全天候 GPS）。\n' +
      '3. 隨身配發「中英德捷四語防潑水紙本緊急聯絡卡」（載明歐盟 112、海外領隊、台灣 24h 專線與當日飯店地址），就算沒網路或遺失手機也能安全會合！',
  },
  {
    keywords: ['價格', '團費', '多少錢', '小費', '包含', '選配', '透明'],
    category: '第 1 類｜測試售價與全含透明界線',
    answer:
      '💎《四季拾光・自在奧捷 12 天》測試全含售價情境（待試辦驗證）：\n' +
      '• 春／秋：NT$179,900｜夏主力：NT$189,900｜冬聖誕：NT$194,900\n' +
      '• 全含：華航/長榮直飛經濟艙、9 晚精選（6 晚+五星、三城連泊）、領隊司機小費、100% 零中餐四季餐桌、共享 2h 專業旅拍（15 精修）、雙波段相冊、行前禮遇 3 選 1 與雙領隊服務。\n' +
      '• 自願選配（公開價差）：豪經/商務艙升等、湖景房升等、私人旅拍；基本安全絕不另收費。',
  },
  {
    keywords: ['領隊', '管家', '輪班', '雙領隊', '聯絡'],
    category: '第 5 章｜海外隨團領隊＋台灣端輪班管家',
    answer:
      '🤝 雙領隊分時段接力守護：\n' +
      '• 海外隨團領隊（08:00–20:00 CET）：現場導覽、地接協調與突發處置，行前實名亮相不盲抽。\n' +
      '• 台灣端專屬旅行管家（跨團輪班）：早班 09–18、晚班 17–02 CST 處理 LINE 翻譯與諮詢，02–09 CST 緊急電話待命；每日 07:30／20:30 雙向交接。\n' +
      '• 案件目標：P1 迷路/護照遺失 5 分鐘首回、P2 房況/eSIM 15 分鐘、P3 一般查詢 30 分鐘。',
  },
  {
    keywords: ['相冊', '照片', '旅拍', '幾天', '宅配'],
    category: '第 3／6 章｜旅拍與返台雙波段交付',
    answer:
      '📸 雙波段儀式感交付：\n' +
      '• 行程 D3 內含布拉格共享 2h 當地專業旅拍（贈 15 張精修大片）。\n' +
      '• 【第一波｜返台 3 日內】LINE 立即交付完整電子相冊＋團體回顧片，並同步解鎖護照任務點數！\n' +
      '• 【第二波｜返台 14–21 日】宅配手工精裝實體相冊＋銅級 ESG 證書＋實體燙金《人生四季旅人護照》首章。',
  },
  {
    keywords: ['見面會', '大字', '不會用手機', '熟齡', '設定'],
    category: '第 4 章／附錄 B｜90 分鐘見面會與熟齡代設定',
    answer:
      '👓 熟齡友善無障礙承諾：\n' +
      '• 出發前 14 天舉辦「90 分鐘雙領隊行前見面會」（可實體或線上），現場提供不熟悉手機之貴賓「經本人同意一對一代設定」LINE 22–24px 大字版、離線地圖與 eSIM。\n' +
      '• 旅中同步發放紙本精簡手冊與四語緊急聯絡卡，不依賴單一手機！',
  },
  {
    keywords: ['心靈航旅', '俱樂部', '私宴', '台灣活動'],
    category: '第 6 章｜365 天歐洲四季生活俱樂部',
    answer:
      '🥂 365 天生活生態系（付費自償不強迫）：\n' +
      '• 會員四季私宴（德奧義法合作餐廳）、歐陸咖啡與旅拍課程、以及銜接永信既有《心靈航旅 2 日》（NT$17,800–26,800）。\n' +
      '• 參與台灣活動皆核發獨立「台灣生活體驗章＋50 點」（個人年上限 300 點），與海外旅行章分開計算！',
  },
  {
    keywords: ['客訴', '抱怨', '品保', '不滿意'],
    category: '第 22 類｜獨立品保與客訴窗口',
    answer:
      '⚖️ 獨立品保客訴保障：\n' +
      '若對領隊服務、餐宿品質或契約履行有任何疑慮，可透過「獨立品保窗口」直接立案（不經原帶團領隊轉手），總部將於 48 小時內書面回覆並追蹤結案。',
  },
];

function matchQA(text) {
  const lower = (text || '').trim();
  for (const rule of QA_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return `【${rule.category}】\n${rule.answer}`;
    }
  }
  return null;
}

module.exports = { matchQA };

  return module.exports;
})();

const flex = (() => {
  const module = { exports: {} };
  

const FOREST = '#1F4437';
const SAGE = '#3F6E5D';
const GOLD = '#B68B4C';
const CREAM = '#F8F6F1';
const CORAL = '#C85A4A';
const SLATE = '#52605B';

function buildWelcomeFlex() {
  return {
    type: 'flex',
    altText: '歡迎加入「永信・人生四季清單」官方 LINE！',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: FOREST,
        paddingAll: '18px',
        contents: [
          { type: 'text', text: 'YONGSHIN TRAVEL', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: '永信・人生四季清單', color: '#FFFFFF', size: 'xl', weight: 'bold', margin: 'sm' },
          { type: 'text', text: '把想去的地方，變成走過的風景。', color: '#D9E7E0', size: 'sm', margin: 'xs', wrap: true },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CREAM,
        spacing: 'md',
        paddingAll: '16px',
        contents: [
          {
            type: 'text',
            text: '首發《四季拾光・自在奧捷 12 天》\n「跟團的安心，自由探索的自在。」',
            weight: 'bold',
            size: 'sm',
            color: FOREST,
            wrap: true,
          },
          {
            type: 'text',
            text: '本帳號整合：旅行偏好互動工具、四季成團燈號、行前禮遇 3 選 1、雙領隊安全回報與四語緊急卡，以及「護照 × 任務 × 錢包」三合一會員中心！',
            size: 'xs',
            color: SLATE,
            wrap: true,
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'button',
            style: 'primary',
            color: FOREST,
            action: { type: 'postback', label: '🛂 開啟「護照 × 點數錢包」', data: 'action=member' },
          },
          {
            type: 'button',
            style: 'secondary',
            action: { type: 'postback', label: '🧭 玩 1 分鐘旅行偏好互動工具', data: 'action=quiz' },
          },
          {
            type: 'button',
            style: 'link',
            color: GOLD,
            action: { type: 'postback', label: '🟢 查看四季奧捷 12 天與成團燈號', data: 'action=seasons' },
          },
        ],
      },
    },
  };
}

function buildSeasonsCarousel() {
  const seasons = [
    {
      title: '春｜花開拾光',
      sub: '3–5 月｜正式年 6 團',
      price: 'NT$179,900',
      status: '🟡 已報 10 人（已成團・剩 5 席）',
      desc: '米拉貝爾與熊布朗皇家花園繁花、復活節市集、白蘆筍春日歐陸餐桌。',
      color: '#B86B77',
    },
    {
      title: '夏｜童話拾光 ★試辦主力',
      sub: '6–8 月｜正式年 10 團',
      price: 'NT$189,900',
      status: '🟢 試辦第 1 團剩 3 席（已報 13 人）',
      desc: 'CK 五瓣玫瑰節、越境德國國王湖電動船鏡面倒影、現烤燻鱒魚湖畔餐桌。',
      color: '#3F6E5D',
    },
    {
      title: '秋｜金秋拾光',
      sub: '9–11 月｜正式年 6 團',
      price: 'NT$179,900',
      status: '🟡 已報 9 人（差 1 人達最低成團）',
      desc: '瓦豪河谷金色葡萄園秋收、布拉格光影節、酒莊新酒品酒私宴。',
      color: '#B68B4C',
    },
    {
      title: '冬｜雪夜拾光',
      sub: '聖誕檔｜正式年 6 團',
      price: 'NT$194,900',
      status: '🟢 已報 11 人（已成團・含湖區備案）',
      desc: '精選布拉格與維也納代表性聖誕市集、正裝宮廷音樂會、熱紅酒慢燉晚宴。',
      color: '#587A9E',
    },
  ];

  return {
    type: 'flex',
    altText: '四季拾光・自在奧捷 12 天｜測試售價與即時成團燈號',
    contents: {
      type: 'carousel',
      contents: seasons.map((s) => ({
        type: 'bubble',
        size: 'kilo',
        header: {
          type: 'box',
          layout: 'vertical',
          backgroundColor: s.color,
          paddingAll: '14px',
          contents: [
            { type: 'text', text: s.title, color: '#FFFFFF', weight: 'bold', size: 'md', wrap: true },
            { type: 'text', text: s.sub, color: '#F8F6F1', size: 'xs', margin: 'xs' },
            { type: 'text', text: `${s.price}（測試售價）`, color: '#FFFFFF', weight: 'bold', size: 'lg', margin: 'sm' },
          ],
        },
        body: {
          type: 'box',
          layout: 'vertical',
          spacing: 'sm',
          contents: [
            { type: 'text', text: s.status, color: FOREST, weight: 'bold', size: 'xs', wrap: true },
            { type: 'text', text: s.desc, color: SLATE, size: 'xs', wrap: true },
            { type: 'text', text: '✔ 雙點直飛・三城 7 晚連泊・日均 5,720 步・全含小費與 2h 旅拍', color: '#707A76', size: 'xxs', wrap: true, margin: 'sm' },
          ],
        },
        footer: {
          type: 'box',
          layout: 'vertical',
          spacing: 'xs',
          contents: [
            {
              type: 'button',
              style: 'primary',
              color: FOREST,
              height: 'sm',
              action: { type: 'postback', label: '查看 12 天精選規格', data: 'action=itinerary' },
            },
            {
              type: 'button',
              style: 'secondary',
              height: 'sm',
              action: { type: 'postback', label: '先預約沙龍驗貨 (+50點)', data: 'action=salon' },
            },
          ],
        },
      })),
    },
  };
}

function buildQuizFlex() {
  return {
    type: 'flex',
    altText: '旅行偏好互動工具（非專業心理測驗）',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: SAGE,
        paddingAll: '16px',
        contents: [
          { type: 'text', text: '旅行偏好互動引導工具〔非心理測驗〕', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: '你是哪一種人生收藏家？', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'text',
            text: '這趟 12 天歐洲旅行，你最想珍藏哪一種畫面？（點選立即配對專屬季節與實名領隊 IP）',
            size: 'sm',
            color: FOREST,
            weight: 'bold',
            wrap: true,
          },
          {
            type: 'text',
            text: '註：本工具為旅行風格偏好配對，絕不宣稱為專業心理測驗。',
            size: 'xxs',
            color: SLATE,
            wrap: true,
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '☀️ 清晨無人查理大橋＋國王湖旅拍', data: 'action=quiz_res&type=time' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '🍁 瓦豪酒莊品酒私宴＋百年咖啡廳', data: 'action=quiz_res&type=beauty' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '❄️ 維也納聖誕市集＋正裝宮廷音樂會', data: 'action=quiz_res&type=happiness' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '🌸 皇家花園慢走＋布拉格半自主探店', data: 'action=quiz_res&type=freedom' } },
        ],
      },
    },
  };
}

function buildGiftFlex(user) {
  const labels = {
    esim: '① 歐洲 12 日高速 eSIM',
    theft: '② 品牌防盜隨身收納組',
    charger: '③ 歐規萬國多孔快充組',
    points500: '④ 已一鍵轉換 500 點會員點數',
  };
  const chosenText = user.giftChoice ? `目前選擇：${labels[user.giftChoice]}` : '尚未選擇（出發前 7 天前可隨時更改）';

  return {
    type: 'flex',
    altText: '行前輕奢禮遇 3 選 1（或一鍵換 500 點）',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: GOLD,
        paddingAll: '16px',
        contents: [
          { type: 'text', text: '價值 NT$500｜四語安全卡不佔名額', color: '#FFF7E8', size: 'xs', weight: 'bold' },
          { type: 'text', text: '行前輕奢禮遇 3 選 1', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          { type: 'text', text: chosenText, weight: 'bold', size: 'sm', color: FOREST, wrap: true },
          {
            type: 'text',
            text: '免拆帳找零！請任選 1 項實用裝備於桃園機場領取，或點選第 4 項「一鍵轉入 500 點」至您的 LINE 錢包（價值 $500）。',
            size: 'xs',
            color: SLATE,
            wrap: true,
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: user.giftChoice === 'esim' ? 'primary' : 'secondary', color: user.giftChoice === 'esim' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '① 歐洲 12 日高速 eSIM', data: 'action=gift_pick&choice=esim' } },
          { type: 'button', style: user.giftChoice === 'theft' ? 'primary' : 'secondary', color: user.giftChoice === 'theft' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '② 品牌防盜隨身收納組', data: 'action=gift_pick&choice=theft' } },
          { type: 'button', style: user.giftChoice === 'charger' ? 'primary' : 'secondary', color: user.giftChoice === 'charger' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '③ 歐規萬國多孔快充組', data: 'action=gift_pick&choice=charger' } },
          { type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'postback', label: '④ 一鍵轉換 500 點入 LINE 錢包', data: 'action=gift_pick&choice=points500' } },
        ],
      },
    },
  };
}

function buildMemberCenterFlex(user) {
  const tripPool = store.getTripPoolPoints(user);
  const taiwanPts = store.getTaiwanPoints(user);
  const giftPts = store.getGiftPoints(user);
  const totalPts = store.getTotalPoints(user);

  const taskRow = (done, title, pts) => ({
    type: 'box',
    layout: 'horizontal',
    contents: [
      { type: 'text', text: `${done ? '✅' : '⬜'} ${title}`, size: 'xs', color: done ? SAGE : '#333333', flex: 3, wrap: true },
      { type: 'text', text: done ? `已領 +${pts}` : `+${pts} 點`, size: 'xs', weight: 'bold', color: done ? SAGE : GOLD, align: 'end', flex: 1 },
    ],
  });

  return {
    type: 'flex',
    altText: `人生四季・會員中心｜可用 ${totalPts.toLocaleString()} 點`,
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: FOREST,
        paddingAll: '16px',
        contents: [
          {
            type: 'box',
            layout: 'horizontal',
            contents: [
              { type: 'text', text: '人生四季・會員中心（三合一）', color: '#E4C998', size: 'xs', weight: 'bold', flex: 3 },
              { type: 'text', text: '1點=NT$1', color: '#D9E7E0', size: 'xxs', align: 'end', flex: 1 },
            ],
          },
          { type: 'text', text: `${totalPts.toLocaleString()} 點`, color: '#FFFFFF', size: 'xxl', weight: 'bold', margin: 'sm' },
          {
            type: 'text',
            text: `海外同池 ${tripPool}/2,000 ＋ 台灣章 ${taiwanPts}/300 ＋ 禮遇換點 ${giftPts}`,
            color: '#D9E7E0',
            size: 'xxs',
            wrap: true,
            margin: 'xs',
          },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CREAM,
        spacing: 'sm',
        paddingAll: '14px',
        contents: [
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFFFFF',
            cornerRadius: '10px',
            paddingAll: '10px',
            spacing: 'xs',
            contents: [
              { type: 'text', text: '🛂 雙軌旅人護照進度', weight: 'bold', size: 'xs', color: FOREST },
              { type: 'text', text: '• 主軌（跨國歐洲四季）：1 / 4 季【☀️ 夏・奧捷 ✓】', size: 'xs', color: '#222826', wrap: true },
              { type: 'text', text: `• 獨立台灣生活體驗章：${user.taiwanStamps} 枚（與海外章嚴格分開）`, size: 'xs', color: SLATE, wrap: true },
              { type: 'text', text: '★ 集滿 4 枚海外章：第 4 趟額外贈 +2,000 點＋夥伴 VIP 禮遇', size: 'xxs', color: GOLD, wrap: true },
            ],
          },
          {
            type: 'box',
            layout: 'vertical',
            backgroundColor: '#FFFFFF',
            cornerRadius: '10px',
            paddingAll: '10px',
            spacing: 'xs',
            contents: [
              { type: 'text', text: '🎯 護照任務解鎖（同池封頂 2,000 點防膨脹）', weight: 'bold', size: 'xs', color: FOREST },
              taskRow(true, '基本出團回饋（自動入帳）', 1400),
              taskRow(user.tasks.stamp, '首旅開章（夏季奧捷章）', 300),
              taskRow(user.tasks.wish, '完成 1 項人生願望打卡', 150),
              taskRow(user.tasks.story, '返台故事分享／問卷', 150),
            ],
          },
          {
            type: 'text',
            text: '💡 折抵防線：每筆限折 1 張沙龍券（$1,200），且沙龍＋點數＋推薦併用總上限 NT$3,000／筆。',
            size: 'xxs',
            color: CORAL,
            wrap: true,
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          ...(!user.tasks.stamp
            ? [{ type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'postback', label: '領取：首旅開章 +300 點', data: 'action=task&key=stamp' } }]
            : []),
          ...(!user.tasks.wish
            ? [{ type: 'button', style: 'primary', color: SAGE, height: 'sm', action: { type: 'postback', label: '領取：完成人生願望 +150 點', data: 'action=task&key=wish' } }]
            : []),
          ...(!user.tasks.story
            ? [{ type: 'button', style: 'primary', color: SAGE, height: 'sm', action: { type: 'postback', label: '領取：旅後故事問卷 +150 點', data: 'action=task&key=story' } }]
            : []),
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🧮 試算下趟折抵（檢核 $3,000 上限）', data: 'action=redeem_calc' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '🏅 模擬沙龍掃碼（台灣章 +50 點）', data: 'action=taiwan_stamp' } },
        ],
      },
    },
  };
}

function buildRedeemCalcFlex(user) {
  const r = store.calculateRedemption(user);
  return {
    type: 'flex',
    altText: `下趟折抵試算：本筆實際可折抵 NT$${r.finalDiscount.toLocaleString()}`,
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: FOREST,
        paddingAll: '14px',
        contents: [
          { type: 'text', text: '透明折抵與財務防線試算', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: `本筆實折 NT$${r.finalDiscount.toLocaleString()}`, color: '#FFFFFF', size: 'xl', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          { type: 'text', text: `• 沙龍折抵券（限 1 張）：${user.useSalonVoucher ? 'NT$1,200 ✓' : '未使用'}`, size: 'xs', color: '#222826' },
          { type: 'text', text: `• 會員錢包點數餘額：NT$${r.totalPoints.toLocaleString()}`, size: 'xs', color: '#222826' },
          { type: 'text', text: `• 親友推薦折抵（單筆上限）：${user.useReferral ? 'NT$1,000 ✓' : '未使用'}`, size: 'xs', color: '#222826' },
          { type: 'separator', margin: 'sm' },
          { type: 'text', text: `原始合計：NT$${r.rawTotal.toLocaleString()}`, size: 'xs', color: SLATE },
          {
            type: 'text',
            text: r.capped
              ? `⚠️ 已觸及單筆併用總上限 NT$3,000！系統自動鎖定折抵 $3,000，未用點數（約 ${r.remainingPoints.toLocaleString()} 點）完整保留於錢包！`
              : '✅ 未觸及單筆併用上限 NT$3,000，可全額折抵！',
            size: 'xs',
            color: r.capped ? CORAL : SAGE,
            weight: 'bold',
            wrap: true,
          },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${user.useSalonVoucher ? '取消' : '勾選'} 沙龍券 $1,200`, data: 'action=toggle_redeem&field=salon' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${user.useReferral ? '取消' : '勾選'} 親友推薦 $1,000`, data: 'action=toggle_redeem&field=referral' } },
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '返回「護照 × 點數錢包」', data: 'action=member' } },
        ],
      },
    },
  };
}

function buildSafetyFlex(user) {
  const statusLabels = {
    pending: '尚未出發報到（D4 布拉格集合時間 17:30）',
    departed: '✅ 已出發報到（將推播 60/30/15 分鐘集合提醒）',
    safe: '✅ 已一鍵平安回報（雙領隊同步收到）',
    late: '⏰ 已通知可能晚到（台灣管家已協調安全計程車會合）',
  };
  return {
    type: 'flex',
    altText: '旅中安全回報 SOP 與四語緊急聯絡卡',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CORAL,
        paddingAll: '14px',
        contents: [
          { type: 'text', text: '雙領隊安全網・不採全天候強制 GPS', color: '#FFE8E4', size: 'xs', weight: 'bold' },
          { type: 'text', text: '自由活動安全回報 SOP', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          { type: 'text', text: `狀態：${statusLabels[user.safetyStatus] || statusLabels.pending}`, weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: '• 海外領隊（08–20 CET）＋台灣端輪班管家（早 09–18／晚 17–02 CST）\n• P1 迷路／護照遺失 5 分鐘首回目標；逾集合 10 分鐘立即電話＋LINE 交叉追蹤。', size: 'xs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '1. 出發報到（17:30 集合）', data: 'action=safety_set&status=departed' } },
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '2. ✅ 我目前平安（一鍵回報）', data: 'action=safety_set&status=safe' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '3. ⏰ 我可能會晚到（替代交通）', data: 'action=safety_set&status=late' } },
          { type: 'button', style: 'primary', color: CORAL, height: 'sm', action: { type: 'postback', label: '4. 🚨 開啟中英德捷四語緊急卡', data: 'action=emergency_card' } },
        ],
      },
    },
  };
}

function buildEmergencyCardFlex() {
  return {
    type: 'flex',
    altText: '中英德捷四語防潑水緊急聯絡卡（歐盟 112）',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CORAL,
        paddingAll: '14px',
        contents: [
          { type: 'text', text: '無網路／手機遺失備援・不佔禮遇 3 選 1', color: '#FFE8E4', size: 'xxs', weight: 'bold' },
          { type: 'text', text: '🚨 四語防潑水緊急聯絡卡', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          { type: 'text', text: '• P0 歐盟警消救護通用：112（立即直撥）\n• 海外隨團領隊：+420 777-XXX-XXX\n• 台灣 24h 緊急專線：+886 2-2508-XXXX\n• 當日連泊飯店：Old Town 5★ Hotel, Praha 1', size: 'xs', color: '#222826', wrap: true },
          { type: 'separator' },
          {
            type: 'text',
            text: '【請直接出示給飯店或店家協助聯絡】\nEN: I am a tourist from Taiwan. Please help me call my tour leader.\nDE: Ich bin Tourist aus Taiwan. Bitte rufen Sie meinen Reiseleiter an.\nCS: Jsem turista z Tchaj-wanu. Prosím, zavolejte mému průvodci.',
            size: 'xs',
            color: FOREST,
            wrap: true,
          },
        ],
      },
    },
  };
}

function buildSalonAndVoteFlex(user, votes) {
  const total = Math.max(1, (votes.swiss || 0) + (votes.benelux || 0) + (votes.nordic || 0));
  const pct = (n) => `${Math.round(((n || 0) / total) * 100)}%`;

  return {
    type: 'flex',
    altText: '四季文化沙龍掃碼集章與下一季共創票選',
    contents: {
      type: 'bubble',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: '#587A9E',
        paddingAll: '14px',
        contents: [
          { type: 'text', text: '365 天生活生態 × 透明期待感', color: '#E8F0F8', size: 'xs', weight: 'bold' },
          { type: 'text', text: '四季文化沙龍 ＆ 下一季票選', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        spacing: 'sm',
        contents: [
          {
            type: 'text',
            text: '🍷 四季歐陸文化沙龍（NT$1,200／20人場）\n可獨立參加、附無酒精選項；現場掃 QR 核發「台灣生活體驗章 +50 點」，報團限折 1 張（效期 6 個月）。',
            size: 'xs',
            color: SLATE,
            wrap: true,
          },
          { type: 'separator' },
          { type: 'text', text: '🗳️ 下一季線索預告 × 會員共創票選（即時票數）', weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: `1. 秋・瑞士景觀列車 14 天：${votes.swiss} 票 (${pct(votes.swiss)})`, size: 'xs', color: '#222826' },
          { type: 'text', text: `2. 春・荷比鬱金香花園 12 天：${votes.benelux} 票 (${pct(votes.benelux)})`, size: 'xs', color: '#222826' },
          { type: 'text', text: `3. 夏・北歐峽灣慢旅 12 天：${votes.nordic} 票 (${pct(votes.nordic)})`, size: 'xs', color: '#222826' },
          { type: 'text', text: '※ 所有新路線均公開目的地、完整行程與透明售價後才開放報名。', size: 'xxs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🏅 模擬沙龍現場掃碼（+50 點）', data: 'action=taiwan_stamp' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${user.voteChoice === 'swiss' ? '✓ ' : ''}投給：秋・瑞士 14 天`, data: 'action=vote&opt=swiss' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${user.voteChoice === 'benelux' ? '✓ ' : ''}投給：春・荷比鬱金香 12 天`, data: 'action=vote&opt=benelux' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${user.voteChoice === 'nordic' ? '✓ ' : ''}投給：夏・北歐峽灣 12 天`, data: 'action=vote&opt=nordic' } },
        ],
      },
    },
  };
}

module.exports = {
  buildWelcomeFlex,
  buildSeasonsCarousel,
  buildQuizFlex,
  buildGiftFlex,
  buildMemberCenterFlex,
  buildRedeemCalcFlex,
  buildSafetyFlex,
  buildEmergencyCardFlex,
  buildSalonAndVoteFlex,
};

  return module.exports;
})();

const { ensureDefaultRichMenu } = (() => {
  const module = { exports: {} };
  


const MENU_NAME = '永信・人生四季清單主選單';
const IMG_PATH = path.join(__dirname, 'richmenu_main.jpg');

const RICH_MENU_OBJECT = {
  size: { width: 2500, height: 1686 },
  selected: true,
  name: MENU_NAME,
  chatBarText: '開啟永信・人生四季服務選單',
  areas: [
    {
      bounds: { x: 0, y: 0, width: 833, height: 843 },
      action: { type: 'postback', label: '旅行偏好工具', data: 'action=quiz', displayText: '開啟旅行偏好互動工具' },
    },
    {
      bounds: { x: 833, y: 0, width: 834, height: 843 },
      action: { type: 'postback', label: '四季奧捷與燈號', data: 'action=seasons', displayText: '查看四季奧捷與成團燈號' },
    },
    {
      bounds: { x: 1667, y: 0, width: 833, height: 843 },
      action: { type: 'postback', label: '行前禮遇 3 選 1', data: 'action=gift', displayText: '查看行前輕奢禮遇 3 選 1' },
    },
    {
      bounds: { x: 0, y: 843, width: 833, height: 843 },
      action: { type: 'postback', label: '護照與點數錢包', data: 'action=member', displayText: '開啟人生四季・會員中心' },
    },
    {
      bounds: { x: 833, y: 843, width: 834, height: 843 },
      action: { type: 'postback', label: '安全回報與緊急卡', data: 'action=safety', displayText: '開啟旅中安全回報與緊急卡' },
    },
    {
      bounds: { x: 1667, y: 843, width: 833, height: 843 },
      action: { type: 'postback', label: '文化沙龍與票選', data: 'action=salon', displayText: '查看四季文化沙龍與下一季票選' },
    },
  ],
};

async function ensureDefaultRichMenu(token) {
  if (!token || !fs.existsSync(IMG_PATH)) {
    return { skipped: true, reason: 'no token or richmenu_main.jpg uploaded via LINE Manager instead' };
  }

  // 1. Check existing menus to avoid duplicates on restart
  const listRes = await fetch('https://api.line.me/v2/bot/richmenu/list', {
    headers: { Authorization: `Bearer ${token}` },
  });
  let richMenuId = null;
  if (listRes.ok) {
    const listData = await listRes.json();
    const existing = (listData.richmenus || []).find((m) => m.name === MENU_NAME);
    if (existing) {
      richMenuId = existing.richMenuId;
    }
  }

  // 2. Create & upload artwork if not already present
  if (!richMenuId) {
    const createRes = await fetch('https://api.line.me/v2/bot/richmenu', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(RICH_MENU_OBJECT),
    });
    const createData = await createRes.json();
    if (!createRes.ok) {
      throw new Error(`建立圖文選單失敗：${JSON.stringify(createData)}`);
    }
    richMenuId = createData.richMenuId;

    const imgBuffer = fs.readFileSync(IMG_PATH);
    const uploadRes = await fetch(`https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'image/jpeg',
      },
      body: imgBuffer,
    });
    if (!uploadRes.ok) {
      throw new Error(`上傳圖片失敗：${await uploadRes.text()}`);
    }
  }

  // 3. Set as default Rich Menu for all users
  const defaultRes = await fetch(`https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!defaultRes.ok) {
    throw new Error(`設定預設選單失敗：${await defaultRes.text()}`);
  }
  return { ok: true, richMenuId };
}

module.exports = { ensureDefaultRichMenu, RICH_MENU_OBJECT };

  return module.exports;
})();








const channelSecret = process.env.LINE_CHANNEL_SECRET || '';
const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN || '';

const config = {
  channelSecret,
  channelAccessToken,
};

const client = channelAccessToken
  ? new line.messagingApi.MessagingApiClient({ channelAccessToken })
  : null;

const app = express();

app.get('/', (req, res) => {
  res.status(200).send(
    '永信・人生四季清單 LINE 官方帳號機器人運行中！Webhook 路徑：/webhook'
  );
});

app.get('/health', (req, res) => {
  res.status(200).json({
    ok: true,
    service: 'yongshin-line-bot',
    configured: Boolean(channelSecret && channelAccessToken),
  });
});

function parseQuery(dataStr) {
  const params = new URLSearchParams(dataStr || '');
  const obj = {};
  for (const [k, v] of params.entries()) obj[k] = v;
  return obj;
}

function buildQuizResultText(type) {
  const map = {
    time: '✨【時光收藏家｜推薦：夏・童話拾光（試辦主力）】\n最適合清晨無人查理大橋、國王湖電動船鏡面倒影與布拉格共享 2h 專業旅拍（贈 15 張精修大片）！\n搭配實名領隊：王明德（16 年歐線資歷）。',
    beauty: '✨【美好收藏家｜推薦：秋・金秋拾光】\n最適合瓦豪河谷金色葡萄園品酒私宴、百年帝國咖啡館午茶與零中餐歐陸餐桌！',
    happiness: '✨【幸福收藏家｜推薦：冬・雪夜拾光】\n最適合精選布拉格與維也納代表性聖誕市集（不重複逛膩）、熱紅酒與正裝宮廷音樂會！',
    freedom: '✨【自由收藏家｜推薦：春・花開拾光】\n最適合皇家花園繁花慢走，並在 D4 布拉格＆D10 維也納享受 3.5 小時半自主三選一！',
  };
  return (
    (map[type] || map.time) +
    '\n\n💡 建議先報名一場 NT$1,200 四季文化沙龍先驗貨，參加即獲「台灣生活體驗章 +50 點」，報團可折抵 1 張！'
  );
}

function buildItineraryText() {
  return (
    '📖《四季拾光・自在奧捷 12 天》精選慢旅規格：\n' +
    '• D1 台北✈布拉格｜華航/長榮直飛，領四語緊急卡與行前禮遇 3 選 1\n' +
    '• D2–D4 布拉格舊城五星連泊 3 晚｜遊船省腿力、城堡由上往下逛、D3 共享 2h 專業旅拍、D4 半自主三選一＋€50 餐金\n' +
    '• D5 百威→CK 舊城內住宿｜中停切半車程，17:30 獨享無人彩繪塔夕陽\n' +
    '• D6–D7 德國國王湖→湖區五星連泊 2 晚｜電動船＋燻鱒魚、哈修塔特搭斜坡纜車登天空步道免爬山\n' +
    '• D8 薩爾茲堡→瓦豪酒鄉｜纜車登要塞＋酒莊四季私宴\n' +
    '• D9–D10 維也納五星連泊 2 晚｜熊布朗宮快通、宮廷音樂會、D10 半自主三選一＋米推告別晚宴\n' +
    '• D11 維也納✈台北｜領隊全程協助機場退稅\n' +
    '• D12 返台雙波段交付｜3 日內 LINE 電子相冊與回顧片（解鎖護照點數）＋14–21 日宅配精裝實體相冊與護照首章！'
  );
}

function handleEventLogic(event) {
  const userId = (event.source && event.source.userId) || 'demo-user';

  if (event.type === 'follow') {
    store.getUser(userId);
    return [flex.buildWelcomeFlex()];
  }

  if (event.type === 'postback') {
    const q = parseQuery(event.postback.data);
    const user = store.getUser(userId);

    switch (q.action) {
      case 'member':
        return [flex.buildMemberCenterFlex(user)];
      case 'quiz':
        return [flex.buildQuizFlex()];
      case 'quiz_res':
        return [
          { type: 'text', text: buildQuizResultText(q.type) },
          flex.buildSeasonsCarousel(),
        ];
      case 'seasons':
        return [flex.buildSeasonsCarousel()];
      case 'itinerary':
        return [{ type: 'text', text: buildItineraryText() }];
      case 'gift':
        return [flex.buildGiftFlex(user)];
      case 'gift_pick': {
        const updated = store.setGiftChoice(userId, q.choice);
        const msg =
          q.choice === 'points500'
            ? `🎁 已為您將行前禮遇一鍵轉換為「500 點會員點數」！目前 LINE 錢包共有 ${store.getTotalPoints(updated).toLocaleString()} 點可用。`
            : '🎁 已登記您的行前輕奢禮遇，將於 Day 1 桃園機場報到櫃檯親手交付！（四語紙本緊急聯絡卡另行配發，不佔名額）';
        return [{ type: 'text', text: msg }, flex.buildGiftFlex(updated)];
      }
      case 'task': {
        const res = store.unlockTask(userId, q.key);
        const notice = res.ok
          ? `🎉 完成「${res.info.label}」＋${res.info.pts} 點已入帳！（海外單趟同池封頂 2,000 點，目前總計 ${store.getTotalPoints(res.user).toLocaleString()} 點）`
          : `✅ 您已完成過「${res.info ? res.info.label : '該任務'}」，同一趟旅行不重複發放任務點數。`;
        return [{ type: 'text', text: notice }, flex.buildMemberCenterFlex(res.user || user)];
      }
      case 'taiwan_stamp': {
        const res = store.addTaiwanStamp(userId);
        const notice = res.capped
          ? `🏅 已核發第 ${res.user.taiwanStamps} 枚「台灣生活體驗章」！本年度台灣章回饋已達個人上限 300 點，仍持續為您記錄生活足跡。`
          : `🏅 現場掃碼成功！核發第 ${res.user.taiwanStamps} 枚「台灣生活體驗章」並立即入帳 +${res.addedPoints} 點（目前錢包共 ${store.getTotalPoints(res.user).toLocaleString()} 點）。`;
        return [{ type: 'text', text: notice }, flex.buildMemberCenterFlex(res.user)];
      }
      case 'redeem_calc':
        return [flex.buildRedeemCalcFlex(user)];
      case 'toggle_redeem': {
        const updated = store.toggleRedemptionOption(userId, q.field);
        return [flex.buildRedeemCalcFlex(updated)];
      }
      case 'safety':
        return [flex.buildSafetyFlex(user)];
      case 'safety_set': {
        const updated = store.setSafetyStatus(userId, q.status);
        const textMap = {
          departed: '✅ 已記錄「出發報到」！我們將於集合前 60 / 30 / 15 分鐘自動提醒您。',
          safe: '✅ 已收到「一鍵平安回報」！海外領隊與台灣端輪班管家已同步確認。',
          late: '⏰ 已通知您可能晚到！台灣管家已立即啟動安全替代計程車會合協助，切勿奔跑。',
        };
        return [{ type: 'text', text: textMap[q.status] || '已更新狀態。' }, flex.buildSafetyFlex(updated)];
      }
      case 'emergency_card':
        return [flex.buildEmergencyCardFlex()];
      case 'salon':
        return [flex.buildSalonAndVoteFlex(user, store.getVotes())];
      case 'vote': {
        const res = store.castVote(userId, q.opt);
        return [
          { type: 'text', text: '🗳️ 感謝參與「下一季線索預告 × 會員共創票選」！完整行程與透明售價公開後將第一時間通知您。' },
          flex.buildSalonAndVoteFlex(res.user, res.votes),
        ];
      }
      default:
        return [flex.buildWelcomeFlex()];
    }
  }

  if (event.type === 'message' && event.message.type === 'text') {
    const txt = (event.message.text || '').trim();
    const user = store.getUser(userId);

    if (txt.includes('重置')) {
      const fresh = store.resetUser(userId);
      return [{ type: 'text', text: '🔄 已為您重置體驗狀態（恢復 1,400 基本點與未解鎖任務），方便重新 Demo！' }, flex.buildMemberCenterFlex(fresh)];
    }
    if (txt.includes('護照') || txt.includes('點數') || txt.includes('會員') || txt.includes('錢包')) {
      return [flex.buildMemberCenterFlex(user)];
    }
    if (txt.includes('偏好') || txt.includes('測驗') || txt.includes('收藏家')) {
      return [flex.buildQuizFlex()];
    }
    if (txt.includes('四季') || txt.includes('燈號') || txt.includes('奧捷') || txt.includes('行程')) {
      return [flex.buildSeasonsCarousel()];
    }
    if (txt.includes('禮遇') || txt.includes('3選1') || txt.includes('3 選 1') || txt.includes('eSIM')) {
      return [flex.buildGiftFlex(user)];
    }
    if (txt.includes('緊急') || txt.includes('四語') || txt.includes('112')) {
      return [flex.buildEmergencyCardFlex()];
    }
    if (txt.includes('回報') || txt.includes('平安') || txt.includes('半自主')) {
      return [flex.buildSafetyFlex(user)];
    }
    if (txt.includes('沙龍') || txt.includes('票選') || txt.includes('下一季')) {
      return [flex.buildSalonAndVoteFlex(user, store.getVotes())];
    }

    const qaReply = matchQA(txt);
    if (qaReply) {
      return [{ type: 'text', text: qaReply }];
    }

    return [
      {
        type: 'text',
        text:
          `已收到您的訊息「${txt}」✨\n` +
          '您可以點擊下方 6 格圖文選單，或輸入關鍵字體驗功能：\n' +
          '「護照」「偏好」「四季」「禮遇」「安全回報」「緊急卡」「沙龍」「步數」「退稅」「防盜」「重置」',
      },
    ];
  }

  return [];
}

if (channelSecret) {
  app.post('/webhook', line.middleware(config), async (req, res) => {
    try {
      const events = req.body.events || [];
      await Promise.all(
        events.map(async (event) => {
          const messages = handleEventLogic(event);
          if (messages.length > 0 && event.replyToken && client) {
            await client.replyMessage({
              replyToken: event.replyToken,
              messages: messages.slice(0, 5),
            });
          }
        })
      );
      res.status(200).json({ ok: true });
    } catch (err) {
      console.error('[webhook] error:', err);
      res.status(500).json({ error: 'Webhook processing error' });
    }
  });
} else {
  app.post('/webhook', express.json(), (req, res) => {
    res.status(503).json({
      error: '尚未設定 LINE_CHANNEL_SECRET 與 LINE_CHANNEL_ACCESS_TOKEN 環境變數',
    });
  });
}

if (require.main === module) {
  
  const port = process.env.PORT || 3000;
  app.listen(port, () => {
    console.log(`✅ 永信 LINE Bot 伺服器啟動於 http://localhost:${port}`);
    console.log(`   Webhook 端點：/webhook | 健康檢查：/health`);
    if (channelAccessToken) {
      ensureDefaultRichMenu(channelAccessToken)
        .then((res) => console.log('✅ 自動檢查／安裝 6 格圖文選單完成:', res))
        .catch((err) => console.error('⚠️ 自動安裝圖文選單失敗（請確認 Token 是否正確）:', err.message));
    }
  });
}

module.exports = { app, handleEventLogic };

