import ccxt from 'ccxt';
import { createLogger } from '../utils/logger.js';
import { getTimeframeMs, normalizeOHLCV } from '../utils/ohlcv.js';

const log = createLogger('BinanceConnector');

export class BinanceConnector {
  constructor(apiKey, apiSecret) {
    const isDryRun = process.env.DRY_RUN === 'true';

    this.exchange = new ccxt.binance({
      apiKey: isDryRun ? 'test_key' : apiKey,
      secret: isDryRun ? 'test_secret' : apiSecret,
      sandbox: isDryRun || process.env.BINANCE_TESTNET === 'true',
      enableRateLimit: true,
      options: {
        defaultType: 'future',
      },
    });

    this.isDryRun = isDryRun;
    this.isTestnet = process.env.BINANCE_TESTNET === 'true';
    this.privateTradingDisabled = !isDryRun && this.isTestnet;
    this.balances = {};
    this.openOrders = [];

    if (isDryRun) {
      log.info('🔄 Running in DRY_RUN mode (simulated trades)');
    } else if (this.privateTradingDisabled) {
      log.warn('Binance Futures testnet is not supported by the current ccxt sandbox mode; private trading actions are blocked');
    }
  }

  ensurePrivateTradingAvailable() {
    if (this.privateTradingDisabled) {
      throw new Error('Binance Futures testnet is not supported by the current ccxt sandbox mode; refusing private trading action');
    }
  }

  /**
   * Получить исторические данные
   */
  async getCandles(pair, timeframe, limit = 200) {
    try {
      const ohlcv = await this.exchange.fetchOHLCV(pair, timeframe, undefined, limit);
      return normalizeOHLCV(ohlcv, getTimeframeMs(timeframe));
    } catch (error) {
      log.error(`Failed to fetch candles for ${pair}: ${error.message}`);
      return [];
    }
  }

  /**
   * Получить текущую цену
   */
  async getPrice(pair) {
    try {
      const ticker = await this.exchange.fetchTicker(pair);
      return ticker.last;
    } catch (error) {
      log.error(`Failed to fetch price for ${pair}: ${error.message}`);
      return null;
    }
  }

  /**
   * Открыть позицию (LONG/SHORT)
   */
  async openPosition(positionRequest, directionArg, leverageArg, positionSizeArg, entryPriceArg = null) {
    const request = typeof positionRequest === 'object'
      ? positionRequest
      : {
          pair: positionRequest,
          direction: directionArg,
          leverage: leverageArg,
          amount: positionSizeArg,
          entryPrice: entryPriceArg,
        };
    const { pair, direction, leverage, entryPrice = null } = request;
    const amount = request.amount ?? request.positionSize;

    try {
      this.ensurePrivateTradingAvailable();

      if (this.isDryRun) {
        const price = entryPrice || await this.getPrice(pair);
        const order = {
          id: `dry_${Date.now()}`,
          symbol: pair,
          side: direction.toLowerCase(),
          amount,
          price: price,
          status: 'closed',
          type: 'market',
          timestamp: Date.now(),
          info: { leverage },
        };

        this.openOrders.push(order);
        log.info(`[DRY] 📈 ${direction} ${amount} ${pair} @ ${price}`);
        return order;
      }

      // Реальная торговля на Binance Futures
      await this.exchange.setLeverage(leverage, pair);

      const order = await this.exchange.createMarketOrder(
        pair,
        direction === 'LONG' ? 'buy' : 'sell',
        amount
      );

      this.openOrders.push(order);
      log.info(`✅ Position opened: ${direction} ${amount} ${pair}`);
      return order;
    } catch (error) {
      log.error(`Failed to open position: ${error.message}`);
      return null;
    }
  }

  /**
   * Установить стоп-лосс и тейк-профит
   */
  async setSLTP(positionRequest, entryPriceArg, stopLossArg, takeProfitArg, directionArg) {
    const request = typeof positionRequest === 'object'
      ? positionRequest
      : {
          pair: positionRequest,
          entryPrice: entryPriceArg,
          stopLoss: stopLossArg,
          takeProfit: takeProfitArg,
          direction: directionArg,
        };
    const { pair, stopLoss, takeProfit, direction } = request;
    const amount = request.amount ?? request.positionSize;

    try {
      this.ensurePrivateTradingAvailable();

      if (this.isDryRun) {
        log.info(`[DRY] 📍 SL: ${stopLoss}, TP: ${takeProfit}`);
        return { slOrder: { id: 'dry_sl' }, tpOrder: { id: 'dry_tp' } };
      }

      // Реальные ордера
      const slOrder = await this.exchange.createOrder(
        pair,
        'stop_market',
        direction === 'LONG' ? 'sell' : 'buy',
        amount,
        undefined,
        { stopPrice: stopLoss, reduceOnly: true }
      );

      const tpOrder = await this.exchange.createOrder(
        pair,
        'take_profit_market',
        direction === 'LONG' ? 'sell' : 'buy',
        amount,
        undefined,
        { stopPrice: takeProfit, reduceOnly: true }
      );

      log.info(`📍 SL: ${stopLoss}, TP: ${takeProfit}`);
      return { slOrder, tpOrder };
    } catch (error) {
      log.error(`Failed to set SL/TP: ${error.message}`);
      return null;
    }
  }

  /**
   * Закрыть позицию
   */
  async closePosition(positionRequest, directionArg = null, amountArg = null) {
    const request = typeof positionRequest === 'object'
      ? positionRequest
      : { pair: positionRequest, direction: directionArg, amount: amountArg };
    const { pair, direction } = request;
    const amount = request.amount ?? request.positionSize;

    try {
      this.ensurePrivateTradingAvailable();

      if (this.isDryRun) {
        const idx = this.openOrders.findIndex(o => o.symbol === pair && (!request.platformOrderId || o.id === request.platformOrderId));
        if (idx !== -1) {
          this.openOrders.splice(idx, 1);
        }
        log.info(`[DRY] ✅ Position closed: ${pair}`);
        return { id: 'dry_close' };
      }

      const order = await this.exchange.createMarketOrder(
        pair,
        direction === 'LONG' ? 'sell' : 'buy',
        amount,
        undefined,
        { reduceOnly: true }
      );

      log.info(`✅ Position closed: ${pair}`);
      return order;
    } catch (error) {
      log.error(`Failed to close position: ${error.message}`);
      return null;
    }
  }

  /**
   * Получить баланс
   */
  async getBalance() {
    try {
      this.ensurePrivateTradingAvailable();

      if (this.isDryRun) {
        return { USDT: { free: 75, used: 0, total: 75 } };
      }

      const balance = await this.exchange.fetchBalance();
      this.balances = balance;
      return balance;
    } catch (error) {
      log.error(`Failed to fetch balance: ${error.message}`);
      return null;
    }
  }

  /**
   * Получить список доступных пар с волатильностью
   */
  async getTopVolatilePairs(limit = 10) {
    try {
      if (this.isDryRun) {
        return ['BTC/USDT', 'ETH/USDT', 'XRP/USDT', 'SOL/USDT', 'DOGE/USDT'];
      }

      const tickers = await this.exchange.fetchTickers();
      const pairs = Object.values(tickers)
        .filter(t => t.symbol.endsWith('USDT') && t.quoteVolume > 1000000)
        .map(t => ({ symbol: t.symbol, volatility: t.percentage || 0, volume: t.quoteVolume }))
        .sort((a, b) => Math.abs(b.volatility) - Math.abs(a.volatility))
        .slice(0, limit)
        .map(p => p.symbol);

      return pairs;
    } catch (error) {
      log.error(`Failed to get top volatile pairs: ${error.message}`);
      return ['BTC/USDT', 'ETH/USDT'];
    }
  }
}

export default BinanceConnector;
