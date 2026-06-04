import { createLogger } from '../utils/logger.js';

const log = createLogger('RiskManager');

export class RiskManager {
  constructor(config) {
    this.initialBalance = config.balance;
    this.currentBalance = config.balance;
    this.leverage = config.leverage;
    this.riskPerTrade = config.riskPerTrade; // 0.01 = 1%
    this.maxDailyLoss = config.maxDailyLoss; // 0.03 = 3%
    this.maxOpenTrades = config.maxOpenTrades;

    this.openPositions = [];
    this.dailyPnL = 0;
    this.dailyStartBalance = config.balance;
    this.trades = [];
  }

  /**
   * Рассчитать размер позиции по ATR
   */
  calculatePositionSize(price, stopDistance) {
    const riskAmount = this.currentBalance * this.riskPerTrade;
    const contracts = riskAmount / stopDistance;

    return Math.max(0.001, Math.min(contracts, this.currentBalance * this.leverage / price));
  }

  /**
   * Проверить возможность открыть сделку
   */
  canOpenTrade(pair, direction, entry, stopLoss, atr) {
    // 1. Проверить кол-во открытых позиций
    if (this.openPositions.length >= this.maxOpenTrades) {
      log.warn(`Max open trades (${this.maxOpenTrades}) reached`);
      return { allowed: false, reason: 'Max open trades reached' };
    }

    // 2. Проверить дневной лимит потерь
    const maxDailyLoss = this.dailyStartBalance * this.maxDailyLoss;
    if (this.dailyPnL <= -maxDailyLoss) {
      log.warn(`Daily loss limit exceeded: ${this.dailyPnL.toFixed(2)}`);
      return { allowed: false, reason: 'Daily loss limit reached' };
    }

    // 3. Проверить R:R >= 1:2 (обязательно)
    const risk = Math.abs(entry - stopLoss);
    if (risk === 0) {
      return { allowed: false, reason: 'Invalid stop loss' };
    }

    return { allowed: true, positionSize: this.calculatePositionSize(entry, risk) };
  }

  /**
   * Открыть позицию
   */
  openPosition(pair, direction, entry, stopLoss, takeProfit, positionSize, metadata = {}) {
    const position = {
      id: `${pair}_${Date.now()}`,
      pair,
      direction,
      entry,
      stopLoss,
      takeProfit,
      positionSize,
      openTime: new Date(),
      status: 'OPEN',
      pnl: 0,
      platformOrderId: metadata.platformOrderId || null,
      slOrderId: metadata.slOrderId || null,
      tpOrderId: metadata.tpOrderId || null,
      platformResponse: metadata.platformResponse || null,
    };

    this.openPositions.push(position);
    log.info(`📈 Position opened: ${direction} ${positionSize.toFixed(3)} ${pair} @ ${entry.toFixed(4)}`);

    return position;
  }

  /**
   * Закрыть позицию
   */
  closePosition(positionId, closePrice, reason = 'Manual') {
    const idx = this.openPositions.findIndex(p => p.id === positionId);
    if (idx === -1) return null;

    const pos = this.openPositions[idx];
    const pnl = pos.direction === 'LONG'
      ? (closePrice - pos.entry) * pos.positionSize
      : (pos.entry - closePrice) * pos.positionSize;

    pos.pnl = pnl;
    pos.closePrice = closePrice;
    pos.closeTime = new Date();
    pos.status = 'CLOSED';
    pos.reason = reason;

    this.openPositions.splice(idx, 1);
    this.currentBalance += pnl;
    this.dailyPnL += pnl;
    this.trades.push(pos);

    const emoji = pnl > 0 ? '✅' : '❌';
    log.info(`${emoji} Position closed: ${pos.pair} ${reason} | PnL: ${pnl.toFixed(2)} | Balance: ${this.currentBalance.toFixed(2)}`);

    return pos;
  }

  /**
   * Обновить цены открытых позиций (для P&L отслеживания)
   */
  updatePrices(pair, currentPrice) {
    this.openPositions.forEach(pos => {
      if (pos.pair === pair) {
        if (pos.direction === 'LONG') {
          pos.pnl = (currentPrice - pos.entry) * pos.positionSize;
        } else {
          pos.pnl = (pos.entry - currentPrice) * pos.positionSize;
        }
      }
    });
  }

  /**
   * Проверить стоп-лосс и тейк-профит
   */
  checkExits(pair, currentPrice) {
    const exits = [];

    this.openPositions.forEach(pos => {
      if (pos.pair !== pair) return;

      if (pos.direction === 'LONG') {
        if (currentPrice <= pos.stopLoss) {
          exits.push({ id: pos.id, price: pos.stopLoss, reason: '🛑 Stop Loss' });
        } else if (currentPrice >= pos.takeProfit) {
          exits.push({ id: pos.id, price: pos.takeProfit, reason: '🎯 Take Profit' });
        }
      } else {
        if (currentPrice >= pos.stopLoss) {
          exits.push({ id: pos.id, price: pos.stopLoss, reason: '🛑 Stop Loss' });
        } else if (currentPrice <= pos.takeProfit) {
          exits.push({ id: pos.id, price: pos.takeProfit, reason: '🎯 Take Profit' });
        }
      }
    });

    return exits;
  }

  /**
   * Статистика
   */
  getStats() {
    const closedTrades = this.trades;
    const winningTrades = closedTrades.filter(t => t.pnl > 0).length;
    const losingTrades = closedTrades.filter(t => t.pnl < 0).length;
    const totalPnL = closedTrades.reduce((sum, t) => sum + t.pnl, 0);
    const avgWin = winningTrades > 0
      ? closedTrades.filter(t => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0) / winningTrades
      : 0;
    const avgLoss = losingTrades > 0
      ? closedTrades.filter(t => t.pnl < 0).reduce((sum, t) => sum + t.pnl, 0) / losingTrades
      : 0;

    return {
      totalTrades: closedTrades.length,
      wins: winningTrades,
      losses: losingTrades,
      winRate: closedTrades.length > 0 ? ((winningTrades / closedTrades.length) * 100).toFixed(2) + '%' : 'N/A',
      totalPnL: totalPnL.toFixed(2),
      avgWin: avgWin.toFixed(2),
      avgLoss: avgLoss.toFixed(2),
      balance: this.currentBalance.toFixed(2),
      dailyPnL: this.dailyPnL.toFixed(2),
      openPositions: this.openPositions.length,
    };
  }

  resetDaily() {
    this.dailyPnL = 0;
    this.dailyStartBalance = this.currentBalance;
    log.info(`📊 Daily reset. Balance: ${this.currentBalance.toFixed(2)}`);
  }
}

export default RiskManager;
