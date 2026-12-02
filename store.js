const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '..', 'data', 'users.json');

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
