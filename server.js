require('dotenv').config();
const express = require('express');
const line = require('@line/bot-sdk');
const store = require('./store');
const flex = require('./flexTemplates');
const { matchQA } = require('./qaKnowledge');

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
  const { ensureDefaultRichMenu } = require('./setupRichMenu');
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
