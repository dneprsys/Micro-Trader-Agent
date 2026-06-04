/**
 * Стратегия RSI Divergence + VWAP Bounce
 * Бычья дивергенция: цена ниже, RSI выше = разворот вверх
 */
export function strategyRSIDivergence(ohlcv, indicators) {
  const prices = indicators.closes;
  const rsi = indicators.rsi14;
  const close = prices.at(-1);
  const atr = indicators.atr14.at(-1);

  // Бычья дивергенция
  const bullDiv = prices.at(-1) < prices.at(-5) && rsi.at(-1) > rsi.at(-5);
  const oversold = rsi.at(-1) < 40;
  const aboveEMA200 = close > indicators.ema200.at(-1);

  if (bullDiv && oversold && aboveEMA200) {
    return { signal: 'LONG', strength: 'MEDIUM', reason: 'Bullish Divergence + Oversold' };
  }

  // Медвежья дивергенция
  const bearDiv = prices.at(-1) > prices.at(-5) && rsi.at(-1) < rsi.at(-5);
  const overbought = rsi.at(-1) > 60;
  const belowEMA200 = close < indicators.ema200.at(-1);

  if (bearDiv && overbought && belowEMA200) {
    return { signal: 'SHORT', strength: 'MEDIUM', reason: 'Bearish Divergence + Overbought' };
  }

  return { signal: null, reason: 'No divergence detected' };
}

export default strategyRSIDivergence;
