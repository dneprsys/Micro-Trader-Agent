# QUICKSTART

## Fastest Windows Start

Install Node.js 18+, then double-click:

```text
START_MICRO_TRADER.cmd
```

The script starts the local server and opens:

```text
http://127.0.0.1:4173
```

Keep the console window open. Press `Ctrl+C` to stop the app.

## First Safe Run

Check `.env`:

```env
DRY_RUN=true
PLATFORM=binance
BALANCE=75
OVERRIDE_PAIR=BTC/USDT
```

In the dashboard:

1. Confirm the mode shows `DRY_RUN`.
2. Confirm the candlestick chart displays candles and a current price label.
3. Click `Run Backtest` in Strategy Testing.
4. Check `Backtest Runs` and the equity curve.
5. Click `One Tick` to run one agent update without starting the loop.

## Manual Terminal Start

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

## Developer Mode

```bash
npm run app
```

Open:

```text
http://127.0.0.1:5173
```

## Test Before Live Use

```bash
npm test
```

This checks JavaScript syntax and builds the web dashboard.

## MT5 Demo Bridge

Run the bridge:

```bash
pip install pyzmq MetaTrader5
npm run mt5:python-bridge
```

In another terminal:

```bash
npm run mt5:preflight
```

The dashboard button `Check MT5` uses the same local bridge.

## Backtest From Terminal

```bash
npm run backtest
npm run backtest:all
```

Or use the dashboard Strategy Testing panel.

## Critical Rules

- Do not commit `.env`.
- Start with `DRY_RUN=true`.
- Use MT5 demo accounts before real accounts.
- Use dedicated Binance API keys without withdrawal permissions.
- Rotate any key that was ever pasted into chat, screenshots, or logs.
