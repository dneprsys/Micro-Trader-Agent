import axios from 'axios';
import { createLogger } from './logger.js';

const log = createLogger('TelegramNotifier');

export class TelegramNotifier {
  constructor(botToken, chatId) {
    this.botToken = botToken;
    this.chatId = chatId;
    this.enabled = Boolean(botToken && chatId);

    if (!this.enabled) {
      log.warn('Telegram notifications disabled (missing BOT_TOKEN or CHAT_ID)');
    }
  }

  /**
   * Отправить сообщение в Telegram
   */
  async send(message) {
    if (!this.enabled) return false;

    try {
      const url = `https://api.telegram.org/bot${this.botToken}/sendMessage`;
      await axios.post(url, {
        chat_id: this.chatId,
        text: message,
        parse_mode: 'HTML',
      });

      return true;
    } catch (error) {
      log.error(`Telegram send failed: ${error.message}`);
      return false;
    }
  }

  /**
   * Оповещение об открытии позиции
   */
  async notifyPositionOpen(pair, direction, entry, stopLoss, takeProfit) {
    const message = `
📈 <b>Position Opened</b>
Pair: ${pair}
Direction: <b>${direction}</b>
Entry: ${entry.toFixed(4)}
SL: ${stopLoss.toFixed(4)}
TP: ${takeProfit.toFixed(4)}
    `.trim();

    return this.send(message);
  }

  /**
   * Оповещение о закрытии позиции
   */
  async notifyPositionClose(pair, reason, pnl) {
    const emoji = pnl > 0 ? '✅' : '❌';
    const message = `
${emoji} <b>Position Closed</b>
Pair: ${pair}
Reason: ${reason}
P&L: <b>$${pnl.toFixed(2)}</b>
    `.trim();

    return this.send(message);
  }

  /**
   * Дневной отчёт
   */
  async sendDailyReport(stats) {
    const message = `
📊 <b>Daily Report</b>
Trades: ${stats.totalTrades}
Wins: ${stats.wins} / Losses: ${stats.losses}
Win Rate: ${stats.winRate}
P&L: <b>$${stats.totalPnL}</b>
Balance: <b>$${stats.balance}</b>
    `.trim();

    return this.send(message);
  }
}

export default TelegramNotifier;
