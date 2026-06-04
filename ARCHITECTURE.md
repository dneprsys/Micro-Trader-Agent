# Architecture

Micro-Trader Agent is a local-first Node.js application with two main surfaces:

1. Trading agent core.
2. Local web control plane.

No paid server is required for local operation.

## Runtime Diagram

```text
Windows user
  |
  | double-click START_MICRO_TRADER.cmd
  v
Local Express API :4173
  |-- serves dist/ React dashboard
  |-- /api/status
  |-- /api/market/candles
  |-- /api/backtest/run
  |-- /api/agent/start|stop|tick
  |-- /api/platform/mt5/preflight
  |
  +--> IntraydayMicroTrader
  |      |
  |      +--> indicators
  |      +--> strategies
  |      +--> RiskManager
  |      +--> PairSelector
  |
  +--> BinanceConnector
  |      |
  |      +--> public OHLCV and ticker data
  |
  +--> MT5Connector
         |
         +--> ZeroMQ REQ/REP Python bridge
                |
                +--> Local MetaTrader 5 terminal
```

## Frontend Flow

```text
React dashboard
  |
  +--> GET /api/status
  |      renders agent status, masked config, open positions, backtest runs
  |
  +--> GET /api/market/candles
  |      renders candlestick SVG chart and current-price line
  |
  +--> POST /api/backtest/run
  |      renders strategy result table and equity curve
  |
  +--> POST /api/agent/tick
         runs one local agent update through main.js -> platform -> RiskManager
```

## Agent Trading Flow

```text
Load HTF/MTF/LTF candles
  -> calculate indicators
  -> select strategy signal
  -> validate with RiskManager
  -> open position through platform connector
  -> set SL/TP
  -> monitor open positions
  -> close on SL/TP/manual stop
  -> update stats and logs
```

## Market Data Flow

`GET /api/market/candles` accepts:

- `platform=binance|mt5`
- `symbol=BTC/USDT|EURUSD|...`
- `timeframe=5m|15m|1h`
- `limit=20..300`

It returns:

```json
{
  "platform": "binance",
  "symbol": "BTC/USDT",
  "timeframe": "5m",
  "price": 64200,
  "updatedAt": "2026-06-04T14:00:00.000Z",
  "candles": [
    { "time": 1780580000000, "open": 64000, "high": 64100, "low": 63900, "close": 64050, "volume": 123 }
  ]
}
```

The frontend uses this payload to draw native SVG candlesticks and a horizontal current-price label.

## Key Modules

```text
src/main.js                    agent lifecycle and trading loop
src/server/api.js              local Express API and static dashboard server
src/web/main.jsx               React dashboard and candlestick chart
src/web/styles.css             operational UI styling
src/platforms/binance.js       Binance market/trading connector
src/platforms/mt5.js           MT5 ZeroMQ connector
src/scripts/mt5PythonBridge.py local Python bridge for MetaTrader 5
src/risk/riskManager.js        risk limits, position sizing, open position tracking
src/backtest/backtester.js     backtest engine
```

## Safety Gates

- `.env` is ignored by git.
- `/api/status` masks secrets.
- `POST /api/agent/start` requires `confirmLive=true` when `DRY_RUN=false`.
- Binance Futures testnet private trading is refused when CCXT sandbox mode is unsafe.
- MT5 bridge calls have request timeouts.
- Backtest and market endpoints close MT5 sockets after use.

## Test Boundary

Automated:

```bash
npm test
```

Manual smoke:

```bash
npm run server
curl http://127.0.0.1:4173/api/status
curl "http://127.0.0.1:4173/api/market/candles?platform=binance&symbol=BTC/USDT&timeframe=5m&limit=40"
```
