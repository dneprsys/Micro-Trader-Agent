import json
import os
import signal
import sys
import time

try:
    import MetaTrader5 as mt5
except ImportError:
    mt5 = None

try:
    import zmq
except ImportError:
    zmq = None


TIMEFRAMES = {
    "1m": "TIMEFRAME_M1",
    "5m": "TIMEFRAME_M5",
    "15m": "TIMEFRAME_M15",
    "30m": "TIMEFRAME_M30",
    "1h": "TIMEFRAME_H1",
    "4h": "TIMEFRAME_H4",
    "1d": "TIMEFRAME_D1",
}


running = True


def stop(*_args):
    global running
    running = False


def response_error(message, code=None):
    payload = {"status": "error", "message": message}
    if code is not None:
        payload["code"] = code
    return payload


def response_ok(**kwargs):
    return {"status": "ok", **kwargs}


def get_timeframe(name):
    attr = TIMEFRAMES.get(str(name))
    if not attr or not hasattr(mt5, attr):
        raise ValueError(f"Unsupported timeframe: {name}")
    return getattr(mt5, attr)


def ensure_symbol(symbol):
    info = mt5.symbol_info(symbol)
    if info is None:
        if not mt5.symbol_select(symbol, True):
            raise ValueError(f"Symbol not found or not selectable: {symbol}")
        info = mt5.symbol_info(symbol)
    if info is None:
        raise ValueError(f"Symbol not available: {symbol}")
    if not info.visible:
        if not mt5.symbol_select(symbol, True):
            raise ValueError(f"Symbol not visible/selectable: {symbol}")
    return info


def handle_get_balance(_command):
    account = mt5.account_info()
    if account is None:
        return response_error("MT5 account_info failed", mt5.last_error())
    return response_ok(
        balance=account.balance,
        equity=account.equity,
        margin=account.margin,
        freeMargin=account.margin_free,
    )


def handle_get_price(command):
    symbol = command.get("symbol")
    if not symbol:
        return response_error("symbol is required")
    ensure_symbol(symbol)
    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        return response_error(f"No tick for symbol: {symbol}", mt5.last_error())
    price = tick.last or tick.bid or tick.ask
    return response_ok(price=price, bid=tick.bid, ask=tick.ask)


def handle_get_candles(command):
    symbol = command.get("symbol")
    timeframe = command.get("timeframe", "5m")
    count = int(command.get("count", 200))
    if not symbol:
        return response_error("symbol is required")
    ensure_symbol(symbol)
    rates = mt5.copy_rates_from_pos(symbol, get_timeframe(timeframe), 0, count)
    if rates is None:
        return response_error(f"copy_rates_from_pos failed for {symbol}", mt5.last_error())

    candles = []
    for row in rates:
        candles.append([
            int(row["time"]) * 1000,
            float(row["open"]),
            float(row["high"]),
            float(row["low"]),
            float(row["close"]),
            float(row["tick_volume"]),
        ])
    return response_ok(candles=candles)


def handle_open_order(command):
    symbol = command.get("symbol")
    volume = float(command.get("volume", 0))
    order_type = int(command.get("type", 0))
    price = command.get("price")
    if not symbol:
        return response_error("symbol is required")
    if volume <= 0:
        return response_error("volume must be positive")

    ensure_symbol(symbol)
    tick = mt5.symbol_info_tick(symbol)
    if tick is None:
        return response_error(f"No tick for symbol: {symbol}", mt5.last_error())

    trade_type = mt5.ORDER_TYPE_BUY if order_type == 0 else mt5.ORDER_TYPE_SELL
    market_price = tick.ask if trade_type == mt5.ORDER_TYPE_BUY else tick.bid

    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "symbol": symbol,
        "volume": volume,
        "type": trade_type,
        "price": float(price or market_price),
        "deviation": int(os.environ.get("MT5_DEVIATION", "20")),
        "magic": int(os.environ.get("MT5_MAGIC", "505124")),
        "comment": "micro-trader-agent",
        "type_time": mt5.ORDER_TIME_GTC,
    }

    result = send_with_filling_fallback(request, symbol)
    if result is None:
        return response_error("order_send returned None", mt5.last_error())
    if result.retcode != mt5.TRADE_RETCODE_DONE:
        return response_error(f"order_send failed: {result.comment}", result.retcode)
    return response_ok(order_id=result.order or result.deal, deal=result.deal, retcode=result.retcode)


def handle_set_sl_tp(command):
    order_id = int(command.get("order_id", 0))
    stop_loss = command.get("stopLoss")
    take_profit = command.get("takeProfit")
    if not order_id:
        return response_error("order_id is required")

    positions = mt5.positions_get(ticket=order_id)
    if not positions:
        positions = [p for p in (mt5.positions_get() or []) if p.ticket == order_id or p.identifier == order_id]
    if not positions:
        return response_error(f"position not found: {order_id}")

    position = positions[0]
    request = {
        "action": mt5.TRADE_ACTION_SLTP,
        "position": position.ticket,
        "symbol": position.symbol,
        "sl": float(stop_loss) if stop_loss is not None else position.sl,
        "tp": float(take_profit) if take_profit is not None else position.tp,
    }
    result = mt5.order_send(request)
    if result is None:
        return response_error("SL/TP order_send returned None", mt5.last_error())
    if result.retcode != mt5.TRADE_RETCODE_DONE:
        return response_error(f"SL/TP failed: {result.comment}", result.retcode)
    return response_ok(retcode=result.retcode)


def handle_close_order(command):
    order_id = int(command.get("order_id", 0))
    if not order_id:
        return response_error("order_id is required")

    positions = mt5.positions_get(ticket=order_id)
    if not positions:
        positions = [p for p in (mt5.positions_get() or []) if p.ticket == order_id or p.identifier == order_id]
    if not positions:
        return response_error(f"position not found: {order_id}")

    position = positions[0]
    tick = mt5.symbol_info_tick(position.symbol)
    if tick is None:
        return response_error(f"No tick for symbol: {position.symbol}", mt5.last_error())

    is_buy = position.type == mt5.POSITION_TYPE_BUY
    request = {
        "action": mt5.TRADE_ACTION_DEAL,
        "position": position.ticket,
        "symbol": position.symbol,
        "volume": position.volume,
        "type": mt5.ORDER_TYPE_SELL if is_buy else mt5.ORDER_TYPE_BUY,
        "price": tick.bid if is_buy else tick.ask,
        "deviation": int(os.environ.get("MT5_DEVIATION", "20")),
        "magic": int(os.environ.get("MT5_MAGIC", "505124")),
        "comment": "micro-trader-agent-close",
        "type_time": mt5.ORDER_TIME_GTC,
    }
    result = send_with_filling_fallback(request, position.symbol)
    if result is None:
        return response_error("close order_send returned None", mt5.last_error())
    if result.retcode != mt5.TRADE_RETCODE_DONE:
        return response_error(f"close failed: {result.comment}", result.retcode)
    return response_ok(deal=result.deal, retcode=result.retcode)


def filling_modes(symbol):
    info = mt5.symbol_info(symbol)
    preferred = []
    if info is not None:
        if getattr(info, "filling_mode", None) == mt5.ORDER_FILLING_FOK:
            preferred.append(mt5.ORDER_FILLING_FOK)
        elif getattr(info, "filling_mode", None) == mt5.ORDER_FILLING_IOC:
            preferred.append(mt5.ORDER_FILLING_IOC)
        elif getattr(info, "filling_mode", None) == mt5.ORDER_FILLING_RETURN:
            preferred.append(mt5.ORDER_FILLING_RETURN)

    for mode in (mt5.ORDER_FILLING_FOK, mt5.ORDER_FILLING_IOC, mt5.ORDER_FILLING_RETURN):
        if mode not in preferred:
            preferred.append(mode)
    return preferred


def send_with_filling_fallback(request, symbol):
    last_result = None
    for mode in filling_modes(symbol):
        candidate = dict(request)
        candidate["type_filling"] = mode
        result = mt5.order_send(candidate)
        if result is None:
            continue
        last_result = result
        if result.retcode == mt5.TRADE_RETCODE_DONE:
            return result
        if "Unsupported filling mode" not in str(result.comment):
            return result
    return last_result


HANDLERS = {
    "get_balance": handle_get_balance,
    "get_price": handle_get_price,
    "get_candles": handle_get_candles,
    "open_order": handle_open_order,
    "set_sl_tp": handle_set_sl_tp,
    "close_order": handle_close_order,
}


def handle(command):
    action = command.get("action")
    if action == "ping":
        return response_ok(pong=True, time=int(time.time()))
    handler = HANDLERS.get(action)
    if handler is None:
        return response_error(f"unknown action: {action}")
    try:
        return handler(command)
    except Exception as exc:
        return response_error(str(exc))


def initialize_mt5():
    if mt5 is None:
        raise RuntimeError("Python package MetaTrader5 is not installed. Run: pip install MetaTrader5")

    path = os.environ.get("MT5_TERMINAL_PATH")
    login = os.environ.get("MT5_LOGIN")
    password = os.environ.get("MT5_PASSWORD")
    server = os.environ.get("MT5_SERVER")

    kwargs = {}
    if path:
        kwargs["path"] = path
    if login and login.isdigit():
        kwargs["login"] = int(login)
    if password:
        kwargs["password"] = password
    if server:
        kwargs["server"] = server

    if not mt5.initialize(**kwargs):
        raise RuntimeError(f"mt5.initialize failed: {mt5.last_error()}")


def main():
    if zmq is None:
        raise RuntimeError("Python package pyzmq is not installed. Run: pip install pyzmq")

    initialize_mt5()

    host = os.environ.get("MT5_HOST", "127.0.0.1")
    port = int(os.environ.get("MT5_PORT", "5555"))
    endpoint = f"tcp://{host}:{port}"

    context = zmq.Context()
    socket = context.socket(zmq.REP)
    socket.bind(endpoint)
    print(json.dumps({"ok": True, "bridge": endpoint}), flush=True)

    try:
      while running:
          try:
              raw = socket.recv_string(flags=zmq.NOBLOCK)
          except zmq.Again:
              time.sleep(0.01)
              continue

          try:
              command = json.loads(raw)
              reply = handle(command)
          except Exception as exc:
              reply = response_error(str(exc))
          socket.send_string(json.dumps(reply))
    finally:
        socket.close(0)
        context.term()
        mt5.shutdown()


if __name__ == "__main__":
    signal.signal(signal.SIGINT, stop)
    signal.signal(signal.SIGTERM, stop)
    try:
        main()
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}), file=sys.stderr, flush=True)
        sys.exit(1)
