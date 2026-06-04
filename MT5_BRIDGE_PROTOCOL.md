# MT5 ZeroMQ Bridge Protocol

The Node agent expects a ZeroMQ `REQ/REP` bridge on `tcp://127.0.0.1:5555` by default.

The bridge must receive one JSON object and reply with one JSON object for every request.

The local dashboard uses the same connector through:

```text
POST /api/platform/mt5/preflight
GET /api/market/candles?platform=mt5&symbol=EURUSD&timeframe=5m&limit=96
```

## Commands

### `get_balance`

Request:

```json
{ "action": "get_balance" }
```

Response:

```json
{
  "status": "ok",
  "balance": 75,
  "equity": 75,
  "margin": 0,
  "freeMargin": 75
}
```

### `get_price`

Request:

```json
{ "action": "get_price", "symbol": "EURUSD" }
```

Response:

```json
{ "status": "ok", "price": 1.08 }
```

### `get_candles`

Request:

```json
{
  "action": "get_candles",
  "symbol": "EURUSD",
  "timeframe": "5m",
  "count": 200
}
```

Response:

```json
{
  "status": "ok",
  "candles": [
    [1717500000000, 1.08, 1.081, 1.079, 1.0805, 123]
  ]
}
```

Candles must be `[timestampMs, open, high, low, close, volume]`.

### `open_order`

Request:

```json
{
  "action": "open_order",
  "symbol": "EURUSD",
  "type": 0,
  "volume": 0.01,
  "price": 1.08
}
```

`type: 0` means buy/long. `type: 1` means sell/short.

Response:

```json
{ "status": "ok", "order_id": 123456 }
```

### `set_sl_tp`

Request:

```json
{
  "action": "set_sl_tp",
  "order_id": 123456,
  "stopLoss": 1.07,
  "takeProfit": 1.1
}
```

Response:

```json
{ "status": "ok" }
```

### `close_order`

Request:

```json
{ "action": "close_order", "order_id": 123456 }
```

Response:

```json
{ "status": "ok" }
```

## Preflight

Run:

```bash
npm run mt5:preflight
```

Expected result:

```json
{ "ok": true, "host": "127.0.0.1", "port": 5555, "symbol": "EURUSD" }
```

If the command times out, the EA/bridge is either not running, not using `REQ/REP`, not listening on the configured port, or not replying with JSON.

## Python Bridge

For a local MT5 terminal, the simplest bridge is the Python bridge:

```bash
pip install pyzmq MetaTrader5
npm run mt5:python-bridge
```

Use these optional `.env` values:

```env
MT5_HOST=127.0.0.1
MT5_PORT=5555
MT5_REQUEST_TIMEOUT_MS=5000
MT5_TERMINAL_PATH=C:\Program Files\MetaTrader 5\terminal64.exe
MT5_LOGIN=your_mt5_login
MT5_PASSWORD=...
MT5_SERVER=MetaQuotes-Demo
```

Then verify it from another terminal:

```bash
npm run mt5:preflight
```

The Python bridge sends market orders through `MetaTrader5.order_send`.
It tries supported MT5 filling modes (`FOK`, `IOC`, `RETURN`) because broker/demo symbols can reject a hard-coded mode.
Use a demo account first when testing `open_order`, `set_sl_tp`, and `close_order`.

## Dashboard Check

Start the local app:

```bash
npm run build:web
npm run server
```

Open:

```text
http://127.0.0.1:4173
```

Use `Check MT5` in the Platform Health panel. For candle rendering, set the chart platform selector to `MT5` and use a symbol supported by the terminal, for example `EURUSD`.
