import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import IntraydayMicroTrader, { applyDefaultConfig } from '../main.js';
import BinanceConnector from '../platforms/binance.js';
import MT5Connector from '../platforms/mt5.js';
import { Backtester } from '../backtest/backtester.js';
import strategyEMACross from '../strategies/emaCross.js';
import strategyRSIDivergence from '../strategies/rsiDivergence.js';
import strategyBBSqueeze from '../strategies/bbSqueeze.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const app = express();
const port = Number(process.env.APP_PORT || 4173);

let agent = null;
let lastBacktests = [];

app.use(cors());
app.use(express.json({ limit: '1mb' }));

function maskValue(name, value) {
  if (/KEY|SECRET|PASSWORD|TOKEN/i.test(name)) {
    return value && !/^your_|.*here$/i.test(value) ? 'SET' : 'PLACEHOLDER_OR_EMPTY';
  }
  return value ?? '';
}

function publicConfig() {
  applyDefaultConfig();
  const keys = [
    'PLATFORM',
    'DRY_RUN',
    'BINANCE_TESTNET',
    'BALANCE',
    'LEVERAGE',
    'RISK_PER_TRADE',
    'MAX_DAILY_LOSS',
    'MAX_OPEN_TRADES',
    'MIN_RISK_REWARD_RATIO',
    'STRATEGY',
    'AUTO_SELECT_PAIR',
    'OVERRIDE_PAIR',
    'HTF_TIMEFRAME',
    'MTF_TIMEFRAME',
    'LTF_TIMEFRAME',
    'MT5_HOST',
    'MT5_PORT',
    'MT5_SERVER',
    'MT5_TERMINAL_PATH',
    'SEND_TELEGRAM_ALERTS',
    'BINANCE_KEY',
    'BINANCE_SECRET',
    'MT5_PASSWORD',
    'TELEGRAM_BOT_TOKEN',
  ];

  return Object.fromEntries(keys.map(key => [key, maskValue(key, process.env[key])]));
}

function applyConfigPatch(config = {}) {
  const allowed = [
    'PLATFORM',
    'DRY_RUN',
    'BINANCE_TESTNET',
    'BALANCE',
    'LEVERAGE',
    'RISK_PER_TRADE',
    'MAX_DAILY_LOSS',
    'MAX_OPEN_TRADES',
    'MIN_RISK_REWARD_RATIO',
    'STRATEGY',
    'AUTO_SELECT_PAIR',
    'OVERRIDE_PAIR',
    'HTF_TIMEFRAME',
    'MTF_TIMEFRAME',
    'LTF_TIMEFRAME',
    'MT5_HOST',
    'MT5_PORT',
    'MT5_SERVER',
    'MT5_TERMINAL_PATH',
    'SEND_TELEGRAM_ALERTS',
  ];

  for (const key of allowed) {
    if (config[key] !== undefined) {
      process.env[key] = String(config[key]);
    }
  }
}

function statusPayload() {
  return {
    app: {
      name: 'Micro-Trader Agent',
      apiStartedAt: apiStartedAt.toISOString(),
    },
    config: publicConfig(),
    agent: agent?.getStatus?.() || {
      running: false,
      platform: process.env.PLATFORM || 'mt5',
      dryRun: process.env.DRY_RUN !== 'false',
      strategy: process.env.STRATEGY || 'auto',
      currentPair: process.env.OVERRIDE_PAIR || 'EUR/USD',
      stats: null,
      openPositions: [],
      lastError: null,
    },
    backtests: lastBacktests.slice(-10).reverse(),
  };
}

function strategyRunner(name) {
  if (name === 'emaCross') return indicators => strategyEMACross(indicators, indicators, indicators);
  if (name === 'rsiDivergence') return indicators => strategyRSIDivergence(null, indicators);
  if (name === 'bbSqueeze') return indicators => strategyBBSqueeze(indicators);
  return null;
}

async function platformForBacktest(platformName) {
  if (platformName === 'mt5') {
    return new MT5Connector(process.env.MT5_HOST || '127.0.0.1', process.env.MT5_PORT || 5555);
  }
  return new BinanceConnector(process.env.BINANCE_KEY, process.env.BINANCE_SECRET);
}

const apiStartedAt = new Date();

function clampNumber(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(Math.max(number, min), max);
}

function toCandleObject(candle) {
  const [time, open, high, low, close, volume] = candle;
  return { time, open, high, low, close, volume };
}

function resolveProjectPath(value, fallback) {
  const target = value || fallback;
  return path.isAbsolute(target) ? target : path.join(rootDir, target);
}

app.get('/api/status', (_req, res) => {
  res.json(statusPayload());
});

app.get('/api/config', (_req, res) => {
  res.json(publicConfig());
});

app.put('/api/config', (req, res) => {
  if (agent?.running) {
    return res.status(409).json({ error: 'Stop the agent before changing runtime config' });
  }
  applyConfigPatch(req.body);
  return res.json(publicConfig());
});

app.post('/api/agent/start', async (req, res) => {
  try {
    if (agent?.running) return res.json(agent.getStatus());
    applyConfigPatch(req.body?.config || {});

    if (process.env.DRY_RUN === 'false' && req.body?.confirmLive !== true) {
      return res.status(400).json({ error: 'LIVE mode requires confirmLive=true' });
    }

    agent = new IntraydayMicroTrader();
    await agent.init({ startLoop: true });
    return res.json(agent.getStatus());
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/agent/stop', async (_req, res) => {
  try {
    await agent?.stop();
    const stoppedStatus = agent?.getStatus?.() || statusPayload().agent;
    return res.json({ ...stoppedStatus, running: false });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/agent/tick', async (_req, res) => {
  try {
    if (!agent) {
      agent = new IntraydayMicroTrader();
      await agent.init({ startLoop: false });
    }
    await agent.updateAndTrade();
    return res.json(agent.getStatus());
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.post('/api/platform/mt5/preflight', async (_req, res) => {
  const mt5 = new MT5Connector(process.env.MT5_HOST || '127.0.0.1', process.env.MT5_PORT || 5555);
  try {
    const balance = await mt5.getBalance();
    if (balance?.status === 'error') return res.status(502).json({ ok: false, error: balance.message });
    const symbol = process.env.MT5_PREFLIGHT_SYMBOL || 'EURUSD';
    const price = await mt5.getPrice(symbol);
    const candles = await mt5.getCandles(symbol, process.env.LTF_TIMEFRAME || '5m', 10);
    return res.json({ ok: true, balance, price, candles: candles.length });
  } catch (error) {
    return res.status(500).json({ ok: false, error: error.message });
  } finally {
    await mt5.close();
  }
});

app.get('/api/market/candles', async (req, res) => {
  const platformName = String(req.query.platform || process.env.PLATFORM || 'binance').toLowerCase();
  const symbol = String(req.query.symbol || process.env.OVERRIDE_PAIR || 'BTC/USDT');
  const timeframe = String(req.query.timeframe || process.env.LTF_TIMEFRAME || '5m');
  const limit = clampNumber(req.query.limit, 96, 20, 300);
  const platform = await platformForBacktest(platformName);

  try {
    const candles = await platform.getCandles(symbol, timeframe, limit);
    const price = await platform.getPrice(symbol);
    const lastClose = candles.at(-1)?.[4] ?? null;
    const currentPrice = Number.isFinite(Number(price)) ? Number(price) : lastClose;

    return res.json({
      platform: platformName,
      symbol,
      timeframe,
      price: currentPrice,
      updatedAt: new Date().toISOString(),
      candles: candles.map(toCandleObject),
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  } finally {
    await platform.close?.();
  }
});

app.post('/api/backtest/run', async (req, res) => {
  try {
    const body = req.body || {};
    const symbol = body.symbol || process.env.BACKTEST_SYMBOL || 'BTC/USDT';
    const timeframe = body.timeframe || process.env.BACKTEST_TIMEFRAME || '15m';
    const days = Number(body.days || process.env.BACKTEST_DAYS || 30);
    const platformName = body.platform || process.env.PLATFORM || 'binance';
    const strategyName = body.strategy || 'bbSqueeze';
    const strategies = strategyName === 'all'
      ? ['emaCross', 'rsiDivergence', 'bbSqueeze']
      : [strategyName];

    const limit = ({ '5m': days * 288, '15m': days * 96, '1h': days * 24 }[timeframe]) || days * 96;
    const platform = await platformForBacktest(platformName);
    let ohlcv;
    try {
      ohlcv = await platform.getCandles(symbol, timeframe, limit);
    } finally {
      await platform.close?.();
    }

    const results = [];
    for (const name of strategies) {
      const runner = strategyRunner(name);
      if (!runner) continue;
      const backtester = new Backtester({
        symbol,
        timeframe,
        balance: Number(body.balance || process.env.BACKTEST_BALANCE || 100),
        leverage: Number(body.leverage || process.env.BACKTEST_LEVERAGE || 100),
      });
      const stats = await backtester.backtest(ohlcv, runner);
      results.push({
        id: `${Date.now()}_${name}`,
        createdAt: new Date().toISOString(),
        platform: platformName,
        strategy: name,
        symbol,
        timeframe,
        days,
        stats,
        trades: backtester.getResults().trades,
      });
    }

    lastBacktests.push(...results);
    return res.json({ results });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
});

app.get('/api/logs', (req, res) => {
  const limit = Math.min(Number(req.query.limit || 200), 1000);
  const logFile = path.join(resolveProjectPath(process.env.LOG_DIRECTORY, './logs'), 'agent.log');
  if (!fs.existsSync(logFile)) return res.json({ lines: [] });
  const lines = fs.readFileSync(logFile, 'utf8').split(/\r?\n/).filter(Boolean);
  return res.json({ lines: lines.slice(-limit) });
});

const distDir = path.join(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
}

app.listen(port, () => {
  console.log(`Micro-Trader API listening on http://localhost:${port}`);
});
