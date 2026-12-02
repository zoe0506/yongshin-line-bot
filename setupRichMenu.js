const fs = require('fs');
const path = require('path');

const MENU_NAME = '永信・人生四季清單主選單';
const IMG_PATH = path.join(__dirname, '..', 'assets', 'richmenu_main.jpg');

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
  if (!token) {
    return { skipped: true, reason: 'missing token' };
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
