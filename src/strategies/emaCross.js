/**
 * Стратегия EMA Cross + RSI Filter
 * Тренд на 1h + откат на 15m + вход на 5m пересечением EMA
 */
export function strategyEMACross(ind1h, ind15m, ind5m) {
  // Проверка тренда на 1h
  const trendUp = ind1h.ema9.at(-1) > ind1h.ema21.at(-1) &&
                  ind1h.ema21.at(-1) > ind1h.ema50.at(-1);

  const trendDown = ind1h.ema9.at(-1) < ind1h.ema21.at(-1) &&
                    ind1h.ema21.at(-1) < ind1h.ema50.at(-1);

  if (!trendUp && !trendDown) {
    return { signal: null, reason: 'No clear trend on 1h' };
  }

  // Откат на 15m (RSI в нейтральной зоне)
  const rsi15m = ind15m.rsi14.at(-1);
  const pullback = rsi15m > 40 && rsi15m < 60;

  // Пересечение EMA на 5m
  const ema9_5m = ind5m.ema9.at(-1);
  const ema21_5m = ind5m.ema21.at(-1);
  const ema9_5m_prev = ind5m.ema9.at(-2);
  const ema21_5m_prev = ind5m.ema21.at(-2);

  const emaJustCrossedUp = ema9_5m_prev <= ema21_5m_prev && ema9_5m > ema21_5m;
  const emaJustCrossedDown = ema9_5m_prev >= ema21_5m_prev && ema9_5m < ema21_5m;

  // MACD подтверждение
  const macdBullish = ind5m.macd.histogram.at(-1) > 0;
  const macdBearish = ind5m.macd.histogram.at(-1) < 0;

  if (trendUp && pullback && emaJustCrossedUp && macdBullish) {
    return { signal: 'LONG', strength: 'HIGH', reason: 'EMA Cross + Pullback + MACD' };
  }

  if (trendDown && !pullback && emaJustCrossedDown && macdBearish) {
    return { signal: 'SHORT', strength: 'HIGH', reason: 'EMA Cross Down + MACD' };
  }

  return { signal: null, reason: 'Conditions not met' };
}

export default strategyEMACross;
