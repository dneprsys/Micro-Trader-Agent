# Micro-Trader Agent

Local-first trading control panel and intraday micro-trading agent for Binance market data and MetaTrader 5.

The application is designed to run from a Windows computer without paid cloud infrastructure. The web dashboard, API server, strategy backtests, MT5 bridge checks, logs, and agent controls all run locally.

> Trading is risky. Start with `DRY_RUN=true`, demo accounts, and small balances only. Never commit `.env` with real keys.

## What Is Included

- Local Express API on `http://127.0.0.1:4173`
- React/Vite dashboard served by the same local API after `npm run build:web`
- One-file Windows launcher: `START_MICRO_TRADER.cmd`
- Candlestick chart with live current-price line
- Agent controls: start, stop, emergency stop, one tick
- MT5 ZeroMQ/Python bridge preflight
- Binance public market data and backtest support
- Strategy lab for `emaCross`, `rsiDivergence`, `bbSqueeze`, or `Compare all`
- RiskManager status, open positions, logs, and recent backtest runs

## Quick Windows Start

1. Install Node.js 18+.
2. Double-click:

```text
START_MICRO_TRADER.cmd
```

The launcher will:

- create `.env` from `.env.example` if missing
- run `npm install` if `node_modules` is missing
- build the web dashboard
- start `node src/server/api.js`
- open `http://127.0.0.1:4173`

Keep the launcher window open while using the app. Press `Ctrl+C` to stop the local server.

## Manual Start

```bash
npm install
copy .env.example .env
npm run build:web
npm run server
```

Open:

```text
http://127.0.0.1:4173
```

For development with Vite hot reload:

```bash
npm run app
```

Open:

```text
http://127.0.0.1:5173
```

## Configuration

Main `.env` values:

```env
PLATFORM=binance
DRY_RUN=true
BINANCE_TESTNET=false
BALANCE=75
LEVERAGE=100
RISK_PER_TRADE=0.01
MAX_DAILY_LOSS=0.03
MAX_OPEN_TRADES=3
STRATEGY=auto
OVERRIDE_PAIR=BTC/USDT
LTF_TIMEFRAME=5m
APP_PORT=4173
```

Secrets belong only in `.env`, never in `.env.example` or git.

## Dashboard

The dashboard is an operational control surface, not a landing page. It includes:

- Platform/account/environment status row
- Agent status and heartbeat/current price
- Emergency stop
- Balance, daily P&L, open positions, current pair
- Live candlestick chart with current price label
- Live signal panel
- MT5 bridge health check
- Strategy testing form
- Backtest equity curve and result table
- Agent logs

The candlestick chart uses `/api/market/candles` and works with:

- Binance public market data
- MT5 bridge data
- MT5 dry-run mock candles when `DRY_RUN=true`

## API Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | Public masked config, agent status, recent backtests |
| `GET` | `/api/config` | Public masked runtime config |
| `PUT` | `/api/config` | Update safe runtime config while agent is stopped |
| `GET` | `/api/market/candles` | OHLCV candles plus current price |
| `POST` | `/api/agent/start` | Start local agent loop |
| `POST` | `/api/agent/stop` | Stop local agent loop |
| `POST` | `/api/agent/tick` | Run one update/trade cycle |
| `POST` | `/api/platform/mt5/preflight` | Verify MT5 bridge balance/price/candles |
| `POST` | `/api/backtest/run` | Run one or all strategies |
| `GET` | `/api/logs` | Latest local log lines |

Example market request:

```bash
curl "http://127.0.0.1:4173/api/market/candles?platform=binance&symbol=BTC/USDT&timeframe=5m&limit=96"
```

Example backtest:

```bash
curl -X POST "http://127.0.0.1:4173/api/backtest/run" ^
  -H "Content-Type: application/json" ^
  -d "{\"strategy\":\"all\",\"platform\":\"binance\",\"symbol\":\"BTC/USDT\",\"timeframe\":\"15m\",\"days\":3}"
```

## MT5 Bridge

For MetaTrader 5, run the local Python bridge:

```bash
pip install pyzmq MetaTrader5
npm run mt5:python-bridge
```

Then verify from another terminal:

```bash
npm run mt5:preflight
```

The bridge supports:

- `get_balance`
- `get_price`
- `get_candles`
- `open_order`
- `set_sl_tp`
- `close_order`

See [MT5_BRIDGE_PROTOCOL.md](./MT5_BRIDGE_PROTOCOL.md).

## Strategies

- `emaCross`: trend + pullback + EMA cross confirmation
- `rsiDivergence`: bullish/bearish RSI divergence
- `bbSqueeze`: Bollinger Band squeeze breakout
- `auto`: automatic strategy selection in the agent flow

Backtest all:

```bash
npm run backtest:all
```

Dashboard backtests use the local endpoint:

```text
POST /api/backtest/run
```

## Tests And Checks

Run:

```bash
npm test
```

This runs:

- JS syntax check for all files in `src`
- production web build through Vite

Useful manual smoke checks:

```bash
npm run server
curl http://127.0.0.1:4173/api/status
curl "http://127.0.0.1:4173/api/market/candles?platform=binance&symbol=BTC/USDT&timeframe=5m&limit=40"
```

## Project Structure

```text
.
├── START_MICRO_TRADER.cmd
├── index.html
├── vite.config.js
├── src
│   ├── main.js
│   ├── server/api.js
│   ├── web/main.jsx
│   ├── web/styles.css
│   ├── platforms/binance.js
│   ├── platforms/mt5.js
│   ├── scripts/mt5PythonBridge.py
│   ├── scripts/mt5MockBridge.js
│   ├── scripts/mt5Preflight.js
│   ├── scripts/checkSyntax.js
│   ├── strategies
│   ├── risk
│   ├── indicators
│   └── backtest
└── docs in *.md
```

## Security Notes

- `.env` is ignored by git.
- `.env.example` must contain placeholders only.
- `DRY_RUN=false` requires explicit backend confirmation for live start.
- Binance Futures testnet private trading is blocked when the current CCXT sandbox mode cannot safely support it.
- Use demo MT5 accounts first.
- Rotate any API keys that were ever pasted into chat, logs, or screenshots.

## GitHub

Repository:

```text
https://github.com/dneprsys/Micro-Trader-Agent
```

Recommended publish flow:

```bash
npm test
git add .
git commit -m "local dashboard and windows launcher"
git push
```
