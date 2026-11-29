// 저금통 이자 테스트: node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { savingValue, preview, ratesOf, pctLabel, bonusLabel } from '../js/logic/savings.js';

const DAY = 86400000;
const start = Date.UTC(2026, 10, 1, 3, 0, 0);
const s = (o = {}) => ({ principal: 100, term: 'week', term_days: 7, daily_bp: 100, bonus_bp: 300, started_at: new Date(start).toISOString(), ...o });

test('하루가 꽉 차야 이자가 붙어요', () => {
  assert.equal(savingValue(s(), start + DAY - 1).interest, 0);
  assert.equal(savingValue(s(), start + DAY).interest, 1);
  assert.equal(savingValue(s(), start + 3 * DAY + 5000).days, 3);
});

test('만기 전에 찾으면 날수만큼 이자, 보너스 없음', () => {
  const v = savingValue(s(), start + 5 * DAY);
  assert.deepEqual([v.days, v.interest, v.bonus, v.matured, v.total, v.daysLeft], [5, 5, 0, false, 105, 2]);
});

test('만기를 채우면 이자 + 만기 보너스, 그 뒤로는 더 안 늘어요', () => {
  const v = savingValue(s(), start + 7 * DAY);
  assert.deepEqual([v.interest, v.bonus, v.matured, v.total], [7, 3, true, 110]);
  assert.equal(savingValue(s(), start + 20 * DAY).total, 110);
  assert.equal(v.atMaturity, 110);
});

test('한 달 저금', () => {
  const m = s({ term: 'month', term_days: 30, bonus_bp: 1000, principal: 200 });
  assert.equal(savingValue(m, start + 30 * DAY).total, 200 + 60 + 20);
  assert.equal(savingValue(m, start + 10 * DAY).total, 220);
});

test('미리보기·기본 이자율·퍼센트 표시', () => {
  const r = ratesOf({});
  assert.deepEqual(preview(100, 'week', r), { days: 7, interest: 7, bonus: 3, total: 110 });
  assert.deepEqual(preview(100, 'month', r), { days: 30, interest: 30, bonus: 10, total: 140 });
  assert.equal(ratesOf({ save_daily_bp: 50 }).daily_bp, 50);
  assert.equal(pctLabel(50), '0.5%');
  assert.equal(pctLabel(1000), '10%');
});

test('적은 코인은 소수점 버림', () => {
  assert.equal(savingValue(s({ principal: 30 }), start + 3 * DAY).interest, 0); // 30×1%×3 = 0.9
  assert.equal(savingValue(s({ principal: 30 }), start + 4 * DAY).interest, 1);
});

test('보너스 코인 방식: 넣은 양과 상관없이 정해진 코인', () => {
  const r = ratesOf({ save_bonus_mode: 'coins', save_week_bonus_coins: 30, save_month_bonus_coins: 200, save_min: 100 });
  assert.equal(r.min, 100);
  assert.equal(bonusLabel(r, 'week'), '+30코인');
  assert.equal(bonusLabel(ratesOf({}), 'month'), '+10%');
  assert.deepEqual(preview(1000, 'week', r), { days: 7, interest: 70, bonus: 30, total: 1100 });
  assert.deepEqual(preview(1000, 'month', r), { days: 30, interest: 300, bonus: 200, total: 1500 });
  const w = s({ principal: 1000, bonus_bp: 0, bonus_coins: 30 });
  assert.equal(savingValue(w, start + 7 * DAY).bonus, 30);
  assert.equal(savingValue(w, start + 6 * DAY).bonus, 0);
  assert.equal(savingValue(w, start).atMaturity, 1000 + 70 + 30);
});
