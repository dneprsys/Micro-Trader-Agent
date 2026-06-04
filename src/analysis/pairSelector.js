import { createLogger } from '../utils/logger.js';
import { normalizeOHLCV } from '../utils/ohlcv.js';

const log = createLogger('PairSelector');

export class PairSelector {
  constructor(platform) {
    this.platform = platform;
    this.pairScores = {};
  }

  /**
   * Оценить качество пары по волатильности и объёму
   */
  async scorePair(pair, ohlcv) {
    if (!ohlcv || ohlcv.length < 50) return 0;

    const candles = normalizeOHLCV(ohlcv);
    const closes = candles.map(c => c[4]);
    const volumes = candles.map(c => c[5]);

    // 1. Волатильность (ATR%)
    const returns = [];
    for (let i = 1; i < closes.length; i++) {
      returns.push((closes[i] - closes[i - 1]) / closes[i - 1]);
    }
    const volatility = Math.sqrt(
      returns.reduce((sum, r) => sum + r * r, 0) / returns.length
    );

    // 2. Объём
    const avgVolume = volumes.reduce((a, b) => a + b, 0) / volumes.length;
    const volumeScore = Math.min(1, avgVolume / 1000000); // Нормализовать по 1М

    // 3. Сила тренда (EMA)
    const ema9 = this.calculateEMA(closes, 9);
    const ema21 = this.calculateEMA(closes, 21);
    const lastEMA9 = ema9[ema9.length - 1];
    const lastEMA21 = ema21[ema21.length - 1];

    let trendScore = 0;
    if (lastEMA9 > lastEMA21) {
      trendScore = Math.min(1, (lastEMA9 - lastEMA21) / lastEMA21);
    } else {
      trendScore = Math.min(1, (lastEMA21 - lastEMA9) / lastEMA21);
    }

    // Итоговый скор: 40% волатильность + 30% объём + 30% тренд
    const score = (volatility * 0.4) + (volumeScore * 0.3) + (trendScore * 0.3);

    this.pairScores[pair] = {
      score: score.toFixed(4),
      volatility: volatility.toFixed(4),
      volume: volumeScore.toFixed(4),
      trend: trendScore.toFixed(4),
    };

    return parseFloat(score.toFixed(4));
  }

  /**
   * Найти лучшую пару для торговли
   */
  async selectBestPair(candidates = null) {
    try {
      // Получить список пар
      let pairs = candidates || await this.platform.getTopVolatilePairs(10);

      if (!pairs || pairs.length === 0) {
        log.warn('No pairs available');
        return 'BTC/USDT'; // Fallback
      }

      // Оценить каждую пару
      const scores = {};
      for (const pair of pairs) {
        const ohlcv = await this.platform.getCandles(pair, '1h', 100);
        const score = await this.scorePair(pair, ohlcv);
        scores[pair] = score;
      }

      // Выбрать с наивысшим скором
      const best = Object.entries(scores).sort((a, b) => b[1] - a[1])[0];

      log.info(`📊 Best pair: ${best[0]} (score: ${best[1].toFixed(4)})`);
      log.info(`   Volatility: ${this.pairScores[best[0]].volatility} | Volume: ${this.pairScores[best[0]].volume} | Trend: ${this.pairScores[best[0]].trend}`);

      return best[0];
    } catch (error) {
      log.error(`Failed to select pair: ${error.message}`);
      return 'BTC/USDT';
    }
  }

  /**
   * Простой EMA расчёт
   */
  calculateEMA(values, period) {
    const k = 2 / (period + 1);
    const ema = [values[0]];

    for (let i = 1; i < values.length; i++) {
      ema.push(values[i] * k + ema[i - 1] * (1 - k));
    }

    return ema;
  }

  /**
   * Получить отчёт по всем парам
   */
  getScoresReport() {
    return this.pairScores;
  }
}

export default PairSelector;
