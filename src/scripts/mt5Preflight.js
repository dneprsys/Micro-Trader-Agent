import 'dotenv/config';
import MT5Connector from '../platforms/mt5.js';

process.env.DRY_RUN = 'false';
process.env.PLATFORM = 'mt5';

const host = process.env.MT5_HOST || '127.0.0.1';
const port = Number(process.env.MT5_PORT || 5555);
const symbol = process.env.MT5_PREFLIGHT_SYMBOL || 'EURUSD';
const timeoutMs = Number(process.env.MT5_PREFLIGHT_TIMEOUT_MS || process.env.MT5_REQUEST_TIMEOUT_MS || 5000);

const hardTimeout = setTimeout(() => {
  console.error(JSON.stringify({
    ok: false,
    host,
    port,
    symbol,
    error: `MT5 preflight hard timeout after ${timeoutMs}ms`,
  }));
  process.exit(1);
}, timeoutMs + 1000);

const mt5 = new MT5Connector(host, port);

async function run() {
  const balance = await mt5.getBalance();
  if (balance?.status === 'error') {
    throw new Error(`get_balance failed: ${balance.message}`);
  }

  const price = await mt5.getPrice(symbol);
  if (!Number.isFinite(Number(price))) {
    throw new Error(`get_price failed for ${symbol}: ${JSON.stringify(price)}`);
  }

  const candles = await mt5.getCandles(symbol, process.env.LTF_TIMEFRAME || '5m', 10);
  if (!Array.isArray(candles) || candles.length === 0 || candles[0].length !== 6) {
    throw new Error(`get_candles failed for ${symbol}: ${JSON.stringify(candles).slice(0, 200)}`);
  }

  console.log(JSON.stringify({
    ok: true,
    host,
    port,
    symbol,
    price: Number(price),
    candles: candles.length,
    balance: {
      balance: balance.balance ?? null,
      equity: balance.equity ?? null,
      freeMargin: balance.freeMargin ?? balance.free_margin ?? null,
    },
  }));
}

run()
  .catch(error => {
    console.error(JSON.stringify({ ok: false, host, port, symbol, error: error.message }));
    process.exitCode = 1;
  })
  .finally(async () => {
    clearTimeout(hardTimeout);
    await mt5.close();
  });
