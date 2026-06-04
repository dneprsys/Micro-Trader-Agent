import { EMA, RSI, MACD, ATR, BollingerBands, OBV, Stochastic } from 'technicalindicators';
import { normalizeOHLCV } from '../utils/ohlcv.js';

export function calculateIndicators(ohlcv) {
  if (!ohlcv || ohlcv.length < 200) {
    throw new Error('Недостаточно данных для расчёта индикаторов (нужно ≥200 свечей)');
  }

  const candles = normalizeOHLCV(ohlcv);
  const closes = candles.map(c => c[4]);
  const highs = candles.map(c => c[2]);
  const lows = candles.map(c => c[3]);
  const volumes = candles.map(c => c[5]);

  const ema9 = EMA.calculate({ values: closes, period: 9 });
  const ema21 = EMA.calculate({ values: closes, period: 21 });
  const ema50 = EMA.calculate({ values: closes, period: 50 });
  const ema200 = EMA.calculate({ values: closes, period: 200 });

  const rsi14 = RSI.calculate({ values: closes, period: 14 });

  const macdResult = MACD.calculate({ values: closes, fastPeriod: 12, slowPeriod: 26, signalPeriod: 9 });
  const macd = {
    line: macdResult.map(m => m.MACD || 0),
    signal: macdResult.map(m => m.signal || 0),
    histogram: macdResult.map(m => m.histogram || 0),
  };

  const atr14 = ATR.calculate({ high: highs, low: lows, close: closes, period: 14 });

  const bbResult = BollingerBands.calculate({ values: closes, period: 20, stdDev: 2 });
  const bbands = {
    upper: bbResult.map(b => b.upper || 0),
    middle: bbResult.map(b => b.middle || 0),
    lower: bbResult.map(b => b.lower || 0),
  };

  const stochResult = Stochastic.calculate({ high: highs, low: lows, close: closes, period: 14, signalPeriod: 3 });
  const stoch = {
    k: stochResult.map(s => s.k || 0),
    d: stochResult.map(s => s.d || 0),
  };

  const obv = OBV.calculate({ close: closes, volume: volumes });

  return {
    ema9, ema21, ema50, ema200,
    rsi14, macd, stoch,
    atr14, bbands, obv,
    closes, highs, lows, volumes,
  };
}

export function detectTrend(indicators) {
  const ema9 = indicators.ema9.at(-1);
  const ema21 = indicators.ema21.at(-1);
  const ema50 = indicators.ema50.at(-1);
  const ema200 = indicators.ema200.at(-1);

  if (ema9 > ema21 && ema21 > ema50 && ema50 > ema200) {
    return { direction: 'UPTREND', strength: 'STRONG' };
  }
  if (ema9 > ema21 && ema21 > ema50) {
    return { direction: 'UPTREND', strength: 'MEDIUM' };
  }
  if (ema9 > ema21) {
    return { direction: 'UPTREND', strength: 'WEAK' };
  }

  if (ema9 < ema21 && ema21 < ema50 && ema50 < ema200) {
    return { direction: 'DOWNTREND', strength: 'STRONG' };
  }
  if (ema9 < ema21 && ema21 < ema50) {
    return { direction: 'DOWNTREND', strength: 'MEDIUM' };
  }
  if (ema9 < ema21) {
    return { direction: 'DOWNTREND', strength: 'WEAK' };
  }

  return { direction: 'RANGING', strength: 'NONE' };
}

export function getRSIZone(indicators) {
  const rsi = indicators.rsi14.at(-1);
  if (!rsi) return 'NEUTRAL';
  if (rsi > 70) return 'OVERBOUGHT';
  if (rsi > 60) return 'STRONG_UP';
  if (rsi > 40) return 'NEUTRAL_UP';
  if (rsi > 30) return 'NEUTRAL_DOWN';
  return 'OVERSOLD';
}

export function getMACDSignal(indicators) {
  const line = indicators.macd.line.at(-1);
  const signal = indicators.macd.signal.at(-1);
  const histogram = indicators.macd.histogram.at(-1);

  if (!line || !signal || histogram === undefined) return null;
  if (line > signal && histogram > 0) return 'BULLISH';
  if (line < signal && histogram < 0) return 'BEARISH';
  return 'NEUTRAL';
}

export default {
  calculateIndicators,
  detectTrend,
  getRSIZone,
  getMACDSignal,
};
