const store = require('./store');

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
