import 'dotenv/config';
import { fileURLToPath } from 'url';
import { createLogger } from './utils/logger.js';
import { sleep } from './utils/helpers.js';
import BinanceConnector from './platforms/binance.js';
import MT5Connector from './platforms/mt5.js';
import RiskManager from './risk/riskManager.js';
import { PairSelector } from './analysis/pairSelector.js';
import { calculateIndicators, detectTrend, getRSIZone, getMACDSignal } from './indicators/index.js';
import strategyEMACross from './strategies/emaCross.js';
import strategyRSIDivergence from './strategies/rsiDivergence.js';
import strategyBBSqueeze from './strategies/bbSqueeze.js';
import validateConfig from './utils/configValidator.js';
import TelegramNotifier from './utils/telegram.js';

const log = createLogger('MainAgent');

export function applyDefaultConfig() {
  process.env.PLATFORM ||= 'mt5';
  process.env.DRY_RUN ||= 'true';
  process.env.BALANCE ||= '75';
  process.env.LEVERAGE ||= '100';
  process.env.RISK_PER_TRADE ||= '0.01';
  process.env.MAX_DAILY_LOSS ||= '0.03';
  process.env.MAX_OPEN_TRADES ||= '3';
  process.env.MIN_RISK_REWARD_RATIO ||= '2';
  process.env.STRATEGY ||= 'auto';
  process.env.AUTO_SELECT_PAIR ||= 'false';
  process.env.OVERRIDE_PAIR ||= 'EUR/USD';
  process.env.HTF_TIMEFRAME ||= '1h';
  process.env.MTF_TIMEFRAME ||= '15m';
  process.env.LTF_TIMEFRAME ||= '5m';
  process.env.BACKTEST_SYMBOL ||= 'EUR/USD';
  process.env.BACKTEST_TIMEFRAME ||= '5m';
}

export class IntraydayMicroTrader {
  constructor() {
    this.platform = null;
    this.riskManager = null;
    this.pairSelector = null;
    this.currentPair = process.env.OVERRIDE_PAIR || 'EUR/USD';
    this.strategies = {
      emaCross: strategyEMACross,
      rsiDivergence: strategyRSIDivergence,
      bbSqueeze: strategyBBSqueeze,
    };
    this.strategyName = process.env.STRATEGY || 'auto';
    this.lastUpdate = new Date();
    this.indicators1h = null;
    this.indicators15m = null;
    this.indicators5m = null;
    this.telegram = null;
    this.running = false;
    this.loopPromise = null;
    this.updateIntervalMs = parseInt(process.env.AGENT_UPDATE_INTERVAL_MS || '300000', 10);
    this.lastError = null;
    this.lastSignal = null;
    this.lastAnalysis = null;
  }

  /**
   * Инициализация агента
   */
  async init({ startLoop = true } = {}) {
    applyDefaultConfig();
    this.updateIntervalMs = parseInt(process.env.AGENT_UPDATE_INTERVAL_MS || '300000', 10);

    if (!validateConfig()) {
      throw new Error('Invalid configuration');
    }

    log.info('🚀 Initializing Intraday Micro-Trader Agent');
    log.info(`Platform: ${process.env.PLATFORM}`);
    log.info(`Mode: ${process.env.DRY_RUN === 'true' ? 'DRY_RUN (simulated)' : 'LIVE'}`);
    log.info(`Balance: $${process.env.BALANCE}`);
    log.info(`Leverage: 1:${process.env.LEVERAGE}`);

    // Инициализировать платформу
    if (process.env.PLATFORM === 'binance') {
      this.platform = new BinanceConnector(
        process.env.BINANCE_KEY,
        process.env.BINANCE_SECRET
      );
    } else if (process.env.PLATFORM === 'mt5') {
      this.platform = new MT5Connector(
        process.env.MT5_HOST,
        process.env.MT5_PORT
      );
    } else {
      this.platform = new BinanceConnector(
        process.env.BINANCE_KEY,
        process.env.BINANCE_SECRET
      );
    }

    // Инициализировать менеджер риска
    this.riskManager = new RiskManager({
      balance: parseFloat(process.env.BALANCE),
      leverage: parseInt(process.env.LEVERAGE),
      riskPerTrade: parseFloat(process.env.RISK_PER_TRADE),
      maxDailyLoss: parseFloat(process.env.MAX_DAILY_LOSS),
      maxOpenTrades: parseInt(process.env.MAX_OPEN_TRADES),
    });

    // Инициализировать селектор пар
    this.pairSelector = new PairSelector(this.platform);
    this.telegram = process.env.SEND_TELEGRAM_ALERTS === 'true'
      ? new TelegramNotifier(process.env.TELEGRAM_BOT_TOKEN, process.env.TELEGRAM_CHAT_ID)
      : null;

    // Выбрать пару
    if (process.env.AUTO_SELECT_PAIR === 'true' && !process.env.OVERRIDE_PAIR) {
      this.currentPair = await this.pairSelector.selectBestPair();
    }

    log.info(`\n📊 Trading pair: ${this.currentPair}`);
    log.info(`📈 Strategy: ${this.strategyName}\n`);

    if (startLoop) {
      this.loopPromise = this.startTradingLoop();
    }

    return this;
  }

  /**
   * Основной цикл торговли
   */
  async startTradingLoop() {
    if (this.running) {
      return;
    }

    this.running = true;
    log.info('▶️ Trading loop started (updates every 5 minutes)\n');

    while (this.running) {
      try {
        await this.updateAndTrade();

        await sleep(this.updateIntervalMs);
      } catch (error) {
        this.lastError = error.message;
        log.error(`Unexpected error in trading loop: ${error.message}`);
        await sleep(30000);
      }
    }
  }

  /**
   * Обновить индикаторы и выполнить торговлю
   */
  async updateAndTrade() {
    const now = new Date();
    log.info(`\n⏰ Update: ${now.toISOString()}`);

    try {
      // Загрузить свечи
      const htfTimeframe = process.env.HTF_TIMEFRAME || '1h';
      const mtfTimeframe = process.env.MTF_TIMEFRAME || '15m';
      const ltfTimeframe = process.env.LTF_TIMEFRAME || '5m';
      const [candles1h, candles15m, candles5m] = await Promise.all([
        this.platform.getCandles(this.currentPair, htfTimeframe, 200),
        this.platform.getCandles(this.currentPair, mtfTimeframe, 200),
        this.platform.getCandles(this.currentPair, ltfTimeframe, 200),
      ]);

      if (!candles1h || !candles15m || !candles5m) {
        log.error('Failed to load candles');
        return;
      }

      // Расчитать индикаторы
      this.indicators1h = calculateIndicators(candles1h);
      this.indicators15m = calculateIndicators(candles15m);
      this.indicators5m = calculateIndicators(candles5m);

      const price = this.indicators5m.closes.at(-1);
      const atr = this.indicators5m.atr14.at(-1);

      // Логирование технического анализа
      const trend = detectTrend(this.indicators1h);
      const rsiZone = getRSIZone(this.indicators5m);
      const macdSignal = getMACDSignal(this.indicators5m);
      this.lastAnalysis = {
        price,
        atr,
        trend,
        rsiZone,
        macdSignal,
        updatedAt: now.toISOString(),
      };

      log.info(`\n📌 Price: ${price.toFixed(2)} | ATR: ${atr.toFixed(4)}`);
      log.info(`📊 Trend: ${trend.direction} (${trend.strength}) | RSI Zone: ${rsiZone} | MACD: ${macdSignal}`);

      // Проверить выходы
      const exits = this.riskManager.checkExits(this.currentPair, price);
      for (const exit of exits) {
        const position = this.riskManager.openPositions.find(p => p.id === exit.id);
        if (!position) continue;

        const platformClose = await this.platform.closePosition(position);
        if (!platformClose) {
          log.error(`Platform close failed for ${position.pair}; internal position remains open`);
          continue;
        }

        const closed = this.riskManager.closePosition(exit.id, exit.price, exit.reason);
        if (closed) {
          log.info(`${exit.reason} | Balance: $${this.riskManager.currentBalance.toFixed(2)}`);
          await this.telegram?.notifyPositionClose(closed.pair, exit.reason, closed.pnl);
        }
      }

      // Получить сигнал от стратегии
      let signal = null;

      signal = this.getStrategySignal(candles5m);
      this.lastSignal = signal;

      // Торговать
      if (signal && signal.signal && this.riskManager.openPositions.length === 0) {
        const canOpen = this.riskManager.canOpenTrade(
          this.currentPair,
          signal.signal,
          price,
          signal.signal === 'LONG' ? price - atr * 2 : price + atr * 2,
          atr
        );

        if (canOpen.allowed) {
          const stopLoss = signal.signal === 'LONG' ? price - atr * 2 : price + atr * 2;
          const takeProfit = signal.signal === 'LONG' ? price + atr * 4 : price - atr * 4;
          const orderRequest = {
            pair: this.currentPair,
            direction: signal.signal,
            leverage: this.riskManager.leverage,
            amount: canOpen.positionSize,
            entryPrice: price,
            stopLoss,
            takeProfit,
          };
          const platformOrder = await this.platform.openPosition(orderRequest);

          if (!platformOrder) {
            log.error(`Platform order failed for ${this.currentPair}; position not tracked internally`);
            return;
          }

          const platformOrderId = platformOrder.id || platformOrder.order_id || platformOrder.orderId || null;
          const sltp = await this.platform.setSLTP({
            ...orderRequest,
            platformOrderId,
          });

          if (!sltp && process.env.DRY_RUN !== 'true') {
            log.error(`SL/TP setup failed for ${this.currentPair}; attempting emergency close`);
            await this.platform.closePosition({ ...orderRequest, platformOrderId });
            return;
          }

          this.riskManager.openPosition(
            this.currentPair,
            signal.signal,
            price,
            stopLoss,
            takeProfit,
            canOpen.positionSize,
            {
              platformOrderId,
              slOrderId: sltp?.slOrder?.id || sltp?.slOrderId || null,
              tpOrderId: sltp?.tpOrder?.id || sltp?.tpOrderId || null,
              platformResponse: platformOrder,
            }
          );

          log.info(`🎯 Signal: ${signal.signal} | Reason: ${signal.reason}`);
          log.info(`📍 SL: ${stopLoss.toFixed(2)} | TP: ${takeProfit.toFixed(2)}`);
          await this.telegram?.notifyPositionOpen(this.currentPair, signal.signal, price, stopLoss, takeProfit);
        }
      }

      // Обновить цены открытых позиций
      this.riskManager.updatePrices(this.currentPair, price);

      // Статистика
      const stats = this.riskManager.getStats();
      log.info(`\n💰 Balance: ${stats.balance} | Daily P&L: ${stats.dailyPnL} | Open: ${stats.openPositions}`);
    } catch (error) {
      this.lastError = error.message;
      log.error(`Error in updateAndTrade: ${error.message}`);
    }
  }

  getStrategySignal(candles5m) {
    if (this.strategyName === 'auto') {
      const emaCrossSignal = this.strategies.emaCross(this.indicators1h, this.indicators15m, this.indicators5m);
      const rsiSignal = this.strategies.rsiDivergence(candles5m, this.indicators5m);
      const bbSignal = this.strategies.bbSqueeze(this.indicators5m);
      const signals = [emaCrossSignal, rsiSignal, bbSignal].filter(s => s.signal);
      return signals.length > 0 ? signals[0] : null;
    }

    if (this.strategyName === 'emaCross') {
      return this.strategies.emaCross(this.indicators1h, this.indicators15m, this.indicators5m);
    }

    if (this.strategyName === 'rsiDivergence') {
      return this.strategies.rsiDivergence(candles5m, this.indicators5m);
    }

    if (this.strategyName === 'bbSqueeze') {
      return this.strategies.bbSqueeze(this.indicators5m);
    }

    log.warn(`Unknown strategy "${this.strategyName}"`);
    return null;
  }

  /**
   * Остановить агента
   */
  async stop() {
    log.info('Stopping agent...');
    this.running = false;
    if (this.platform instanceof MT5Connector) {
      await this.platform.close();
    }
  }

  getStatus() {
    const stats = this.riskManager?.getStats?.() || null;
    return {
      running: this.running,
      platform: process.env.PLATFORM || 'binance',
      dryRun: process.env.DRY_RUN !== 'false',
      strategy: this.strategyName,
      currentPair: this.currentPair,
      lastUpdate: this.lastAnalysis?.updatedAt || null,
      lastError: this.lastError,
      lastSignal: this.lastSignal,
      analysis: this.lastAnalysis,
      stats,
      openPositions: this.riskManager?.openPositions || [],
    };
  }
}

export default IntraydayMicroTrader;

let cliAgent = null;
const isCliRun = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isCliRun) {
  cliAgent = new IntraydayMicroTrader();
  cliAgent.init().catch(error => {
    log.error(`Fatal error: ${error.message}`);
    process.exit(1);
  });
}

// Graceful shutdown
process.on('SIGINT', async () => {
  log.info('\nReceived SIGINT, shutting down...');
  await cliAgent?.stop();
  process.exit(0);
});
