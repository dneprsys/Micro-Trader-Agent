import { createLogger } from '../utils/logger.js';
import RiskManager from '../risk/riskManager.js';
import { calculateIndicators } from '../indicators/index.js';
import { normalizeOHLCV } from '../utils/ohlcv.js';

const log = createLogger('Backtester');

export class Backtester {
  constructor(config) {
    this.symbol = config.symbol || 'BTC/USDT';
    this.timeframe = config.timeframe || '15m';
    this.balance = config.balance || 100;
    this.leverage = config.leverage || 100;
    this.riskManager = new RiskManager({
      balance: this.balance,
      leverage: this.leverage,
      riskPerTrade: 0.01,
      maxDailyLoss: 0.03,
      maxOpenTrades: 3,
    });

    this.trades = [];
    this.results = {};
  }

  /**
   * Запустить бэктест на исторических данных
   */
  async backtest(ohlcv, strategy) {
    log.info(`Starting backtest: ${this.symbol} on ${this.timeframe}`);
    const candles = normalizeOHLCV(ohlcv);

    if (candles.length < 200) {
      log.error('Insufficient data for backtest');
      return null;
    }

    let skippedCandles = 0;

    // Раскатить по всем свечам
    for (let i = 200; i < candles.length; i++) {
      const historySlice = candles.slice(i - 200, i);

      try {
        const indicators = calculateIndicators(historySlice);
        const close = candles[i][4];
        const atr = indicators.atr14.at(-1);

        // Проверить выходы
        const exits = this.riskManager.checkExits(this.symbol, close);
        exits.forEach(exit => {
          const closed = this.riskManager.closePosition(exit.id, exit.price, exit.reason);
          if (closed) {
            this.trades.push(closed);
          }
        });

        // Сигнал от стратегии
        const signal = strategy(indicators);

        if (signal && signal.signal && this.riskManager.openPositions.length === 0) {
          const canOpen = this.riskManager.canOpenTrade(
            this.symbol,
            signal.signal,
            close,
            close - atr * 2,
            atr
          );

          if (canOpen.allowed) {
            const sl = signal.signal === 'LONG' ? close - atr * 2 : close + atr * 2;
            const tp = signal.signal === 'LONG' ? close + atr * 4 : close - atr * 4;

            this.riskManager.openPosition(
              this.symbol,
              signal.signal,
              close,
              sl,
              tp,
              canOpen.positionSize
            );
          }
        }

        // Обновить цены
        this.riskManager.updatePrices(this.symbol, close);
      } catch (error) {
        skippedCandles += 1;
        log.warn(`Skipped candle ${i}: ${error.message}`);
        continue;
      }
    }

    // Закрыть все оставшиеся позиции
    const lastPrice = candles[candles.length - 1][4];
    [...this.riskManager.openPositions].forEach(pos => {
      const closed = this.riskManager.closePosition(pos.id, lastPrice, 'Backtest end');
      if (closed) {
        this.trades.push(closed);
      }
    });

    this.results = this.riskManager.getStats();
    this.results.skippedCandles = skippedCandles;
    this.logResults();

    return this.results;
  }

  /**
   * Вывести результаты
   */
  logResults() {
    log.info('╔════════════════════════════════════╗');
    log.info('║      BACKTEST RESULTS              ║');
    log.info('╠════════════════════════════════════╣');
    log.info(`║ Total Trades:  ${this.results.totalTrades.toString().padEnd(20)} ║`);
    log.info(`║ Wins / Losses: ${(this.results.wins + '/' + this.results.losses).padEnd(20)} ║`);
    log.info(`║ Win Rate:      ${this.results.winRate.padEnd(20)} ║`);
    log.info(`║ Total P&L:     ${this.results.totalPnL.padEnd(20)} ║`);
    log.info(`║ Balance:       ${this.results.balance.padEnd(20)} ║`);
    log.info('╚════════════════════════════════════╝');
  }

  getResults() {
    return {
      stats: this.results,
      trades: this.trades,
    };
  }
}

export default Backtester;
