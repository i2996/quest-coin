// 저금통 이자 계산 (순수 함수 — schema.sql 의 qc_unsave 와 같은 규칙)
//  - 하루 이자: 넣어둔 '꽉 찬 날수' × 하루 이자율 (만기까지만)
//  - 만기 보너스: 기간을 다 채우면 원금 × 보너스율
//  - 이자율은 저금할 때 기록해 둔 값(daily_bp, bonus_bp)을 씀. bp = 0.01% (100bp = 1%)
const DAY = 86400000;

export const TERMS = {
  week: { days: 7, label: '1주' },
  month: { days: 30, label: '한 달' },
};
export const DEFAULT_RATES = { daily_bp: 100, week_bp: 300, month_bp: 1000 };

/** 가족 공간 설정의 이자율 (없으면 기본값) */
export function ratesOf(space = {}) {
  return {
    daily_bp: space.save_daily_bp ?? DEFAULT_RATES.daily_bp,
    week_bp: space.save_week_bonus_bp ?? DEFAULT_RATES.week_bp,
    month_bp: space.save_month_bonus_bp ?? DEFAULT_RATES.month_bp,
  };
}
export const bonusBp = (rates, term) => (term === 'month' ? rates.month_bp : rates.week_bp);
/** 100bp → '1%', 50bp → '0.5%' */
export const pctLabel = (bp) => `${Number((bp / 100).toFixed(2))}%`;

/** 저금 하나의 지금 값어치 */
export function savingValue(s, nowMs = Date.now()) {
  const termDays = s.term_days || TERMS[s.term]?.days || 7;
  const start = new Date(s.started_at).getTime();
  const days = Math.min(termDays, Math.max(0, Math.floor((nowMs - start) / DAY)));
  const interest = Math.floor((s.principal * s.daily_bp * days) / 10000);
  const matured = days >= termDays;
  const bonus = matured ? Math.floor((s.principal * s.bonus_bp) / 10000) : 0;
  return {
    days, termDays, interest, bonus, matured,
    total: s.principal + interest + bonus,
    daysLeft: termDays - days,
    maturesAt: start + termDays * DAY,
    pct: Math.round((days / termDays) * 100),
    /** 만기까지 두면 받을 것 */
    atMaturity: s.principal + Math.floor((s.principal * s.daily_bp * termDays) / 10000) + Math.floor((s.principal * s.bonus_bp) / 10000),
  };
}

/** 저금하기 전에 미리보기: 만기까지 두면 이자·보너스 */
export function preview(amount, term, rates) {
  const days = TERMS[term].days;
  const interest = Math.floor((amount * rates.daily_bp * days) / 10000);
  const bonus = Math.floor((amount * bonusBp(rates, term)) / 10000);
  return { days, interest, bonus, total: amount + interest + bonus };
}
