/**
 * Стратегия Bollinger Squeeze + Breakout
 * Сжатие полос → взрыв волатильности
 */
export function strategyBBSqueeze(indicators) {
  const bb = indicators.bbands;
  const close = indicators.closes.at(-1);
  const macdHist = indicators.macd.histogram.at(-1);

  // Сжатие полос
  const bandwidth = (bb.upper.at(-1) - bb.lower.at(-1)) / bb.middle.at(-1);

  // Средняя ширина полос за 20 свечей
  const bandwidths = [];
  for (let i = 0; i < 20 && i < bb.upper.length; i++) {
    const idx = bb.upper.length - 1 - i;
    bandwidths.push((bb.upper[idx] - bb.lower[idx]) / bb.middle[idx]);
  }
  const avgBandwidth = bandwidths.reduce((a, b) => a + b, 0) / bandwidths.length;

  const isSqueeze = bandwidth < avgBandwidth * 0.7;

  if (!isSqueeze) {
    return { signal: null, reason: 'No squeeze detected' };
  }

  // Пробой после сжатия
  const breakoutUp = close > bb.upper.at(-1) && macdHist > 0;
  const breakoutDown = close < bb.lower.at(-1) && macdHist < 0;

  if (breakoutUp) {
    return { signal: 'LONG', strength: 'MEDIUM', reason: 'Squeeze Breakout Up' };
  }

  if (breakoutDown) {
    return { signal: 'SHORT', strength: 'MEDIUM', reason: 'Squeeze Breakout Down' };
  }

  return { signal: null, reason: 'No breakout after squeeze' };
}

export default strategyBBSqueeze;
