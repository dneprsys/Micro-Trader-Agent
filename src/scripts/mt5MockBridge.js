import zmq from 'zeromq';

const port = Number(process.env.MT5_MOCK_PORT || 5556);
const host = process.env.MT5_MOCK_HOST || '127.0.0.1';
const bindAddress = `tcp://${host}:${port}`;
const sock = new zmq.Reply();

let nextOrderId = 100000;
const orders = new Map();

function makeCandles(count = 200) {
  const candles = [];
  let close = 1.08;
  const interval = 5 * 60 * 1000;
  const start = Date.now() - count * interval;

  for (let i = 0; i < count; i++) {
    const open = close;
    const high = open + Math.random() * 0.002;
    const low = open - Math.random() * 0.002;
    close = low + Math.random() * (high - low);
    const volume = Math.round(100 + Math.random() * 900);
    candles.push([start + i * interval, open, high, low, close, volume]);
  }

  return candles;
}

function handle(command) {
  switch (command.action) {
    case 'ping':
      return { status: 'ok', pong: true };
    case 'get_balance':
      return { status: 'ok', balance: 10000, equity: 10000, margin: 0, freeMargin: 10000 };
    case 'get_price':
      return { status: 'ok', price: 1.08 };
    case 'get_candles':
      return { status: 'ok', candles: makeCandles(Number(command.count || 200)) };
    case 'open_order': {
      const orderId = nextOrderId++;
      orders.set(orderId, {
        order_id: orderId,
        symbol: command.symbol,
        type: command.type,
        volume: command.volume,
        price: command.price,
      });
      return { status: 'ok', order_id: orderId };
    }
    case 'set_sl_tp': {
      const order = orders.get(Number(command.order_id));
      if (!order) return { status: 'error', message: 'order not found' };
      order.stopLoss = command.stopLoss;
      order.takeProfit = command.takeProfit;
      return { status: 'ok' };
    }
    case 'close_order': {
      const deleted = orders.delete(Number(command.order_id));
      return deleted ? { status: 'ok' } : { status: 'error', message: 'order not found' };
    }
    default:
      return { status: 'error', message: `unknown action: ${command.action}` };
  }
}

await sock.bind(bindAddress);
console.log(JSON.stringify({ ok: true, mockBridge: bindAddress }));

for await (const [msg] of sock) {
  try {
    const command = JSON.parse(msg.toString());
    await sock.send(JSON.stringify(handle(command)));
  } catch (error) {
    await sock.send(JSON.stringify({ status: 'error', message: error.message }));
  }
}
