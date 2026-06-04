export function normalizeCandle(candle, fallbackTimestamp = Date.now()) {
  if (!Array.isArray(candle)) {
    throw new Error('Invalid OHLCV candle');
  }

  if (candle.length >= 6) {
    return candle.slice(0, 6).map(Number);
  }

  if (candle.length === 5) {
    const [open, high, low, close, volume] = candle;
    return [fallbackTimestamp, open, high, low, close, volume].map(Number);
  }

  throw new Error('Invalid OHLCV candle length');
}

export function normalizeOHLCV(ohlcv, timeframeMs = 60000) {
  if (!Array.isArray(ohlcv)) {
    return [];
  }

  const start = Date.now() - ohlcv.length * timeframeMs;
  return ohlcv.map((candle, index) => normalizeCandle(candle, start + index * timeframeMs));
}

export function getTimeframeMs(timeframe) {
  const match = /^(\d+)(m|h|d)$/.exec(String(timeframe || '1m'));
  if (!match) return 60000;

  const value = Number(match[1]);
  const unit = match[2];

  if (unit === 'm') return value * 60000;
  if (unit === 'h') return value * 60 * 60000;
  if (unit === 'd') return value * 24 * 60 * 60000;
  return 60000;
}
