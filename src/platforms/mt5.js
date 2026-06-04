import zmq from 'zeromq';
import { createLogger } from '../utils/logger.js';
import { getTimeframeMs, normalizeOHLCV } from '../utils/ohlcv.js';

const log = createLogger('MT5Connector');

export class MT5Connector {
  constructor(host = '127.0.0.1', port = 5555) {
    this.host = host;
    this.port = port;
    this.socket = null;
    this.isDryRun = process.env.DRY_RUN === 'true';
    this.requestTimeoutMs = parseInt(process.env.MT5_REQUEST_TIMEOUT_MS || '5000', 10);
    this.connectionError = null;
    this.openOrders = [];

    if (this.isDryRun) {
      log.info('🔄 Running in DRY_RUN mode (simulated trades)');
    } else {
      this.ready = this.connectZMQ();
    }
  }

  normalizeSymbol(pair = '') {
    const symbol = String(pair).trim().toUpperCase();
    return /^[A-Z]{3}\/[A-Z]{3}$/.test(symbol) ? symbol.replace('/', '') : symbol;
  }

  /**
   * Подключиться к ZeroMQ bridge
   */
  async connectZMQ() {
    try {
      this.socket = new zmq.Request();
      this.socket.sendTimeout = this.requestTimeoutMs;
      this.socket.receiveTimeout = this.requestTimeoutMs;
      this.socket.connect(`tcp://${this.host}:${this.port}`);
      log.info(`✅ Connected to MT5 ZMQ bridge at ${this.host}:${this.port}`);
    } catch (error) {
      this.connectionError = error.message;
      log.error(`Failed to connect to MT5: ${error.message}`);
      this.socket = null;
    }
  }

  /**
   * Отправить команду в MT5
   */
  async sendCommand(command) {
    if (this.isDryRun || !this.socket) {
      if (!this.isDryRun && this.connectionError) {
        return { status: 'error', message: `MT5 connection failed: ${this.connectionError}` };
      }

      log.warn(`[DRY] Command not sent: ${JSON.stringify(command)}`);
      return { status: 'ok', response: 'simulated' };
    }

    try {
      if (this.ready) {
        await this.ready;
      }

      if (!this.socket) {
        return { status: 'error', message: 'MT5 socket is not connected' };
      }

      const request = async () => {
        await this.socket.send(JSON.stringify(command));
        const reply = await this.socket.receive();
        return JSON.parse(reply.toString());
      };

      const timeout = new Promise((_, reject) => {
        setTimeout(() => reject(new Error(`MT5 request timeout after ${this.requestTimeoutMs}ms`)), this.requestTimeoutMs);
      });

      return await Promise.race([request(), timeout]);
    } catch (error) {
      log.error(`ZMQ command failed: ${error.message}`);
      if (error.message.includes('timeout')) {
        await this.close();
      }
      return { status: 'error', message: error.message };
    }
  }

  /**
   * Получить исторические данные
   */
  async getCandles(pair, timeframe, count = 200) {
    if (this.isDryRun) {
      // Возвращаем mock данные
      return this.generateMockCandles(count, timeframe, pair);
    }

    const response = await this.sendCommand({
      action: 'get_candles',
      symbol: this.normalizeSymbol(pair),
      timeframe: timeframe,
      count: count,
    });

    return normalizeOHLCV(response.candles || [], getTimeframeMs(timeframe));
  }

  /**
   * Получить текущую цену
   */
  async getPrice(pair) {
    if (this.isDryRun) {
      return this.getMockBasePrice(pair) * (1 + (Math.random() - 0.5) * 0.01);
    }

    const response = await this.sendCommand({
      action: 'get_price',
      symbol: this.normalizeSymbol(pair),
    });

    return response.price;
  }

  /**
   * Открыть позицию
   */
  async openPosition(positionRequest, directionArg, volumeArg, entryPriceArg = null) {
    const request = typeof positionRequest === 'object'
      ? positionRequest
      : { pair: positionRequest, direction: directionArg, amount: volumeArg, entryPrice: entryPriceArg };
    const { pair, direction, entryPrice = null } = request;
    const volume = request.amount ?? request.positionSize ?? request.volume;
    const orderType = direction === 'LONG' || direction === 'BUY' ? 0 : 1;
    const price = entryPrice || await this.getPrice(pair);

    if (this.isDryRun) {
      const order = {
        id: `dry_${Date.now()}`,
        symbol: pair,
        type: orderType,
        volume: volume,
        openPrice: price,
        openTime: new Date(),
      };

      this.openOrders.push(order);
      log.info(`[DRY] 📈 ${direction} ${volume} ${pair} @ ${price}`);
      return order;
    }

    const response = await this.sendCommand({
      action: 'open_order',
      symbol: this.normalizeSymbol(pair),
      type: orderType,
      volume: volume,
      price: price,
    });

    if (response.status === 'ok') {
      log.info(`✅ Order opened: ${response.order_id}`);
      return response;
    } else {
      log.error(`Failed to open order: ${response.message}`);
      return null;
    }
  }

  /**
   * Установить стоп-лосс и тейк-профит
   */
  async setSLTP(positionRequest, stopLossArg = null, takeProfitArg = null) {
    const request = typeof positionRequest === 'object'
      ? positionRequest
      : { platformOrderId: positionRequest, stopLoss: stopLossArg, takeProfit: takeProfitArg };
    const orderId = request.platformOrderId || request.orderId || request.id;
    const { stopLoss, takeProfit } = request;

    if (this.isDryRun) {
      log.info(`[DRY] 📍 Order ${orderId}: SL=${stopLoss}, TP=${takeProfit}`);
      return { status: 'ok' };
    }

    const response = await this.sendCommand({
      action: 'set_sl_tp',
      order_id: orderId,
      stopLoss: stopLoss,
      takeProfit: takeProfit,
    });

    return response;
  }

  /**
   * Закрыть позицию
   */
  async closePosition(positionRequest) {
    const orderId = typeof positionRequest === 'object'
      ? positionRequest.platformOrderId || positionRequest.orderId || positionRequest.id
      : positionRequest;

    if (this.isDryRun) {
      const idx = this.openOrders.findIndex(o => o.id === orderId);
      if (idx !== -1) {
        this.openOrders.splice(idx, 1);
      }
      log.info(`[DRY] ✅ Order closed: ${orderId}`);
      return { status: 'ok' };
    }

    const response = await this.sendCommand({
      action: 'close_order',
      order_id: orderId,
    });

    return response;
  }

  /**
   * Получить баланс счёта
   */
  async getBalance() {
    if (this.isDryRun) {
      return {
        balance: 75,
        equity: 75,
        margin: 0,
        freeMargin: 75,
      };
    }

    const response = await this.sendCommand({
      action: 'get_balance',
    });

    return response;
  }

  /**
   * Генерировать mock свечи для тестирования
   */
  generateMockCandles(count, timeframe = '1m', pair = '') {
    const candles = [];
    let close = this.getMockBasePrice(pair);
    const interval = getTimeframeMs(timeframe);
    const start = Date.now() - count * interval;

    for (let i = 0; i < count; i++) {
      const open = close;
      const range = close * 0.003;
      const high = close + Math.random() * range;
      const low = close - Math.random() * range;
      close = low + Math.random() * (high - low);
      const volume = Math.random() * 1000;

      candles.push([start + i * interval, open, high, low, close, volume]);
    }

    return candles;
  }

  getMockBasePrice(pair = '') {
    const symbol = pair.toUpperCase();
    if (symbol.includes('BTC')) return 45000;
    if (symbol.includes('ETH')) return 2500;
    if (symbol.includes('XAU')) return 2300;
    if (symbol.includes('XAG')) return 30;
    if (symbol.includes('JPY')) return 155;
    if (symbol.includes('GBP')) return 1.27;
    if (symbol.includes('EUR')) return 1.08;
    return 1;
  }

  /**
   * Закрыть соединение
   */
  async close() {
    if (this.socket) {
      const socket = this.socket;
      this.socket = null;
      await socket.close();
      log.info('MT5 connection closed');
    }
  }
}

export default MT5Connector;
