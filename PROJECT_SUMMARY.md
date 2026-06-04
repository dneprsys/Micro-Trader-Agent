# Project Summary

## Current Version

Micro-Trader Agent is now a local Windows-friendly trading control plane with:

- Node.js trading agent
- Express API
- React/Vite dashboard
- one-file Windows launcher
- MT5 Python bridge support
- strategy backtesting
- candlestick market chart with current price

## New Operational Surface

The dashboard is served locally from:

```text
http://127.0.0.1:4173
```

Primary sections:

- platform/account/environment status
- agent status and heartbeat
- emergency stop
- balance, P&L, open positions, current pair
- live candlestick chart
- live signal panel
- platform health check
- strategy testing
- backtest equity/results
- logs

## Windows Launcher

Use:

```text
START_MICRO_TRADER.cmd
```

It creates `.env` if needed, installs dependencies if missing, builds the web dashboard, starts the local API, and opens the browser.

## Important Files

```text
START_MICRO_TRADER.cmd          one-file Windows launcher
src/server/api.js               Express API and static dashboard server
src/web/main.jsx                React dashboard and candle chart
src/web/styles.css              UI styling close to the prototype
src/scripts/checkSyntax.js      syntax check used by npm test
src/scripts/mt5PythonBridge.py  local MT5 bridge
MT5_BRIDGE_PROTOCOL.md          bridge contract
README.md                       current main documentation
QUICKSTART.md                   short local start guide
ARCHITECTURE.md                 updated system flow
```

## Validation Completed

Commands:

```bash
npm test
```

Manual smoke checks:

- `GET /api/status`
- `GET /api/market/candles?platform=binance&symbol=BTC/USDT&timeframe=5m&limit=40`
- `POST /api/backtest/run`
- static HTML served from `dist`
- desktop screenshot in Microsoft Edge headless
- mobile screenshot in Microsoft Edge headless

Observed:

- candle endpoint returned 40 candles and current price
- backtest endpoint returned 3 strategy results
- dashboard rendered candles and current price line
- mobile layout no longer clips the emergency stop button

## GitHub Target

```text
https://github.com/dneprsys/Micro-Trader-Agent
```

## Remaining Manual Setup

- Install Node.js 18+ on the Windows machine.
- Keep real secrets only in `.env`.
- Run MT5 terminal plus Python bridge for real MT5 data/trading.
- Use demo accounts before live trading.
