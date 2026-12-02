const assert = require('assert');
const store = require('../src/store');
const { handleEventLogic } = require('../src/server');

const uid = 'test-user-001';
store.resetUser(uid);

// 1. Follow event -> Welcome Flex
const mFollow = handleEventLogic({ type: 'follow', source: { userId: uid } });
assert.strictEqual(mFollow.length, 1);
assert.strictEqual(mFollow[0].type, 'flex');

// 2. Unlock all 3 passport tasks -> Same-pool cap 2,000 points
handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: 'action=task&key=stamp' } });
handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: 'action=task&key=wish' } });
handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: 'action=task&key=story' } });
const uAfterTasks = store.getUser(uid);
assert.strictEqual(store.getTripPoolPoints(uAfterTasks), 2000, 'Trip pool must cap at 2,000');

// 3. Taiwan Life Stamps (+50pt each, annual cap 300pt even after 8 check-ins)
for (let i = 0; i < 8; i++) {
  handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: 'action=taiwan_stamp' } });
}
assert.strictEqual(store.getTaiwanPoints(store.getUser(uid)), 300, 'Taiwan stamp points must cap at 300/year');

// 4. Pre-trip Gift 3-in-1 -> Convert to 500 points
handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: 'action=gift_pick&choice=points500' } });
assert.strictEqual(store.getTotalPoints(store.getUser(uid)), 2800, 'Total should be 2000 + 300 + 500 = 2800');

// 5. Redemption stacking ceiling NT$3,000 enforcement
store.toggleRedemptionOption(uid, 'referral'); // salon (1200) + points (2800) + referral (1000) = 5000 raw
const red = store.calculateRedemption(store.getUser(uid));
assert.strictEqual(red.rawTotal, 5000);
assert.strictEqual(red.finalDiscount, 3000, 'Single-order stacking cap must lock at NT$3,000');
assert.strictEqual(red.capped, true);

// 6. All main menus & QA keyword matching
for (const action of ['quiz', 'seasons', 'itinerary', 'safety', 'emergency_card', 'salon', 'redeem_calc']) {
  const res = handleEventLogic({ type: 'postback', source: { userId: uid }, postback: { data: `action=${action}` } });
  assert.ok(res.length >= 1, `Action ${action} should return message`);
}
const qaRes = handleEventLogic({ type: 'message', source: { userId: uid }, message: { type: 'text', text: '長輩走太多路會很累嗎？' } });
assert.ok(qaRes[0].text.includes('5,720'), 'QA should return walking pace 5,720 steps');

store.resetUser(uid);
console.log('✅ ALL YONGSHIN LINE BOT LOGIC TESTS PASSED (100% aligned with v7 financial & operational rules)!');
