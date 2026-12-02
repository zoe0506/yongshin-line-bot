require('dotenv').config();
const fs = require('fs');
const path = require('path');

const TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const IMG_PATH = path.join(__dirname, '..', 'assets', 'richmenu_main.jpg');

if (!TOKEN) {
  console.error('❌ 找不到 LINE_CHANNEL_ACCESS_TOKEN！請先設定 .env 或環境變數後再執行。');
  process.exit(1);
}

const RICH_MENU_OBJECT = {
  size: { width: 2500, height: 1686 },
  selected: true,
  name: '永信・人生四季清單主選單',
  chatBarText: '開啟永信・人生四季服務選單',
  areas: [
    // 上排左：旅行偏好互動工具
    {
      bounds: { x: 0, y: 0, width: 833, height: 843 },
      action: { type: 'postback', label: '旅行偏好工具', data: 'action=quiz', displayText: '開啟旅行偏好互動工具' },
    },
    // 上排中：四季奧捷與即時成團燈號
    {
      bounds: { x: 833, y: 0, width: 834, height: 843 },
      action: { type: 'postback', label: '四季奧捷與燈號', data: 'action=seasons', displayText: '查看四季奧捷與成團燈號' },
    },
    // 上排右：行前輕奢禮遇 3 選 1（或換 500 點）
    {
      bounds: { x: 1667, y: 0, width: 833, height: 843 },
      action: { type: 'postback', label: '行前禮遇 3 選 1', data: 'action=gift', displayText: '查看行前輕奢禮遇 3 選 1' },
    },
    // 下排左：護照 × 點數錢包（三合一會員中心）
    {
      bounds: { x: 0, y: 843, width: 833, height: 843 },
      action: { type: 'postback', label: '護照與點數錢包', data: 'action=member', displayText: '開啟人生四季・會員中心' },
    },
    // 下排中：安全回報與四語緊急卡
    {
      bounds: { x: 833, y: 843, width: 834, height: 843 },
      action: { type: 'postback', label: '安全回報與緊急卡', data: 'action=safety', displayText: '開啟旅中安全回報與緊急卡' },
    },
    // 下排右：文化沙龍簽到與下一季票選
    {
      bounds: { x: 1667, y: 843, width: 833, height: 843 },
      action: { type: 'postback', label: '文化沙龍與票選', data: 'action=salon', displayText: '查看四季文化沙龍與下一季票選' },
    },
  ],
};

async function main() {
  console.log('1/3 正在建立 LINE 圖文選單（2500×1686）...');
  const createRes = await fetch('https://api.line.me/v2/bot/richmenu', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(RICH_MENU_OBJECT),
  });
  const createData = await createRes.json();
  if (!createRes.ok) {
    throw new Error(`建立圖文選單失敗：${JSON.stringify(createData)}`);
  }
  const richMenuId = createData.richMenuId;
  console.log('   ✓ 已取得 richMenuId:', richMenuId);

  console.log('2/3 正在上傳大地森綠 6 格圖文底圖 assets/richmenu_main.jpg ...');
  const imgBuffer = fs.readFileSync(IMG_PATH);
  const uploadRes = await fetch(`https://api-data.line.me/v2/bot/richmenu/${richMenuId}/content`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'image/jpeg',
    },
    body: imgBuffer,
  });
  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`上傳圖片失敗：${errText}`);
  }
  console.log('   ✓ 圖片上傳完成');

  console.log('3/3 正在設為所有好友預設圖文選單...');
  const defaultRes = await fetch(`https://api.line.me/v2/bot/user/all/richmenu/${richMenuId}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
    },
  });
  if (!defaultRes.ok) {
    const errText = await defaultRes.text();
    throw new Error(`設定預設選單失敗：${errText}`);
  }
  console.log('🎉 全部完成！現在打開手機 LINE 進入你的官方帳號，底部就會出現永信 6 格圖文選單！');
}

main().catch((err) => {
  console.error('❌ 執行失敗：', err.message);
  process.exit(1);
});
