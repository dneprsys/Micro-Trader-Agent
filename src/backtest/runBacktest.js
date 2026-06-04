import 'dotenv/config';
import { createLogger } from '../utils/logger.js';
import BinanceConnector from '../platforms/binance.js';
import { Backtester } from './backtester.js';
import strategyEMACross from '../strategies/emaCross.js';
import strategyRSIDivergence from '../strategies/rsiDivergence.js';
import strategyBBSqueeze from '../strategies/bbSqueeze.js';

const log = createLogger('BacktestRunner');

async function runBacktest() {
  try {
    const platform = new BinanceConnector(
      process.env.BINANCE_KEY,
      process.env.BINANCE_SECRET
    );

    const symbol = process.env.BACKTEST_SYMBOL || 'BTC/USDT';
    const days = parseInt(process.env.BACKTEST_DAYS) || 30;
    const timeframe = process.env.BACKTEST_TIMEFRAME || '15m';

    log.info(`\n📊 Loading historical data...`);
    log.info(`Symbol: ${symbol} | Timeframe: ${timeframe} | Days: ${days}`);

    // Загрузить данные
    const limit = {
      '5m': days * 288,
      '15m': days * 96,
      '1h': days * 24,
    }[timeframe] || days * 96;

    const ohlcv = await platform.getCandles(symbol, timeframe, limit);

    if (ohlcv.length < 200) {
      log.error('Insufficient data');
      return;
    }

    log.info(`✅ Loaded ${ohlcv.length} candles\n`);

    // Запустить бэктесты для всех стратегий
    const strategies = {
      'EMA Cross': (ind) => strategyEMACross(ind, ind, ind),
      'RSI Divergence': (ind) => strategyRSIDivergence(null, ind),
      'BB Squeeze': (ind) => strategyBBSqueeze(ind),
    };

    for (const [name, strategy] of Object.entries(strategies)) {
      log.info(`\n🧪 Testing ${name}...`);

      const backtester = new Backtester({
        symbol,
        timeframe,
        balance: parseFloat(process.env.BACKTEST_BALANCE) || 100,
        leverage: parseInt(process.env.BACKTEST_LEVERAGE) || 100,
      });

      await backtester.backtest(ohlcv, strategy);
    }
  } catch (error) {
    log.error(`Backtest error: ${error.message}`);
  }
}

runBacktest().then(() => {
  log.info('\n✅ All backtests completed');
  process.exit(0);
}).catch(error => {
  log.error(`Fatal error: ${error.message}`);
  process.exit(1);
});
