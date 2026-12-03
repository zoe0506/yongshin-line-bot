// 永信・人生四季清單 × 四季拾光・自在奧捷 12 天｜官方 LINE Bot 全功能升級版
// 100% 同步影片原型：4 大旅程階段（24 項完整功能）＋ 原生 LINE Flex 卡片 ＋ 內建手機互動頁 (/app，含熟齡大字版 24px)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const line = require('@line/bot-sdk');

const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL || 'https://yongshin-line-bot-1.onrender.com').replace(/\/$/, '');
const channelSecret = process.env.LINE_CHANNEL_SECRET || '';
const channelAccessToken = process.env.LINE_CHANNEL_ACCESS_TOKEN || '';

const FOREST = '#1F4437';
const SAGE = '#3F6E5D';
const GOLD = '#B68B4C';
const CREAM = '#F8F6F1';
const CORAL = '#C85A4A';
const SLATE = '#52605B';
const WINTER = '#587A9E';

// =========================================================================
// 1. 會員護照 × 點數錢包 × 票選資料引擎（100% 遵循重算財務防線）
// =========================================================================
const DATA_FILE = path.join(__dirname, 'users.json');
const DEFAULT_DB = {
  users: {},
  votes: { swiss: 12, benelux: 8, nordic: 5 },
};

function loadDb() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      return { users: parsed.users || {}, votes: { ...DEFAULT_DB.votes, ...(parsed.votes || {}) } };
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_DB));
}

let db = loadDb();
function saveDb() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch (e) {}
}

function createDefaultUser() {
  return {
    basePoints: 1400,
    overseasSeasons: ['summer'],
    tasks: { stamp: false, wish: false, story: false },
    taiwanStamps: 0,
    giftChoice: null,
    safetyStatus: 'pending',
    voteChoice: null,
    useSalonVoucher: true,
    usePointsRedeem: true,
    useReferral: false,
    checklists: { passport: true, diet: true, briefing: false, offlineMap: false },
  };
}

function getUser(uid) {
  if (!db.users[uid]) {
    db.users[uid] = createDefaultUser();
    saveDb();
  }
  return db.users[uid];
}

function resetUser(uid) {
  db.users[uid] = createDefaultUser();
  saveDb();
  return db.users[uid];
}

function getTripPoolPoints(u) {
  const raw = u.basePoints + (u.tasks.stamp ? 300 : 0) + (u.tasks.wish ? 150 : 0) + (u.tasks.story ? 150 : 0);
  return Math.min(raw, 2000);
}
function getTaiwanPoints(u) { return Math.min(u.taiwanStamps * 50, 300); }
function getGiftPoints(u) { return u.giftChoice === 'points500' ? 500 : 0; }
function getTotalPoints(u) { return getTripPoolPoints(u) + getTaiwanPoints(u) + getGiftPoints(u); }

function calculateRedemption(u) {
  const totalPoints = getTotalPoints(u);
  const salonDiscount = u.useSalonVoucher ? 1200 : 0;
  const ptsUse = u.usePointsRedeem !== false ? totalPoints : 0;
  const referralDiscount = u.useReferral ? 1000 : 0;
  const rawTotal = salonDiscount + ptsUse + referralDiscount;
  const finalDiscount = Math.min(rawTotal, 3000);
  const remainingPoints = Math.max(0, totalPoints - Math.max(0, finalDiscount - salonDiscount - referralDiscount));
  return { salonDiscount, totalPoints, referralDiscount, rawTotal, finalDiscount, capped: rawTotal > 3000, remainingPoints };
}

function unlockTask(uid, key) {
  const u = getUser(uid);
  const map = {
    stamp: { label: '首旅開章（夏季奧捷章）', pts: 300 },
    wish: { label: '完成 1 項人生願望打卡', pts: 150 },
    story: { label: '分享旅後故事／完成問卷', pts: 150 },
  };
  const info = map[key];
  if (!info) return { ok: false, user: u };
  if (u.tasks[key]) return { ok: false, alreadyDone: true, info, user: u };
  u.tasks[key] = true;
  saveDb();
  return { ok: true, info, user: u };
}

function addTaiwanStamp(uid) {
  const u = getUser(uid);
  const prev = getTaiwanPoints(u);
  u.taiwanStamps += 1;
  const next = getTaiwanPoints(u);
  saveDb();
  return { user: u, addedPoints: next - prev, capped: next === prev };
}

function setGiftChoice(uid, choice) {
  const u = getUser(uid);
  u.giftChoice = choice;
  saveDb();
  return u;
}

function setSafetyStatus(uid, status) {
  const u = getUser(uid);
  u.safetyStatus = status;
  saveDb();
  return u;
}

function castVote(uid, opt) {
  const u = getUser(uid);
  if (['swiss', 'benelux', 'nordic'].includes(opt)) {
    if (u.voteChoice && db.votes[u.voteChoice] > 0) db.votes[u.voteChoice] -= 1;
    u.voteChoice = opt;
    db.votes[opt] = (db.votes[opt] || 0) + 1;
    saveDb();
  }
  return { user: u, votes: db.votes };
}

function toggleRedeem(uid, field) {
  const u = getUser(uid);
  if (field === 'salon') u.useSalonVoucher = !u.useSalonVoucher;
  if (field === 'referral') u.useReferral = !u.useReferral;
  if (field === 'points') u.usePointsRedeem = u.usePointsRedeem === false ? true : false;
  saveDb();
  return u;
}

// =========================================================================
// 2. 23 類旅遊 Q&A 關鍵字知識庫
// =========================================================================
const QA_RULES = [
  { kw: ['步數', '走太多', '很累', '長輩', '老人', '爸媽', '省力'], cat: '行程節奏與長輩適配', ans: '🌿《四季拾光・自在奧捷 12 天》日均目標 5,720 步、預估車程 1.2h、三城 7 晚連泊；城堡由上往下逛、哈修塔特搭纜車免爬山，長輩也能輕鬆暢遊！' },
  { kw: ['退稅', '免稅', '購物'], cat: '歐洲購物退稅指南', ans: '🛍️ 奧地利退稅門檻 €75.01、捷克 2,001 CZK；Day 11 維也納機場由海外領隊全程協助退稅，並承諾「無強制購物」。' },
  { kw: ['防盜', '小偷', '治安', '遺失'], cat: '治安防盜與四層安全網', ans: '🛡️ 四層防線：① 行前禮遇可選防盜收納組 ② 自由活動 60/30/15 安全回報 ③ 隨身配發中英德捷四語防潑水紙本緊急卡（112＋雙領隊）④ P1 5 分鐘首回目標。' },
  { kw: ['價格', '團費', '多少錢', '小費'], cat: '測試售價與全含界線', ans: '💎 測試全含售價：春秋 17.99 萬、夏主力 18.99 萬、冬聖誕 19.49 萬（待試辦驗證）；已含雙點直飛、領隊司機小費、零中餐四季餐桌、共享 2h 旅拍（15 精修）、雙波段相冊與行前禮遇 3 選 1。' },
  { kw: ['大字', '不會用手機', '熟齡', '設定'], cat: '熟齡大字版與代設定', ans: '👓 點擊「📱 開啟互動大字版」即可切換 24px 大字與 48px 大按鈕！出發前 14 天見面會另提供經本人同意之「一對一手機代設定」服務。' },
  { kw: ['客訴', '抱怨', '品保'], cat: '獨立品保與客訴窗口', ans: '⚖️ 獨立品保窗口不經原帶團領隊轉手，48 小時內書面回覆並追蹤結案；遇社群評論堅持不刪評、24 小時內具名回應。' },
];

function matchQA(txt) {
  const s = (txt || '').trim();
  for (const r of QA_RULES) {
    if (r.kw.some((k) => s.includes(k))) return `【${r.cat}】\n${r.ans}`;
  }
  return null;
}

// =========================================================================
// 3. 通用 4 階段 Quick Reply 快捷列（讓真實 LINE 像影片一樣隨時切換 4 階段）
// =========================================================================
function buildQuickReply(uid) {
  const appUrl = `${PUBLIC_BASE_URL}/app?uid=${encodeURIComponent(uid)}`;
  return {
    items: [
      { type: 'action', action: { type: 'uri', label: '📱 開啟互動大字版', uri: appUrl } },
      { type: 'action', action: { type: 'postback', label: '① 購前探索', data: 'action=stage_pre_purchase', displayText: '切換：① 購前探索' } },
      { type: 'action', action: { type: 'postback', label: '② 旅前管家', data: 'action=stage_pre_trip', displayText: '切換：② 旅前管家' } },
      { type: 'action', action: { type: 'postback', label: '③ 旅中安心', data: 'action=stage_in_trip', displayText: '切換：③ 旅中安心' } },
      { type: 'action', action: { type: 'postback', label: '④ 旅後護照×點數', data: 'action=stage_post_trip', displayText: '切換：④ 旅後護照×點數' } },
      { type: 'action', action: { type: 'postback', label: '🔄 重置體驗', data: 'action=reset', displayText: '重置體驗' } },
    ],
  };
}

function attachQR(msgs, uid) {
  if (!msgs || msgs.length === 0) return msgs;
  const last = { ...msgs[msgs.length - 1], quickReply: buildQuickReply(uid) };
  return [...msgs.slice(0, -1), last];
}

// =========================================================================
// 4. 全部 4 大旅程階段 Flex 主選單 ＋ 24 項專屬功能卡片（100% 同步影片！）
// =========================================================================
function appLink(uid, tab, modal) {
  const q = new URLSearchParams({ uid: uid || 'demo' });
  if (tab) q.set('stage', tab);
  if (modal) q.set('modal', modal);
  return `${PUBLIC_BASE_URL}/app?${q.toString()}`;
}

function buildStageMenuFlex(stage, uid, user) {
  const cfg = {
    pre_purchase: {
      color: SAGE,
      kicker: '階段 ①｜購前信任破冰',
      title: '購前探索服務選單（6 大功能）',
      desc: '先認識實名領隊與四季文化，再透明評估 17.99–19.49 萬測試售價與即時成團人數。',
      buttons: [
        { label: '🧭 旅行偏好互動工具〔非心理測驗〕', data: 'action=quiz', style: 'primary', color: FOREST },
        { label: '🟢 四季奧捷 12 天與即時成團燈號', data: 'action=seasons', style: 'secondary' },
        { label: '🍷 四季文化沙龍預約（掃碼 +50 點）', data: 'action=salon', style: 'secondary' },
        { label: '🗳️ 下一季線索預告 × 共創票選', data: 'action=salon', style: 'secondary' },
        { label: '🎖️ 永信國家隊・實名領隊 IP 檔案', data: 'action=leader', style: 'secondary' },
        { label: '💬 23 類旅遊 Q&A 快捷查詢', data: 'action=qa_menu', style: 'secondary' },
      ],
    },
    pre_trip: {
      color: FOREST,
      kicker: '階段 ②｜D-30 → D-1 行前籌備',
      title: '旅前管家服務選單（6 大功能）',
      desc: '台灣端輪班管家提前化解換匯、網路、防盜與熟齡手機設定焦慮！',
      buttons: [
        { label: '🎁 行前輕奢禮遇 3 選 1（或換 500 點）', data: 'action=gift', style: 'primary', color: GOLD },
        { label: '✅ D-30 → D-1 行前倒數檢核清單', data: 'action=checklist', style: 'secondary' },
        { label: '🤝 90 分鐘雙領隊見面會（熟齡代設定）', data: 'action=briefing', style: 'secondary' },
        { label: '✈️ 自願升等選配（商務艙／湖景／旅拍）', data: 'action=addons', style: 'secondary' },
        { label: '🌤️ 奧捷即時天氣與洋蔥式穿搭', data: 'action=weather', style: 'secondary' },
        { label: '👩‍💼 聯繫台灣端輪班旅行管家', data: 'action=butler', style: 'secondary' },
      ],
    },
    in_trip: {
      color: CORAL,
      kicker: '階段 ③｜雙領隊安心安全網',
      title: '旅中安心服務選單（6 大功能）',
      desc: 'Day 4 布拉格連泊 3｜預估 6,200 步、車程 0.0h，下午 3.5h 半自主三選一！',
      buttons: [
        { label: '📖 12 天電子旅行書（步數／車程／美食）', data: 'action=itinerary', style: 'primary', color: FOREST },
        { label: '🗺️ D4 / D10 半自主三選一（安心/自在/專屬）', data: 'action=semiauto', style: 'secondary' },
        { label: '🛡️ 自由活動安全回報 SOP（60/30/15）', data: 'action=safety', style: 'secondary' },
        { label: '📸 德／捷文菜單即時翻譯與常用句卡', data: 'action=translate', style: 'secondary' },
        { label: '🚨 中英德捷四語防潑水緊急聯絡卡 (112)', data: 'action=emergency_card', style: 'primary', color: CORAL },
        { label: '⚡ 雙領隊 P0–P3 案件分級與 5 分鐘目標', data: 'action=escalation', style: 'secondary' },
      ],
    },
    post_trip: {
      color: GOLD,
      kicker: '階段 ④｜365 天護照 × 點數生態',
      title: `旅後會員生態（可用 ${getTotalPoints(user).toLocaleString()} 點）`,
      desc: '返台 3 日內電子相冊已送達！快解鎖 600 護照任務點、預約私宴拿台灣章 +50 點！',
      buttons: [
        { label: '🛂 護照 × 任務 × 錢包三合一會員中心', data: 'action=member', style: 'primary', color: FOREST },
        { label: '📚 雙波段相冊（3日電子＋14–21日精裝書）', data: 'action=album', style: 'secondary' },
        { label: '🥂 365 天歐洲四季俱樂部（私宴/心靈航旅）', data: 'action=club', style: 'secondary' },
        { label: '🤝 親友推薦 MGM 專屬碼（單筆$1k/年$2.5k）', data: 'action=referral', style: 'secondary' },
        { label: '🏔️ 下一站個人化邀請函（秋季瑞士 14 天）', data: 'action=nextstop', style: 'secondary' },
        { label: '⚖️ 獨立品保客訴與滿意度窗口', data: 'action=quality', style: 'secondary' },
      ],
    },
  }[stage];

  return {
    type: 'flex',
    altText: cfg.title,
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: cfg.color,
        paddingAll: '14px',
        contents: [
          { type: 'text', text: cfg.kicker, color: '#FFF7E8', size: 'xs', weight: 'bold' },
          { type: 'text', text: cfg.title, color: '#FFFFFF', size: 'md', weight: 'bold', margin: 'xs', wrap: true },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CREAM,
        paddingAll: '12px',
        contents: [{ type: 'text', text: cfg.desc, size: 'xs', color: SLATE, wrap: true }],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          ...cfg.buttons.map((b) => ({
            type: 'button',
            style: b.style,
            color: b.color,
            height: 'sm',
            action: { type: 'postback', label: b.label, data: b.data },
          })),
          {
            type: 'button',
            style: 'link',
            color: FOREST,
            height: 'sm',
            action: { type: 'uri', label: '📱 開啟「影片同款」完整互動大字版網頁', uri: appLink(uid, stage) },
          },
        ],
      },
    },
  };
}

function buildWelcomeFlex(uid, user) {
  return {
    type: 'flex',
    altText: '歡迎加入「永信・人生四季清單」官方 LINE！',
    contents: {
      type: 'bubble',
      size: 'mega',
      header: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: FOREST,
        paddingAll: '16px',
        contents: [
          { type: 'text', text: 'YONGSHIN TRAVEL × 官方智慧管家', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: '永信・人生四季清單', color: '#FFFFFF', size: 'xl', weight: 'bold', margin: 'xs' },
          { type: 'text', text: '把想去的地方，變成走過的風景。', color: '#D9E7E0', size: 'xs', margin: 'xs' },
        ],
      },
      body: {
        type: 'box',
        layout: 'vertical',
        backgroundColor: CREAM,
        spacing: 'sm',
        paddingAll: '14px',
        contents: [
          { type: 'text', text: '首發《四季拾光・自在奧捷 12 天》｜跟團的安心，自由探索的自在。', weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: `您目前可用點數：${getTotalPoints(user).toLocaleString()} 點（含基本 1,400 點，點下方解鎖 600 任務點！）\n\n👇 可直接點選 4 大旅程階段，或開啟「影片同款」全螢幕互動大字版網頁！`, size: 'xs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box',
        layout: 'vertical',
        spacing: 'xs',
        contents: [
          { type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'uri', label: '📱 開啟「影片同款」完整互動網頁（含大字版）', uri: appLink(uid, 'post_trip') } },
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🛂 護照 × 任務 × 錢包三合一', data: 'action=member' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '① 購前探索（偏好／四季／沙龍／領隊）', data: 'action=stage_pre_purchase' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '② 旅前管家（禮遇 3 選 1／見面會）', data: 'action=stage_pre_trip' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '③ 旅中安心（旅行書／安全回報／四語卡）', data: 'action=stage_in_trip' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '④ 旅後生態（雙波相冊／俱樂部／瑞士邀請）', data: 'action=stage_post_trip' } },
        ],
      },
    },
  };
}

function buildSeasonsCarousel(uid) {
  const seasons = [
    { t: '春｜花開拾光', sub: '3–5 月｜正式年 6 團', p: 'NT$179,900', st: '🟡 已報 10 人（已成團・剩 5 席）', d: '皇家花園繁花、復活節市集、白蘆筍春日歐陸餐桌。', c: '#B86B77' },
    { t: '夏｜童話拾光 ★試辦主力', sub: '6–8 月｜正式年 10 團', p: 'NT$189,900', st: '🟢 試辦第 1 團剩 3 席（已報 13 人）', d: 'CK 五瓣玫瑰節、德國國王湖電動船、現烤燻鱒魚餐桌。', c: '#3F6E5D' },
    { t: '秋｜金秋拾光', sub: '9–11 月｜正式年 6 團', p: 'NT$179,900', st: '🟡 已報 9 人（差 1 人達最低成團）', d: '瓦豪河谷金色葡萄園秋收、光影節、酒莊新酒私宴。', c: '#B68B4C' },
    { t: '冬｜雪夜拾光', sub: '聖誕檔｜正式年 6 團', p: 'NT$194,900', st: '🟢 已報 11 人（已成團・含湖區備案）', d: '精選代表聖誕市集、正裝宮廷音樂會、熱紅酒慢燉晚宴。', c: '#587A9E' },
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
          type: 'box', layout: 'vertical', backgroundColor: s.c, paddingAll: '14px',
          contents: [
            { type: 'text', text: s.t, color: '#FFFFFF', weight: 'bold', size: 'md', wrap: true },
            { type: 'text', text: s.sub, color: '#F8F6F1', size: 'xs', margin: 'xs' },
            { type: 'text', text: `${s.p}（測試售價）`, color: '#FFFFFF', weight: 'bold', size: 'lg', margin: 'sm' },
          ],
        },
        body: {
          type: 'box', layout: 'vertical', spacing: 'sm',
          contents: [
            { type: 'text', text: s.st, color: FOREST, weight: 'bold', size: 'xs', wrap: true },
            { type: 'text', text: s.d, color: SLATE, size: 'xs', wrap: true },
            { type: 'text', text: '✔ 雙點直飛・三城 7 晚連泊・日均 5,720 步・含小費與 2h 旅拍', color: '#707A76', size: 'xxs', wrap: true },
          ],
        },
        footer: {
          type: 'box', layout: 'vertical', spacing: 'xs',
          contents: [
            { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '查看 12 天精選規格', data: 'action=itinerary' } },
            { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '先預約沙龍驗貨 (+50點)', data: 'action=salon' } },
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
        type: 'box', layout: 'vertical', backgroundColor: SAGE, paddingAll: '15px',
        contents: [
          { type: 'text', text: '旅行偏好互動引導工具〔非心理測驗〕', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: '你是哪一種人生收藏家？', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: '這趟 12 天歐洲旅行，你最想珍藏哪一種畫面？（點選立即配對專屬季節與實名領隊 IP）', size: 'xs', color: FOREST, weight: 'bold', wrap: true },
          { type: 'text', text: '註：屬生活風格偏好互動工具，不宣稱為專業心理測驗。', size: 'xxs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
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

function buildGiftFlex(u) {
  const labels = { esim: '① 歐洲 12 日高速 eSIM', theft: '② 品牌防盜隨身收納組', charger: '③ 歐規萬國多孔快充組', points500: '④ 已一鍵轉換 500 點會員點數' };
  return {
    type: 'flex',
    altText: '行前輕奢禮遇 3 選 1（或一鍵換 500 點）',
    contents: {
      type: 'bubble',
      header: {
        type: 'box', layout: 'vertical', backgroundColor: GOLD, paddingAll: '15px',
        contents: [
          { type: 'text', text: '價值 NT$500｜四語安全卡不佔名額', color: '#FFF7E8', size: 'xs', weight: 'bold' },
          { type: 'text', text: '行前輕奢禮遇 3 選 1', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: u.giftChoice ? `目前選擇：${labels[u.giftChoice]}` : '尚未選擇（出發前 7 天前可隨時更改）', weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: '免拆帳找零！任選 1 項裝備桃園機場親領，或一鍵轉換 500 點入 LINE 錢包！', size: 'xs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
        contents: [
          { type: 'button', style: u.giftChoice === 'esim' ? 'primary' : 'secondary', color: u.giftChoice === 'esim' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '① 歐洲 12 日高速 eSIM', data: 'action=gift_pick&choice=esim' } },
          { type: 'button', style: u.giftChoice === 'theft' ? 'primary' : 'secondary', color: u.giftChoice === 'theft' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '② 品牌防盜隨身收納組', data: 'action=gift_pick&choice=theft' } },
          { type: 'button', style: u.giftChoice === 'charger' ? 'primary' : 'secondary', color: u.giftChoice === 'charger' ? FOREST : undefined, height: 'sm', action: { type: 'postback', label: '③ 歐規萬國多孔快充組', data: 'action=gift_pick&choice=charger' } },
          { type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'postback', label: '④ 一鍵轉換 500 點入 LINE 錢包', data: 'action=gift_pick&choice=points500' } },
        ],
      },
    },
  };
}

function buildMemberCenterFlex(uid, u) {
  const tripPool = getTripPoolPoints(u);
  const twPts = getTaiwanPoints(u);
  const giftPts = getGiftPoints(u);
  const totalPts = getTotalPoints(u);
  const row = (done, title, pts) => ({
    type: 'box', layout: 'horizontal',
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
        type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '15px',
        contents: [
          { type: 'box', layout: 'horizontal', contents: [
            { type: 'text', text: '人生四季・會員中心（三合一）', color: '#E4C998', size: 'xs', weight: 'bold', flex: 3 },
            { type: 'text', text: '1點=NT$1', color: '#D9E7E0', size: 'xxs', align: 'end', flex: 1 },
          ] },
          { type: 'text', text: `${totalPts.toLocaleString()} 點`, color: '#FFFFFF', size: 'xxl', weight: 'bold', margin: 'sm' },
          { type: 'text', text: `海外同池 ${tripPool}/2,000 ＋ 台灣章 ${twPts}/300 ＋ 禮遇換點 ${giftPts}`, color: '#D9E7E0', size: 'xxs', wrap: true, margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', backgroundColor: CREAM, spacing: 'sm', paddingAll: '12px',
        contents: [
          {
            type: 'box', layout: 'vertical', backgroundColor: '#FFFFFF', cornerRadius: '10px', paddingAll: '10px', spacing: 'xs',
            contents: [
              { type: 'text', text: '🛂 雙軌旅人護照進度', weight: 'bold', size: 'xs', color: FOREST },
              { type: 'text', text: '• 主軌（跨國歐洲四季）：1 / 4 季【☀️ 夏・奧捷 ✓】', size: 'xs', color: '#222826', wrap: true },
              { type: 'text', text: `• 獨立台灣生活體驗章：${u.taiwanStamps} 枚（與海外章嚴格分軌）`, size: 'xs', color: SLATE, wrap: true },
              { type: 'text', text: '★ 集滿 4 枚海外章：第 4 趟額外贈 +2,000 點＋夥伴 VIP 禮遇', size: 'xxs', color: GOLD, wrap: true },
            ],
          },
          {
            type: 'box', layout: 'vertical', backgroundColor: '#FFFFFF', cornerRadius: '10px', paddingAll: '10px', spacing: 'xs',
            contents: [
              { type: 'text', text: '🎯 護照任務解鎖（同池封頂 2,000 點防膨脹）', weight: 'bold', size: 'xs', color: FOREST },
              row(true, '基本出團回饋（自動入帳）', 1400),
              row(u.tasks.stamp, '首旅開章（夏季奧捷章）', 300),
              row(u.tasks.wish, '完成 1 項人生願望打卡', 150),
              row(u.tasks.story, '返台故事分享／問卷', 150),
            ],
          },
          { type: 'text', text: '💡 折抵防線：每筆限折 1 張沙龍券（$1,200），且沙龍＋點數＋推薦併用總上限 NT$3,000／筆。', size: 'xxs', color: CORAL, wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
        contents: [
          ...(!u.tasks.stamp ? [{ type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'postback', label: '領取：首旅開章 +300 點', data: 'action=task&key=stamp' } }] : []),
          ...(!u.tasks.wish ? [{ type: 'button', style: 'primary', color: SAGE, height: 'sm', action: { type: 'postback', label: '領取：完成人生願望 +150 點', data: 'action=task&key=wish' } }] : []),
          ...(!u.tasks.story ? [{ type: 'button', style: 'primary', color: SAGE, height: 'sm', action: { type: 'postback', label: '領取：旅後故事問卷 +150 點', data: 'action=task&key=story' } }] : []),
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🧮 試算下趟折抵（鎖死 $3,000 上限）', data: 'action=redeem_calc' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '🏅 模擬沙龍掃碼（台灣章 +50 點）', data: 'action=taiwan_stamp' } },
          { type: 'button', style: 'link', color: FOREST, height: 'sm', action: { type: 'uri', label: '📱 開啟影片同款互動頁（含大字版）', uri: appLink(uid, 'post_trip', 'member') } },
        ],
      },
    },
  };
}

function buildRedeemCalcFlex(u) {
  const r = calculateRedemption(u);
  return {
    type: 'flex',
    altText: `下趟折抵試算：本筆實折 NT$${r.finalDiscount.toLocaleString()}`,
    contents: {
      type: 'bubble',
      header: {
        type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '14px',
        contents: [
          { type: 'text', text: '透明折抵與財務防線試算', color: '#E4C998', size: 'xs', weight: 'bold' },
          { type: 'text', text: `本筆實折 NT$${r.finalDiscount.toLocaleString()}`, color: '#FFFFFF', size: 'xl', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: `• 沙龍折抵券（限 1 張）：${u.useSalonVoucher ? 'NT$1,200 ✓' : '未使用'}`, size: 'xs', color: '#222826' },
          { type: 'text', text: `• 會員錢包點數：${u.usePointsRedeem !== false ? 'NT$' + r.totalPoints.toLocaleString() + ' ✓' : '未使用'}`, size: 'xs', color: '#222826' },
          { type: 'text', text: `• 親友推薦折抵（單筆上限）：${u.useReferral ? 'NT$1,000 ✓' : '未使用'}`, size: 'xs', color: '#222826' },
          { type: 'separator', margin: 'sm' },
          { type: 'text', text: `原始合計：NT$${r.rawTotal.toLocaleString()}`, size: 'xs', color: SLATE },
          { type: 'text', text: r.capped ? `⚠️ 已觸及單筆併用上限 NT$3,000！未用點數（約 ${r.remainingPoints.toLocaleString()} 點）完整保留於錢包！` : '✅ 未觸及上限 NT$3,000，可全額折抵！', size: 'xs', color: r.capped ? CORAL : SAGE, weight: 'bold', wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
        contents: [
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.useSalonVoucher ? '取消' : '勾選'} 沙龍券 $1,200`, data: 'action=toggle_redeem&field=salon' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.usePointsRedeem !== false ? '取消' : '勾選'} 會員錢包點數`, data: 'action=toggle_redeem&field=points' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.useReferral ? '取消' : '勾選'} 親友推薦 $1,000`, data: 'action=toggle_redeem&field=referral' } },
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '返回「護照 × 點數錢包」', data: 'action=member' } },
        ],
      },
    },
  };
}

function buildSafetyFlex(u) {
  const st = {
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
        type: 'box', layout: 'vertical', backgroundColor: CORAL, paddingAll: '14px',
        contents: [
          { type: 'text', text: '雙領隊安全網・不採全天候強制 GPS', color: '#FFE8E4', size: 'xs', weight: 'bold' },
          { type: 'text', text: '自由活動安全回報 SOP', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: `狀態：${st[u.safetyStatus] || st.pending}`, weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: '• 海外領隊（08–20 CET）＋台灣輪班管家（早 09–18／晚 17–02 CST）\n• P1 5 分鐘首回目標；逾集合 10 分鐘啟動電話＋LINE 交叉追蹤。', size: 'xs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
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
        type: 'box', layout: 'vertical', backgroundColor: CORAL, paddingAll: '14px',
        contents: [
          { type: 'text', text: '無網路／手機遺失備援・不佔禮遇 3 選 1', color: '#FFE8E4', size: 'xxs', weight: 'bold' },
          { type: 'text', text: '🚨 四語防潑水緊急聯絡卡', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: '• P0 歐盟警消救護通用：112（立即直撥）\n• 海外隨團領隊：+420 777-XXX-XXX\n• 台灣 24h 緊急專線：+886 2-2508-XXXX\n• 當日連泊飯店：Old Town 5★ Hotel, Praha 1', size: 'xs', color: '#222826', wrap: true },
          { type: 'separator' },
          { type: 'text', text: '【請出示給飯店或店家協助聯絡】\nEN: I am a tourist from Taiwan. Please help me call my tour leader.\nDE: Ich bin Tourist aus Taiwan. Bitte rufen Sie meinen Reiseleiter an.\nCS: Jsem turista z Tchaj-wanu. Prosím, zavolejte mému průvodci.', size: 'xs', color: FOREST, wrap: true },
        ],
      },
    },
  };
}

function buildSalonAndVoteFlex(u, votes) {
  const total = Math.max(1, (votes.swiss || 0) + (votes.benelux || 0) + (votes.nordic || 0));
  const pct = (n) => `${Math.round(((n || 0) / total) * 100)}%`;
  return {
    type: 'flex',
    altText: '四季文化沙龍與下一季共創票選',
    contents: {
      type: 'bubble',
      header: {
        type: 'box', layout: 'vertical', backgroundColor: WINTER, paddingAll: '14px',
        contents: [
          { type: 'text', text: '365 天生活生態 × 高透明期待感', color: '#E8F0F8', size: 'xs', weight: 'bold' },
          { type: 'text', text: '四季文化沙龍 ＆ 下一季票選', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', spacing: 'sm',
        contents: [
          { type: 'text', text: '🍷 四季歐陸文化沙龍（NT$1,200／20人場）\n可獨立參加、附無酒精選項；現場掃 QR 領「台灣生活體驗章 +50 點」，報團限折 1 張（效期 6 個月）。', size: 'xs', color: SLATE, wrap: true },
          { type: 'separator' },
          { type: 'text', text: '🗳️ 下一季線索預告 × 會員共創票選（即時）', weight: 'bold', size: 'xs', color: FOREST, wrap: true },
          { type: 'text', text: `1. 秋・瑞士景觀列車 14 天：${votes.swiss} 票 (${pct(votes.swiss)})\n2. 春・荷比鬱金香花園 12 天：${votes.benelux} 票 (${pct(votes.benelux)})\n3. 夏・北歐峽灣慢旅 12 天：${votes.nordic} 票 (${pct(votes.nordic)})`, size: 'xs', color: '#222826', wrap: true },
          { type: 'text', text: '※ 所有新路線均公開目的地、完整行程與透明售價後才開放正式報名。', size: 'xxs', color: SLATE, wrap: true },
        ],
      },
      footer: {
        type: 'box', layout: 'vertical', spacing: 'xs',
        contents: [
          { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🏅 模擬沙龍現場掃碼（+50 點）', data: 'action=taiwan_stamp' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.voteChoice === 'swiss' ? '✓ ' : ''}投給：秋・瑞士 14 天`, data: 'action=vote&opt=swiss' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.voteChoice === 'benelux' ? '✓ ' : ''}投給：春・荷比鬱金香 12 天`, data: 'action=vote&opt=benelux' } },
          { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: `${u.voteChoice === 'nordic' ? '✓ ' : ''}投給：夏・北歐峽灣 12 天`, data: 'action=vote&opt=nordic' } },
        ],
      },
    },
  };
}

function buildAlbumFlex() {
  return {
    type: 'flex',
    altText: '雙波段相冊與護照交付進度',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '14px', contents: [
        { type: 'text', text: '務實雙波段交付・兼顧時效與品質', color: '#E4C998', size: 'xs', weight: 'bold' },
        { type: 'text', text: '📚 返台相冊與護照進度', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'md', contents: [
        { type: 'text', text: '✅ 第一波｜返台 3 日內（已完成）\n布拉格共享 2h 專業旅拍 15 張精修大片＋團體回顧片已上傳 LINE 雲端，並同步開放領取護照任務點數！', size: 'xs', color: '#222826', wrap: true },
        { type: 'separator' },
        { type: 'text', text: '📦 第二波｜返台 14–21 日（精裝印製中）\n《四季拾光手工精裝實體相冊》＋銅級 ESG 環保旅人證書＋實體燙金《人生四季旅人護照（已蓋首枚夏章）》預計下週宅配到府。', size: 'xs', color: SLATE, wrap: true },
      ] },
    },
  };
}

function buildClubFlex() {
  return {
    type: 'flex',
    altText: '365 天歐洲四季生活俱樂部',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: SAGE, paddingAll: '14px', contents: [
        { type: 'text', text: '365 天付費自償互動・累積台灣章', color: '#E4C998', size: 'xs', weight: 'bold' },
        { type: 'text', text: '🥂 歐洲四季生活俱樂部', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: '1. 秋季歐陸會員私宴（台北／台中）｜會員限定價 NT$2,200\n2. 心靈航旅 2 日（台灣慢旅延伸）｜銜接永信既有關聯商品 NT$17,800 起\n3. 百年維也納咖啡手沖與旅拍構圖課｜會員價 NT$1,200（點數可折 $300）', size: 'xs', color: '#222826', wrap: true },
      ] },
      footer: { type: 'box', layout: 'vertical', spacing: 'xs', contents: [
        { type: 'button', style: 'primary', color: FOREST, height: 'sm', action: { type: 'postback', label: '🏅 報名私宴／課程簽到（+50 點）', data: 'action=taiwan_stamp' } },
      ] },
    },
  };
}

function buildReferralFlex() {
  return {
    type: 'flex',
    altText: '專屬親友推薦碼（MGM）',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: GOLD, paddingAll: '14px', contents: [
        { type: 'text', text: '老友雙向推薦獎勵', color: '#FFF7E8', size: 'xs', weight: 'bold' },
        { type: 'text', text: '🤝 我的專屬親友推薦碼', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: 'YONGSHIN-LIN2027', weight: 'bold', size: 'xl', color: FOREST, align: 'center' },
        { type: 'text', text: '• 親友首次報名並「實際出團後」發放獎勵（單筆上限 NT$1,000、推薦人年上限 NT$2,500、效期 1 年不兌現）。\n• 與沙龍券、點數併用總上限 NT$3,000／筆。', size: 'xs', color: SLATE, wrap: true },
      ] },
    },
  };
}

function buildNextStopFlex(u) {
  const maxRedeem = Math.min(getTotalPoints(u), 3000);
  return {
    type: 'flex',
    altText: '下一站個人化邀請函（秋季瑞士 14 天）',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '14px', contents: [
        { type: 'text', text: '依您的護照進度客製發送（跨國第 2 章）', color: '#E4C998', size: 'xs', weight: 'bold' },
        { type: 'text', text: '🏔️ 秋｜瑞士景觀列車 14 天', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: `• 您目前錢包可立即折抵：NT$${maxRedeem.toLocaleString()}\n• 永信年出 65 團口碑路線，解鎖歐洲四季第 2 枚海外章！\n• 集滿春夏秋冬 4 枚海外章：第 4 趟額外贈 +2,000 點＋夥伴 VIP 禮遇。`, size: 'xs', color: '#222826', wrap: true },
      ] },
      footer: { type: 'box', layout: 'vertical', contents: [
        { type: 'button', style: 'primary', color: GOLD, height: 'sm', action: { type: 'postback', label: '🧮 前往試算折抵金額', data: 'action=redeem_calc' } },
      ] },
    },
  };
}

function buildSemiAutoFlex() {
  return {
    type: 'flex',
    altText: 'D4 / D10 半自主三選一',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '14px', contents: [
        { type: 'text', text: 'D4 布拉格 ＆ D10 維也納各 3.5 小時', color: '#E4C998', size: 'xs', weight: 'bold' },
        { type: 'text', text: '🗺️ 半自主三選一方案', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: '• A. 安心同行（🟢 輕鬆｜0 額外費）：海外領隊帶隊深度漫步老城，適合長輩。\n• B. 自在探索（🟡 微散步｜€15–30）：依 LINE 離線地圖探店，配 60/30/15 安全回報。\n• C. 專屬時光（🟢 零步行）：回連泊五星午休或預約私人旅拍。', size: 'xs', color: '#222826', wrap: true },
      ] },
      footer: { type: 'box', layout: 'vertical', spacing: 'xs', contents: [
        { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '選擇 A. 安心同行（領隊帶隊）', data: 'action=semi_pick&opt=A' } },
        { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '選擇 B. 自在探索（配安全回報）', data: 'action=semi_pick&opt=B' } },
        { type: 'button', style: 'secondary', height: 'sm', action: { type: 'postback', label: '選擇 C. 專屬時光（飯店休整）', data: 'action=semi_pick&opt=C' } },
      ] },
    },
  };
}

function buildLeaderFlex() {
  return {
    type: 'flex',
    altText: '永信國家隊・實名領隊 IP',
    contents: {
      type: 'bubble',
      header: { type: 'box', layout: 'vertical', backgroundColor: FOREST, paddingAll: '14px', contents: [
        { type: 'text', text: '永信國家隊・首年 6–8 位職人 IP', color: '#E4C998', size: 'xs', weight: 'bold' },
        { type: 'text', text: '🎖️ 王明德 資深歐線領隊', color: '#FFFFFF', size: 'lg', weight: 'bold', margin: 'xs' },
      ] },
      body: { type: 'box', layout: 'vertical', spacing: 'sm', contents: [
        { type: 'text', text: '• 帶團資歷：16 年歐洲長線（專精奧捷德瑞）\n• 專長：古典音樂史、布拉格無雷攝影動線、熟齡長輩照護\n• 近期主持：台北夏季湖畔微醺沙龍（滿意度 4.9 / 5.0）\n✓ 出發前 14 天見面會親自亮相，告別領隊盲抽！', size: 'xs', color: '#222826', wrap: true },
      ] },
    },
  };
}

// =========================================================================
// 5. 事件處理核心（支援 6 格圖文選單 ＋ 4 階段 24 項完整功能）
// =========================================================================
function parseQuery(s) {
  const obj = {};
  for (const [k, v] of new URLSearchParams(s || '').entries()) obj[k] = v;
  return obj;
}

function handleEventLogic(event) {
  const uid = (event.source && event.source.userId) || 'demo-user';
  const u = getUser(uid);

  if (event.type === 'follow') {
    return attachQR([buildWelcomeFlex(uid, u)], uid);
  }

  if (event.type === 'postback') {
    const q = parseQuery(event.postback.data);
    switch (q.action) {
      case 'stage_pre_purchase': return attachQR([buildStageMenuFlex('pre_purchase', uid, u)], uid);
      case 'stage_pre_trip': return attachQR([buildStageMenuFlex('pre_trip', uid, u)], uid);
      case 'stage_in_trip': return attachQR([buildStageMenuFlex('in_trip', uid, u)], uid);
      case 'stage_post_trip': return attachQR([buildStageMenuFlex('post_trip', uid, u)], uid);
      case 'reset': {
        const fresh = resetUser(uid);
        return attachQR([{ type: 'text', text: '🔄 已重置為初始體驗狀態（1,400 基本點、未解鎖任務），隨時可重新 Demo！' }, buildMemberCenterFlex(uid, fresh)], uid);
      }
      case 'member': return attachQR([buildMemberCenterFlex(uid, u)], uid);
      case 'quiz': return attachQR([buildQuizFlex()], uid);
      case 'quiz_res': {
        const resMap = {
          time: '✨【時光收藏家｜推薦：夏・童話拾光（試辦主力）】\n清晨無人查理大橋＋國王湖電動船鏡面倒影＋共享 2h 專業旅拍（15 精修），搭配實名領隊王明德！',
          beauty: '✨【美好收藏家｜推薦：秋・金秋拾光】\n瓦豪河谷金色葡萄園品酒私宴＋百年帝國咖啡館午茶與零中餐歐陸餐桌！',
          happiness: '✨【幸福收藏家｜推薦：冬・雪夜拾光】\n精選布拉格與維也納代表性聖誕市集＋熱紅酒與正裝宮廷音樂會！',
          freedom: '✨【自由收藏家｜推薦：春・花開拾光】\n皇家花園繁花慢走＋D4/D10 半自主 3.5 小時自在探店！',
        };
        return attachQR([{ type: 'text', text: (resMap[q.type] || resMap.time) + '\n\n💡 建議先報名一場 NT$1,200 四季文化沙龍驗貨（掃碼拿台灣章 +50 點，報團限折 1 張）！' }, buildSeasonsCarousel(uid)], uid);
      }
      case 'seasons': return attachQR([buildSeasonsCarousel(uid)], uid);
      case 'itinerary':
        return attachQR([{
          type: 'text',
          text: '📖《四季拾光・自在奧捷 12 天》精選慢旅規格：\n• D1 台北✈布拉格｜華航/長榮直飛，領四語緊急卡與行前禮遇 3 選 1\n• D2–D4 布拉格五星連泊 3 晚｜遊船省腿力、城堡由上往下逛、D3 共享 2h 旅拍、D4 半自主三選一＋€50 餐金\n• D5 百威→CK 舊城內住宿｜中停切半車程，17:30 獨享無人彩繪塔夕陽\n• D6–D7 德國國王湖→湖區五星連泊 2 晚｜電動船＋燻鱒魚、哈修塔特搭斜坡纜車免爬山\n• D8 薩爾茲堡→瓦豪酒鄉｜纜車登要塞＋酒莊四季私宴\n• D9–D10 維也納五星連泊 2 晚｜熊布朗宮快通、宮廷音樂會、D10 半自主三選一＋米推告別晚宴\n• D11 維也納✈台北｜領隊全程協助退稅\n• D12 返台雙波段交付｜3 日內 LINE 電子相冊＋14–21 日宅配精裝書與護照首章！',
        }], uid);
      case 'gift': return attachQR([buildGiftFlex(u)], uid);
      case 'gift_pick': {
        const updated = setGiftChoice(uid, q.choice);
        const msg = q.choice === 'points500'
          ? `🎁 已一鍵轉換「500 點會員點數」！目前 LINE 錢包共 ${getTotalPoints(updated).toLocaleString()} 點可用。`
          : '🎁 已登記您的行前輕奢禮遇，Day 1 桃園機場報到櫃檯親領！（四語緊急卡另行配發，不佔名額）';
        return attachQR([{ type: 'text', text: msg }, buildGiftFlex(updated)], uid);
      }
      case 'task': {
        const res = unlockTask(uid, q.key);
        const notice = res.ok
          ? `🎉 完成「${res.info.label}」＋${res.info.pts} 點已入帳！（海外同池封頂 2,000 點，目前總計 ${getTotalPoints(res.user).toLocaleString()} 點）`
          : `✅ 已完成過「${res.info ? res.info.label : '此任務'}」，單趟旅行不重複發點。`;
        return attachQR([{ type: 'text', text: notice }, buildMemberCenterFlex(uid, res.user || u)], uid);
      }
      case 'taiwan_stamp': {
        const res = addTaiwanStamp(uid);
        const notice = res.capped
          ? `🏅 已核發第 ${res.user.taiwanStamps} 枚「台灣生活體驗章」（今年台灣章 300 點回饋已滿上限，仍持續記錄足跡）。`
          : `🏅 掃碼核章成功！獲第 ${res.user.taiwanStamps} 枚「台灣生活體驗章」並入帳 +${res.addedPoints} 點（錢包共 ${getTotalPoints(res.user).toLocaleString()} 點）。`;
        return attachQR([{ type: 'text', text: notice }, buildMemberCenterFlex(uid, res.user)], uid);
      }
      case 'redeem_calc': return attachQR([buildRedeemCalcFlex(u)], uid);
      case 'toggle_redeem': return attachQR([buildRedeemCalcFlex(toggleRedeem(uid, q.field))], uid);
      case 'safety': return attachQR([buildSafetyFlex(u)], uid);
      case 'safety_set': {
        const updated = setSafetyStatus(uid, q.status);
        const map = { departed: '✅ 已記錄「出發報到」，將於集合前 60/30/15 分鐘自動提醒！', safe: '✅ 收到「一鍵平安回報」！海外領隊與台灣輪班管家已同步確認。', late: '⏰ 已通知可能晚到！台灣管家已啟動安全替代計程車會合協助，切勿奔跑。' };
        return attachQR([{ type: 'text', text: map[q.status] || '已更新。' }, buildSafetyFlex(updated)], uid);
      }
      case 'emergency_card': return attachQR([buildEmergencyCardFlex()], uid);
      case 'salon': return attachQR([buildSalonAndVoteFlex(u, db.votes)], uid);
      case 'vote': {
        const res = castVote(uid, q.opt);
        return attachQR([{ type: 'text', text: '🗳️ 已記錄您的「下一季線索預告 × 會員共創票選」！完整行程與售價公開後將第一時間通知。' }, buildSalonAndVoteFlex(res.user, res.votes)], uid);
      }
      case 'album': return attachQR([buildAlbumFlex()], uid);
      case 'club': return attachQR([buildClubFlex()], uid);
      case 'referral': return attachQR([buildReferralFlex()], uid);
      case 'nextstop': return attachQR([buildNextStopFlex(u)], uid);
      case 'semiauto': return attachQR([buildSemiAutoFlex()], uid);
      case 'semi_pick': return attachQR([{ type: 'text', text: `✅ 已登記今日 D4 半自主方案「路線 ${q.opt}」！集合點：17:30 布拉格舊城五星大廳。` }, buildSafetyFlex(u)], uid);
      case 'leader': return attachQR([buildLeaderFlex()], uid);
      case 'checklist': return attachQR([{ type: 'text', text: '✅ 旅前 D-30 → D-1 管家倒數清單：\n• [✓] D-30 護照效期 6 個月＆申根入境檢核\n• [✓] D-30 特殊飲食／過敏原／配房建檔\n• [ ] D-14 報名 90 分鐘雙領隊見面會（可線上）\n• [ ] D-7 選行前禮遇 3 選 1＋下載布拉格/維也納離線地圖\n• [ ] D-3 檢視即時天氣與成團燈號\n• [ ] D-1 領取機場分艙報到與雙領隊直撥電話' }], uid);
      case 'briefing': return attachQR([{ type: 'text', text: '🤝 D-14「90 分鐘雙領隊行前見面會」議程：\n10m 雙領隊亮相 → 10m 團友破冰 → 15m 行程與半自主 → 10m 機場分艙 → 15m 衣物防盜換匯 → 15m LINE 24px 大字版／離線地圖一對一代設定（經本人同意）→ 15m Q&A。\n✓ 無法出席者可線上參與！' }], uid);
      case 'addons': return attachQR([{ type: 'text', text: '✈️ 自願付費選配（公開價差；基本安全絕不另收費）：\n• 豪經艙／商務艙升等：依華航/長榮實際票差報價\n• 湖區五星湖景房升等：每晚 +NT$4,800 起（每房）\n• 布拉格私人專屬旅拍 2h：NT$12,000／組（加贈 25 精修）\n• 維也納宮廷音樂會 VIP 席：NT$3,200／人' }], uid);
      case 'weather': return attachQR([{ type: 'text', text: '🌤️ 7 月奧捷即時預報與洋蔥式穿搭：\n• 布拉格：16–25°C 晴（早晚備薄針織）\n• 國王湖／湖區：13–22°C 偶陣雨（備輕便防風雨衣）\n• 維也納：18–27°C 晴（宮廷音樂會請備一套體面服裝）' }], uid);
      case 'butler': return attachQR([{ type: 'text', text: '👩‍💼 台灣端專屬旅行管家（跨團輪班支援團隊）：\n• 早班 09:00–18:00 CST｜晚班 17:00–02:00 CST（全時段對接歐洲白晝）\n• 02:00–09:00 CST 緊急值班電話待命\n• 每日 07:30／20:30 與海外領隊透過共用案件表交接！' }], uid);
      case 'translate': return attachQR([{ type: 'text', text: '📸 旅中德／捷文菜單翻譯與常用句卡：\n• 我不吃牛肉與海鮮 → DE: Ich esse kein Rindfleisch und keine Meeresfrüchte.\n• 可以退稅嗎？ → DE: Kann ich hier Tax Free bekommen? / CS: Můžu dostat Tax Free?\n• 經典必點：Forelle Müllerin（奶油香煎湖畔鱒魚 €22）、Apfelstrudel（手工蘋果捲 €7）\n（重大溝通事件可即時轉接真人雙領隊翻譯！）' }], uid);
      case 'escalation': return attachQR([{ type: 'text', text: '⚡ 雙領隊案件分級與回應目標：\n• P0 重大事故：立即直撥歐盟 112＋海外領隊（不等 LINE）\n• P1 迷路／失聯／護照遺失：5 分鐘首回目標，逾 10 分鐘升級值班主管\n• P2 房況／eSIM 異常：15 分鐘首回，逾 30 分鐘升級歐洲地接\n• P3 一般查詢：知識庫自助或 30 分鐘內回覆' }], uid);
      case 'quality': return attachQR([{ type: 'text', text: '⚖️ 獨立品保客訴與滿意度窗口：\n不經原帶團領隊轉手，48 小時內書面回覆並追蹤結案；遇社群負評絕不刪評、24 小時內由品保窗口具名回應。' }], uid);
      case 'qa_menu': return attachQR([{ type: 'text', text: '💬 直接輸入以下關鍵字即可體驗 23 類旅遊知識庫秒回：\n「步數」「長輩」「退稅」「防盜」「小費」「相冊」「大字」「見面會」「品保」' }], uid);
      default: return attachQR([buildWelcomeFlex(uid, u)], uid);
    }
  }

  if (event.type === 'message' && event.message.type === 'text') {
    const txt = (event.message.text || '').trim();
    if (txt.includes('重置')) {
      const fresh = resetUser(uid);
      return attachQR([{ type: 'text', text: '🔄 已重置體驗狀態（1,400 基本點），方便重新 Demo！' }, buildMemberCenterFlex(uid, fresh)], uid);
    }
    if (txt.includes('購前')) return attachQR([buildStageMenuFlex('pre_purchase', uid, u)], uid);
    if (txt.includes('旅前')) return attachQR([buildStageMenuFlex('pre_trip', uid, u)], uid);
    if (txt.includes('旅中')) return attachQR([buildStageMenuFlex('in_trip', uid, u)], uid);
    if (txt.includes('旅後') || txt.includes('生態')) return attachQR([buildStageMenuFlex('post_trip', uid, u)], uid);
    if (txt.includes('護照') || txt.includes('點數') || txt.includes('會員') || txt.includes('錢包')) return attachQR([buildMemberCenterFlex(uid, u)], uid);
    if (txt.includes('偏好') || txt.includes('測驗') || txt.includes('收藏家')) return attachQR([buildQuizFlex()], uid);
    if (txt.includes('四季') || txt.includes('燈號') || txt.includes('奧捷') || txt.includes('行程')) return attachQR([buildSeasonsCarousel(uid)], uid);
    if (txt.includes('禮遇') || txt.includes('3選1') || txt.includes('3 選 1') || txt.includes('eSIM')) return attachQR([buildGiftFlex(u)], uid);
    if (txt.includes('緊急') || txt.includes('四語') || txt.includes('112')) return attachQR([buildEmergencyCardFlex()], uid);
    if (txt.includes('回報') || txt.includes('平安')) return attachQR([buildSafetyFlex(u)], uid);
    if (txt.includes('半自主')) return attachQR([buildSemiAutoFlex()], uid);
    if (txt.includes('沙龍') || txt.includes('票選') || txt.includes('下一季')) return attachQR([buildSalonAndVoteFlex(u, db.votes)], uid);
    if (txt.includes('相冊')) return attachQR([buildAlbumFlex()], uid);
    if (txt.includes('俱樂部') || txt.includes('心靈航旅') || txt.includes('私宴')) return attachQR([buildClubFlex()], uid);
    if (txt.includes('推薦') || txt.includes('MGM')) return attachQR([buildReferralFlex()], uid);
    if (txt.includes('瑞士') || txt.includes('邀請')) return attachQR([buildNextStopFlex(u)], uid);
    if (txt.includes('領隊')) return attachQR([buildLeaderFlex()], uid);
    if (txt.includes('翻譯')) return attachQR([{ type: 'text', text: '📸 德／捷文菜單常用翻譯：\n• Forelle Müllerin（奶油香煎鱒魚）\n• Apfelstrudel（手工蘋果捲）\n• Kann ich hier Tax Free bekommen?（可以退稅嗎？）' }], uid);

    const qa = matchQA(txt);
    if (qa) return attachQR([{ type: 'text', text: qa }], uid);
    return attachQR([buildWelcomeFlex(uid, u)], uid);
  }

  return [];
}

// =========================================================================
// 6. 影片同款・純內嵌 CSS 手機全螢幕互動頁 (/app) — LINE 內建瀏覽器秒開！
// =========================================================================
function renderMobileAppHtml() {
  return `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0" />
<title>永信・人生四季清單｜官方 LINE 互動服務中心</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif; }
  body { background: #F8F6F1; color: #222826; font-size: 14px; line-height: 1.45; padding-bottom: 24px; }
  body.senior { font-size: 19px; line-height: 1.55; }
  body.senior .t-sm { font-size: 17px !important; }
  body.senior .t-xs { font-size: 15px !important; }
  body.senior .btn { min-height: 52px; font-size: 17px !important; }
  .topbar { background: #1F4437; color: #fff; padding: 14px 16px; position: sticky; top: 0; z-index: 20; box-shadow: 0 2px 10px rgba(0,0,0,0.12); }
  .top-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .brand-k { font-size: 11px; color: #E4C998; font-weight: 700; letter-spacing: 0.5px; }
  .brand-t { font-size: 17px; font-weight: 800; margin-top: 2px; }
  .top-btns { display: flex; gap: 6px; }
  .chip-btn { border: 1px solid rgba(255,255,255,0.35); background: rgba(255,255,255,0.12); color: #fff; padding: 6px 10px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; }
  .chip-btn.active { background: #06C755; border-color: #06C755; }
  .chip-btn.red { background: #C85A4A; border-color: #C85A4A; }
  .stage-bar { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding: 10px 12px; background: #fff; border-bottom: 1px solid #DDD8CE; }
  .st-btn { border: 1px solid #DDD8CE; background: #F8F6F1; color: #1F4437; border-radius: 12px; padding: 8px 4px; text-align: center; font-size: 12px; font-weight: 700; cursor: pointer; }
  .st-btn.on { background: #1F4437; color: #fff; border-color: #1F4437; }
  .wrap { max-width: 520px; margin: 0 auto; padding: 12px; display: flex; flex-direction: column; gap: 12px; }
  .hero-wallet { background: linear-gradient(135deg, #1F4437 0%, #2C5C4B 100%); color: #fff; border-radius: 18px; padding: 16px; box-shadow: 0 4px 14px rgba(31,68,55,0.18); }
  .pts-big { font-size: 30px; font-weight: 900; margin: 4px 0; }
  .bar-bg { background: rgba(255,255,255,0.22); height: 8px; border-radius: 999px; overflow: hidden; margin-top: 8px; }
  .bar-fill { background: #E4C998; height: 100%; transition: width 0.3s; }
  .card { background: #fff; border: 1px solid #DDD8CE; border-radius: 16px; padding: 14px; }
  .card-title { font-size: 15px; font-weight: 800; color: #1F4437; margin-bottom: 8px; display: flex; align-items: center; justify-content: space-between; }
  .grid-6 { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
  .tile { border: 1px solid #DDD8CE; background: #F8F6F1; border-radius: 14px; padding: 12px 10px; text-align: left; cursor: pointer; }
  .tile:active { background: #EBF1EE; }
  .tile-ic { font-size: 20px; }
  .tile-t { font-size: 13px; font-weight: 800; color: #1F4437; margin-top: 4px; }
  .tile-s { font-size: 11px; color: #52605B; margin-top: 2px; }
  .season-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; text-align: center; }
  .s-box { padding: 8px 4px; border-radius: 10px; border: 1px dashed #CCC; color: #888; font-size: 12px; }
  .s-box.done { border: 2px solid #3F6E5D; background: #EBF1EE; color: #1F4437; font-weight: 800; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 0; border-bottom: 1px solid #EFECE6; }
  .row:last-child { border-bottom: 0; }
  .btn { border: 0; border-radius: 10px; padding: 9px 12px; font-size: 13px; font-weight: 700; cursor: pointer; }
  .btn-forest { background: #1F4437; color: #fff; }
  .btn-gold { background: #B68B4C; color: #fff; }
  .btn-red { background: #C85A4A; color: #fff; }
  .btn-pale { background: #EBF1EE; color: #1F4437; }
  .btn-full { width: 100%; margin-top: 8px; }
  .alert { background: #FBEFED; color: #C85A4A; border: 1px solid #F1C9C3; border-radius: 10px; padding: 9px 10px; font-size: 12px; font-weight: 700; margin-top: 8px; }
  .note { background: #EBF1EE; color: #1F4437; border-radius: 10px; padding: 9px 10px; font-size: 12px; margin-top: 6px; }
  .toast { position: fixed; bottom: 16px; left: 50%; transform: translateX(-50%); background: #1F4437; color: #fff; padding: 10px 16px; border-radius: 999px; font-size: 13px; font-weight: 700; box-shadow: 0 4px 16px rgba(0,0,0,0.25); z-index: 50; max-width: 92%; text-align: center; display: none; }
</style>
</head>
<body>
  <div class="topbar">
    <div class="top-row">
      <div>
        <div class="brand-k">YONGSHIN TRAVEL × 官方 LINE 互動中心</div>
        <div class="brand-t">永信・人生四季清單</div>
      </div>
      <div class="top-btns">
        <button id="btnSenior" class="chip-btn" onclick="toggleSenior()">大字版</button>
        <button class="chip-btn red" onclick="openView('emergency')">緊急卡</button>
      </div>
    </div>
  </div>

  <div class="stage-bar">
    <button id="st_pre_purchase" class="st-btn" onclick="setStage('pre_purchase')">① 購前探索</button>
    <button id="st_pre_trip" class="st-btn" onclick="setStage('pre_trip')">② 旅前管家</button>
    <button id="st_in_trip" class="st-btn" onclick="setStage('in_trip')">③ 旅中安心</button>
    <button id="st_post_trip" class="st-btn" onclick="setStage('post_trip')">④ 旅後護照</button>
  </div>

  <div class="wrap">
    <!-- Live Synced Wallet Summary -->
    <div class="hero-wallet">
      <div class="top-row">
        <span class="t-xs" style="color:#E4C998;font-weight:700;">自在會員（已出團 1 次）｜即時同步 LINE 帳號</span>
        <span class="t-xs" style="color:#D9E7E0;">1 點＝NT$1</span>
      </div>
      <div class="pts-big"><span id="vPts">1,400</span> <span style="font-size:15px;font-weight:600;">點</span></div>
      <div id="vSub" class="t-xs" style="color:#D9E7E0;">海外同池 1,400/2,000 ＋ 台灣章 0/300 ＋ 禮遇換點 0</div>
      <div class="bar-bg"><div id="vBar" class="bar-fill" style="width:70%;"></div></div>
    </div>

    <!-- Dynamic Stage 6-Tile Menu -->
    <div class="card">
      <div class="card-title"><span id="menuHeading">④ 旅後護照 × 點數生態（點選下方功能）</span><button class="btn btn-pale" style="padding:4px 8px;font-size:11px;" onclick="apiPost('reset')">重置</button></div>
      <div id="tileGrid" class="grid-6"></div>
    </div>

    <!-- Active Interactive Detail Panel -->
    <div id="detailPanel" class="card"></div>
  </div>

  <div id="toast" class="toast"></div>

<script>
  const params = new URLSearchParams(location.search);
  const uid = params.get('uid') || 'web-guest-' + Math.random().toString(36).slice(2, 8);
  let curStage = params.get('stage') || 'post_trip';
  let curView = params.get('modal') || 'member';
  let userState = null;
  let votesState = { swiss: 12, benelux: 8, nordic: 5 };

  function showToast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.style.display = 'block';
    clearTimeout(window._tt);
    window._tt = setTimeout(() => { t.style.display = 'none'; }, 2800);
  }

  function toggleSenior() {
    document.body.classList.toggle('senior');
    const on = document.body.classList.contains('senior');
    const b = document.getElementById('btnSenior');
    b.classList.toggle('active', on);
    b.textContent = on ? '大字版 ✓' : '大字版';
    showToast(on ? '已切換為熟齡大字版 24px／大按鈕！' : '已切回標準字體');
  }

  async function loadState() {
    const r = await fetch('/api/state?uid=' + encodeURIComponent(uid));
    const d = await r.json();
    userState = d.user;
    votesState = d.votes;
    renderAll();
  }

  async function apiPost(action, payload = {}) {
    const r = await fetch('/api/action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, action, ...payload }),
    });
    const d = await r.json();
    userState = d.user;
    votesState = d.votes;
    if (d.message) showToast(d.message);
    renderAll();
  }

  const STAGE_MENUS = {
    pre_purchase: {
      heading: '① 購前探索（6 大功能）',
      defaultView: 'quiz',
      tiles: [
        ['🧭', '旅行偏好互動工具', '非心理測驗・配對季節', 'quiz'],
        ['🟢', '四季奧捷與燈號', '17.99–19.49 萬測試價', 'seasons'],
        ['🍷', '四季文化沙龍', '掃碼領台灣章 +50 點', 'salon'],
        ['🗳️', '下一季共創票選', '透明公開行程才報名', 'vote'],
        ['🎖️', '實名領隊 IP', '永信國家隊不盲抽', 'leader'],
        ['💬', '23 類旅遊 Q&A', '步數／退稅／防盜', 'qa'],
      ],
    },
    pre_trip: {
      heading: '② 旅前管家（D-30 → D-1）',
      defaultView: 'gift',
      tiles: [
        ['🎁', '行前禮遇 3 選 1', '或一鍵轉換 500 點', 'gift'],
        ['✅', 'D-30 倒數清單', '護照／飲食／離線圖', 'checklist'],
        ['🤝', '90 分鐘見面會', '熟齡一對一代設定', 'briefing'],
        ['✈️', '自願升等選配', '商務艙／湖景／私拍', 'addons'],
        ['🌤️', '奧捷即時天氣', '洋蔥式穿搭建議', 'weather'],
        ['👩‍💼', '聯繫台灣管家', '跨團輪班即時支援', 'butler'],
      ],
    },
    in_trip: {
      heading: '③ 旅中安心（雙領隊安全網）',
      defaultView: 'safety',
      tiles: [
        ['📖', '12 天電子旅行書', '日均 5,720 步零中餐', 'travelbook'],
        ['🗺️', 'D4/D10 半自主', '安心／自在／專屬', 'semiauto'],
        ['🛡️', '60/30/15 安全回報', '出發／一鍵平安／晚到', 'safety'],
        ['📸', '德捷菜單翻譯', '常用句卡＋真人支援', 'translate'],
        ['🚨', '四語緊急聯絡卡', '歐盟 112・離線備援', 'emergency'],
        ['⚡', 'P0–P3 案件分級', 'P1 5 分鐘首回目標', 'escalation'],
      ],
    },
    post_trip: {
      heading: '④ 旅後護照 × 點數生態（365 天）',
      defaultView: 'member',
      tiles: [
        ['🛂', '護照 × 點數錢包', '同池 2,000＋上限 $3k', 'member'],
        ['📚', '返台雙波段相冊', '3日電冊／14–21日書', 'album'],
        ['🥂', '365 天俱樂部', '私宴／心靈航旅 +50', 'club'],
        ['🤝', '親友推薦 MGM', '單筆 $1k／年 $2.5k', 'referral'],
        ['🏔️', '下一站邀請函', '秋季瑞士 14 天折抵', 'nextstop'],
        ['⚖️', '獨立品保窗口', '不刪評・48h 回覆', 'quality'],
      ],
    },
  };

  function setStage(st) {
    curStage = st;
    curView = STAGE_MENUS[st].defaultView;
    renderAll();
  }

  function openView(v) {
    curView = v;
    renderDetail();
    document.getElementById('detailPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function calcPts(u) {
    const trip = Math.min(u.basePoints + (u.tasks.stamp ? 300 : 0) + (u.tasks.wish ? 150 : 0) + (u.tasks.story ? 150 : 0), 2000);
    const tw = Math.min(u.taiwanStamps * 50, 300);
    const gift = u.giftChoice === 'points500' ? 500 : 0;
    return { trip, tw, gift, total: trip + tw + gift };
  }

  function renderAll() {
    if (!userState) return;
    const p = calcPts(userState);
    document.getElementById('vPts').textContent = p.total.toLocaleString();
    document.getElementById('vSub').textContent = '海外同池 ' + p.trip + '/2,000 ＋ 台灣章 ' + p.tw + '/300 ＋ 禮遇換點 ' + p.gift;
    document.getElementById('vBar').style.width = Math.round((p.trip / 2000) * 100) + '%';

    ['pre_purchase', 'pre_trip', 'in_trip', 'post_trip'].forEach(k => {
      document.getElementById('st_' + k).classList.toggle('on', k === curStage);
    });
    const m = STAGE_MENUS[curStage];
    document.getElementById('menuHeading').textContent = m.heading;
    document.getElementById('tileGrid').innerHTML = m.tiles.map(([ic, t, s, v]) =>
      '<button class="tile" onclick="openView(\\'' + v + '\\')"><div class="tile-ic">' + ic + '</div><div class="tile-t t-sm">' + t + '</div><div class="tile-s t-xs">' + s + '</div></button>'
    ).join('');
    renderDetail();
  }

  function renderDetail() {
    const box = document.getElementById('detailPanel');
    const u = userState;
    const p = calcPts(u);

    if (curView === 'member') {
      const salon = u.useSalonVoucher ? 1200 : 0;
      const ptsUse = u.usePointsRedeem !== false ? p.total : 0;
      const ref = u.useReferral ? 1000 : 0;
      const raw = salon + ptsUse + ref;
      const finalD = Math.min(raw, 3000);
      box.innerHTML =
        '<div class="card-title">🛂 人生四季・會員中心（護照 × 任務 × 錢包）</div>' +
        '<div class="t-xs" style="color:#52605B;margin-bottom:8px;">主軌：跨國歐洲四季（1/4）｜集滿 4 章第 4 趟額外 +2,000 點</div>' +
        '<div class="season-grid">' +
          '<div class="s-box">🌸<br>春<br>待集</div>' +
          '<div class="s-box done">☀️<br>夏<br>奧捷✓</div>' +
          '<div class="s-box">🍁<br>秋<br>瑞士?</div>' +
          '<div class="s-box">❄️<br>冬<br>待集</div>' +
        '</div>' +
        '<div class="note t-xs"><strong>獨立・台灣生活體驗章：' + u.taiwanStamps + ' 枚</strong>（與海外章嚴格分軌，每次 +50 點，年上限 300 點）</div>' +
        '<div style="margin-top:12px;font-weight:800;color:#1F4437;">護照任務解鎖（同池封頂 2,000 點防膨脹）</div>' +
        [['stamp', '首旅開章（夏季奧捷章）', 300], ['wish', '完成 1 項人生願望打卡', 150], ['story', '分享旅後故事／完成問卷', 150]].map(([k, l, pts]) =>
          '<div class="row"><span class="t-sm">' + l + '</span><button class="btn ' + (u.tasks[k] ? 'btn-pale' : 'btn-gold') + '" ' + (u.tasks[k] ? 'disabled' : 'onclick="apiPost(\\'task\\',{key:\\'' + k + '\\'})"') + '>' + (u.tasks[k] ? '✓ 已領 +' + pts : '領取 +' + pts) + '</button></div>'
        ).join('') +
        '<div style="margin-top:12px;padding:12px;border:2px solid #B68B4C;border-radius:14px;">' +
          '<div style="font-weight:800;color:#1F4437;margin-bottom:6px;">下趟折抵試算（自動鎖死 NT$3,000 上限）</div>' +
          '<label class="row" style="cursor:pointer;"><span><input type="checkbox" ' + (u.useSalonVoucher ? 'checked' : '') + ' onchange="apiPost(\\'toggle_redeem\\',{field:\\'salon\\'})"> 沙龍折抵券（限 1 張）</span><strong>$1,200</strong></label>' +
          '<label class="row" style="cursor:pointer;"><span><input type="checkbox" ' + (u.usePointsRedeem !== false ? 'checked' : '') + ' onchange="apiPost(\\'toggle_redeem\\',{field:\\'points\\'})"> 會員錢包點數</span><strong>$' + p.total.toLocaleString() + '</strong></label>' +
          '<label class="row" style="cursor:pointer;"><span><input type="checkbox" ' + (u.useReferral ? 'checked' : '') + ' onchange="apiPost(\\'toggle_redeem\\',{field:\\'referral\\'})"> 親友推薦折抵</span><strong>$1,000</strong></label>' +
          '<div class="row"><strong>本筆實際可折抵金額</strong><strong style="font-size:20px;color:#1F4437;">NT$' + finalD.toLocaleString() + '</strong></div>' +
          (raw > 3000 ? '<div class="alert">⚠ 已觸及單筆併用總上限 NT$3,000（原合計 $' + raw.toLocaleString() + '），未用點數保留於錢包！</div>' : '') +
        '</div>';
    } else if (curView === 'gift') {
      const items = [
        ['esim', '① 歐洲 12 日高速 eSIM', '抵歐即用免換卡，見面會可由人員代設定'],
        ['theft', '② 品牌防盜隨身收納組', '直擊歐洲防盜焦慮，輕量貼身好穿搭'],
        ['charger', '③ 歐規萬國多孔快充組', '一顆搞定手機／相機充電'],
        ['points500', '④ 一鍵轉換 500 點會員點數', '直接入帳 LINE 錢包（價值 $500）！'],
      ];
      box.innerHTML = '<div class="card-title">🎁 行前輕奢禮遇 3 選 1（或換 500 點）</div><div class="note t-xs">價值 NT$500、零找零摩擦；四語緊急卡另行配發，不佔名額。</div>' +
        items.map(([id, t, d]) =>
          '<div class="row"><div><div style="font-weight:800;color:#1F4437;">' + t + '</div><div class="t-xs" style="color:#52605B;">' + d + '</div></div><button class="btn ' + (u.giftChoice === id ? 'btn-forest' : 'btn-gold') + '" onclick="apiPost(\\'gift_pick\\',{choice:\\'' + id + '\\'})">' + (u.giftChoice === id ? '✓ 已選' : '選擇') + '</button></div>'
        ).join('');
    } else if (curView === 'safety') {
      const m = { pending: '尚未出發報到（17:30 集合）', departed: '✓ 已出發報到（60/30/15 自動提醒）', safe: '✓ 已回報平安（雙領隊確認）', late: '⚠ 已啟動替代計程車會合協助' };
      box.innerHTML = '<div class="card-title">🛡️ 自由活動安全回報 SOP</div><div class="note"><strong>目前狀態：</strong>' + (m[u.safetyStatus] || m.pending) + '</div>' +
        '<button class="btn btn-pale btn-full" onclick="apiPost(\\'safety_set\\',{status:\\'departed\\'})">1. 出發報到（確認集合點 17:30）</button>' +
        '<button class="btn btn-forest btn-full" onclick="apiPost(\\'safety_set\\',{status:\\'safe\\'})">2. ✅ 我目前平安（活動 90 分鐘一鍵回報）</button>' +
        '<button class="btn btn-gold btn-full" onclick="apiPost(\\'safety_set\\',{status:\\'late\\'})">3. ⏰ 我可能會晚到（啟動安全替代交通）</button>' +
        '<button class="btn btn-red btn-full" onclick="openView(\\'emergency\\')">4. 🚨 開啟中英德捷四語緊急聯絡卡</button>';
    } else if (curView === 'emergency') {
      box.innerHTML = '<div class="card-title" style="color:#C85A4A;">🚨 中英德捷四語防潑水緊急聯絡卡</div>' +
        '<div class="alert">P0 重大事故請先直撥歐盟通用救援：112</div>' +
        '<div class="row"><span>海外隨團領隊</span><strong>+420 777-XXX-XXX</strong></div>' +
        '<div class="row"><span>台灣 24h 緊急專線</span><strong>+886 2-2508-XXXX</strong></div>' +
        '<div class="row"><span>當日連泊飯店</span><strong>Old Town 5★, Praha 1</strong></div>' +
        '<div class="note t-xs"><strong>【無網／遺失手機請直接出示給店家】</strong><br>EN: I am a tourist from Taiwan. Please help me call my tour leader.<br>DE: Ich bin Tourist aus Taiwan. Bitte rufen Sie meinen Reiseleiter an.<br>CS: Jsem turista z Tchaj-wanu. Prosím, zavolejte mému průvodci.</div>';
    } else if (curView === 'album') {
      box.innerHTML = '<div class="card-title">📚 返台雙波段相冊與護照交付進度</div>' +
        '<div class="note"><strong>✅ 第一波｜返台 3 日內（已完成）</strong><br>布拉格共享 2h 旅拍 15 張精修大片＋團體回顧片已上傳 LINE 雲端，並同步開放領取護照任務點數！</div>' +
        '<div class="note" style="background:#F4EDE0;color:#6E4E1E;"><strong>📦 第二波｜返台 14–21 日（印製中）</strong><br>《手工精裝實體相冊》＋銅級 ESG 證書＋實體燙金《人生四季旅人護照》預計下週宅配到府。</div>';
    } else if (curView === 'club') {
      box.innerHTML = '<div class="card-title">🥂 365 天歐洲四季生活俱樂部</div>' +
        [['秋季歐陸會員私宴（台北／台中）', '會員限定價 NT$2,200｜瓦豪酒鄉新酒餐酒會'], ['心靈航旅 2 日（台灣慢旅延伸）', '銜接永信既有關聯商品 NT$17,800 起'], ['維也納百年咖啡與旅拍課', '會員價 NT$1,200（點數可折 $300）']].map(([t, d]) =>
          '<div class="row"><div><div style="font-weight:800;">' + t + '</div><div class="t-xs" style="color:#52605B;">' + d + '</div></div><button class="btn btn-forest" onclick="apiPost(\\'taiwan_stamp\\')">掃碼 +50點</button></div>'
        ).join('');
    } else if (curView === 'referral') {
      box.innerHTML = '<div class="card-title">🤝 親友推薦 MGM 專屬碼</div><div style="padding:14px;text-align:center;border:2px dashed #B68B4C;border-radius:12px;font-size:20px;font-weight:900;color:#1F4437;">YONGSHIN-LIN2027</div><div class="note t-xs">親友首次報名並實際出團後發放（單筆上限 $1,000、年上限 $2,500），與沙龍券及點數併用上限 NT$3,000。</div>';
    } else if (curView === 'nextstop') {
      box.innerHTML = '<div class="card-title">🏔️ 下一站個人化邀請函（跨國第 2 章）</div><div class="note"><strong>秋｜瑞士景觀列車 14 天</strong><br>您目前錢包可折抵 <strong>NT$' + Math.min(p.total, 3000).toLocaleString() + '</strong>！集滿歐洲四季 4 章，第 4 趟額外贈 +2,000 點。</div><button class="btn btn-forest btn-full" onclick="openView(\\'member\\')">前往試算折抵金額</button>';
    } else if (curView === 'quiz') {
      box.innerHTML = '<div class="card-title">🧭 旅行偏好互動工具〔非心理測驗〕</div>' +
        [['時光收藏家｜夏・童話拾光', '清晨無人查理大橋＋國王湖＋共享 2h 旅拍'], ['美好收藏家｜秋・金秋拾光', '瓦豪酒莊品酒私宴＋百年帝國咖啡館'], ['幸福收藏家｜冬・雪夜拾光', '代表聖誕市集＋正裝維也納宮廷音樂會'], ['自由收藏家｜春・花開拾光', '皇家花園繁花＋布拉格半自主探店']].map(([t, d]) =>
          '<button class="tile" style="width:100%;margin-bottom:8px;" onclick="showToast(\\'配對結果：' + t + '！建議預約文化沙龍先驗貨\\')"><div class="tile-t">' + t + '</div><div class="tile-s">' + d + '</div></button>'
        ).join('');
    } else if (curView === 'seasons') {
      box.innerHTML = '<div class="card-title">🟢 四季奧捷 12 天（測試售價與成團燈號）</div>' +
        [['春｜花開拾光', 'NT$179,900', '🟡 已報 10 人（已成團・剩 5 席）'], ['夏｜童話拾光 ★試辦主力', 'NT$189,900', '🟢 試辦第 1 團剩 3 席（已報 13 人）'], ['秋｜金秋拾光', 'NT$179,900', '🟡 已報 9 人（差 1 人成團）'], ['冬｜雪夜拾光', 'NT$194,900', '🟢 已報 11 人（已成團・含備案）']].map(([n, pr, st]) =>
          '<div class="row"><div><strong>' + n + '</strong><div class="t-xs" style="color:#3F6E5D;">' + st + '</div></div><strong style="color:#1F4437;">' + pr + '</strong></div>'
        ).join('');
    } else if (curView === 'salon' || curView === 'vote') {
      const tot = Math.max(1, votesState.swiss + votesState.benelux + votesState.nordic);
      box.innerHTML = '<div class="card-title">🍷 文化沙龍簽到 ＆ 🗳️ 下一季票選</div>' +
        '<button class="btn btn-forest btn-full" style="margin-bottom:10px;" onclick="apiPost(\\'taiwan_stamp\\')">🏅 模擬沙龍現場掃 QR（領台灣生活章 +50 點）</button>' +
        [['swiss', '秋・瑞士景觀列車 14 天'], ['benelux', '春・荷比鬱金香花園 12 天'], ['nordic', '夏・北歐峽灣慢旅 12 天']].map(([k, n]) =>
          '<div class="row"><span>' + n + '（' + Math.round((votesState[k] / tot) * 100) + '%）</span><button class="btn ' + (u.voteChoice === k ? 'btn-forest' : 'btn-pale') + '" onclick="apiPost(\\'vote\\',{opt:\\'' + k + '\\'})">' + (u.voteChoice === k ? '✓ 已投' : '投票') + '</button></div>'
        ).join('');
    } else if (curView === 'travelbook') {
      box.innerHTML = '<div class="card-title">📖 12 天電子旅行書（精選日）</div>' +
        [['D2 布拉格連泊1', '5,500 步 🟢｜遊船省腿力＋五星早午餐'], ['D3 布拉格連泊2', '6,800 步 🟡｜城堡由上往下逛＋共享 2h 專業旅拍'], ['D4 布拉格連泊3', '6,200 步 🟡｜半自主三選一＋€50 餐金'], ['D6 國王湖→湖區', '5,200 步 🟢｜電動船鏡面倒影＋現烤燻鱒魚'], ['D7 哈修塔特', '5,600 步 🟢｜斜坡纜車登天空步道免爬山'], ['D12 返台交付', '3 日電子相冊＋14–21 日精裝書與護照首章']].map(([d, desc]) =>
          '<div class="row"><div><strong>' + d + '</strong><div class="t-xs" style="color:#52605B;">' + desc + '</div></div></div>'
        ).join('');
    } else if (curView === 'semiauto') {
      box.innerHTML = '<div class="card-title">🗺️ D4 / D10 半自主三選一</div><div class="note"><strong>A. 安心同行</strong>：領隊帶隊深度漫步（適合長輩）<br><strong>B. 自在探索</strong>：依 LINE 離線地圖探店＋60/30/15 回報<br><strong>C. 專屬時光</strong>：連泊五星休整或自願預約私拍</div>';
    } else if (curView === 'translate') {
      box.innerHTML = '<div class="card-title">📸 德／捷文菜單翻譯句卡</div><div class="note"><strong>我不吃牛肉與海鮮</strong><br>DE: Ich esse kein Rindfleisch und keine Meeresfrüchte.</div><div class="note"><strong>可以辦理退稅嗎？</strong><br>DE: Kann ich hier Tax Free bekommen? / CS: Můžu dostat Tax Free?</div>';
    } else if (curView === 'leader') {
      box.innerHTML = '<div class="card-title">🎖️ 永信國家隊・實名領隊 IP</div><div class="note"><strong>王明德 資深歐線領隊（16 年資歷）</strong><br>專精奧捷古典音樂史、布拉格無雷攝影動線與熟齡照護；行前 14 天見面會親自亮相不盲抽！</div>';
    } else if (curView === 'checklist') {
      box.innerHTML = '<div class="card-title">✅ D-30 → D-1 行前倒數清單</div><div class="note">✓ D-30 護照效期＆過敏飲食建檔<br>✓ D-14 90 分鐘雙領隊見面會（熟齡代設定）<br>○ D-7 選行前禮遇 3 選 1＋下載離線地圖<br>○ D-1 機場分艙報到與雙領隊直撥</div>';
    } else if (curView === 'briefing') {
      box.innerHTML = '<div class="card-title">🤝 90 分鐘雙領隊行前見面會</div><div class="note">10m 雙領隊介紹 → 10m 破冰 → 15m 行程 → 10m 機場分艙 → 15m 防盜換匯 → <strong>15m 熟齡 LINE 大字版一對一代設定</strong> → 15m Q&A</div>';
    } else if (curView === 'addons') {
      box.innerHTML = '<div class="card-title">✈️ 自願升等選配（公開價差）</div><div class="row"><span>豪經／商務艙</span><strong>依航司票差</strong></div><div class="row"><span>湖區湖景房</span><strong>+$4,800/晚起</strong></div><div class="row"><span>私人專屬旅拍 2h</span><strong>$12,000/組</strong></div>';
    } else if (curView === 'weather') {
      box.innerHTML = '<div class="card-title">🌤️ 奧捷即時預報</div><div class="note">布拉格 16–25°C 晴｜國王湖 13–22°C 偶陣雨｜維也納 18–27°C 晴（音樂會備正裝）</div>';
    } else if (curView === 'butler' || curView === 'escalation') {
      box.innerHTML = '<div class="card-title">👩‍💼 雙領隊輪班與 P0–P3 目標</div><div class="note">海外領隊 08–20 CET＋台灣管家早 09–18／晚 17–02 CST（02–09 緊急待命）。<br>P0 直撥 112｜P1 5 分鐘首回｜P2 15 分鐘｜P3 30 分鐘。</div>';
    } else if (curView === 'quality') {
      box.innerHTML = '<div class="card-title">⚖️ 獨立品保客訴窗口</div><div class="note">不經原帶團領隊轉手，48 小時內書面回覆；遇社群負評絕不刪評、24 小時內具名回應處理進度。</div>';
    } else {
      box.innerHTML = '<div class="card-title">💬 23 類旅遊 Q&A 精華</div><div class="note">• 日均 5,720 步省力連泊、長輩友善<br>• 全含小費、2h 旅拍與雙波段相冊<br>• 單筆優惠併用上限 NT$3,000</div>';
    }
  }

  loadState();
</script>
</body>
</html>`;
}

// =========================================================================
// 7. Express 伺服器與 API 路由
// =========================================================================
const app = express();
const config = { channelSecret, channelAccessToken };
const client = channelAccessToken ? new line.messagingApi.MessagingApiClient({ channelAccessToken }) : null;

app.get('/', (req, res) => res.redirect('/app'));
app.get('/app', (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(renderMobileAppHtml());
});
app.get('/health', (req, res) => {
  res.status(200).json({ ok: true, service: 'yongshin-line-bot', version: 'v2-full-4stage-webapp', configured: Boolean(channelSecret && channelAccessToken) });
});

app.get('/api/state', (req, res) => {
  const uid = String(req.query.uid || 'web-guest');
  res.json({ user: getUser(uid), votes: db.votes });
});

app.post('/api/action', express.json(), (req, res) => {
  const { uid = 'web-guest', action, key, choice, status, opt, field } = req.body || {};
  let message = '';
  if (action === 'reset') { resetUser(uid); message = '已重置體驗狀態（1,400 基本點）'; }
  else if (action === 'task') { const r = unlockTask(uid, key); message = r.ok ? `已領取 ${r.info.label} +${r.info.pts} 點！` : '此任務已領取過'; }
  else if (action === 'taiwan_stamp') { const r = addTaiwanStamp(uid); message = r.capped ? '已核發台灣生活章（本年 300 點已達上限）' : `掃碼成功！獲台灣生活章 +${r.addedPoints} 點！`; }
  else if (action === 'gift_pick') { setGiftChoice(uid, choice); message = choice === 'points500' ? '已一鍵轉換 500 點入 LINE 錢包！' : '已登記您的行前輕奢禮遇！'; }
  else if (action === 'safety_set') { setSafetyStatus(uid, status); message = '已更新安全回報狀態並同步雙領隊！'; }
  else if (action === 'vote') { castVote(uid, opt); message = '感謝投票！公開完整行程售價後將通知您！'; }
  else if (action === 'toggle_redeem') { toggleRedeem(uid, field); }
  res.json({ user: getUser(uid), votes: db.votes, message });
});

if (channelSecret) {
  app.post('/webhook', line.middleware(config), async (req, res) => {
    try {
      const events = req.body.events || [];
      await Promise.all(
        events.map(async (event) => {
          const messages = handleEventLogic(event);
          if (messages.length > 0 && event.replyToken && client) {
            await client.replyMessage({ replyToken: event.replyToken, messages: messages.slice(0, 5) });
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
  app.post('/webhook', express.json(), (req, res) => res.status(503).json({ error: 'Missing LINE env vars' }));
}

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log(`✅ 永信 LINE Bot v2 全功能版啟動於 port ${port}（含 /app 互動頁）`));
}

module.exports = { app, handleEventLogic, renderMobileAppHtml };
