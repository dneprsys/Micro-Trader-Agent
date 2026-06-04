import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bot,
  Cable,
  CircleStop,
  FlaskConical,
  Play,
  RefreshCw,
  Shield,
  Square,
  Terminal,
  Wifi,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import './styles.css';

const strategies = [
  { id: 'all', label: 'Compare all' },
  { id: 'emaCross', label: 'EMA Cross' },
  { id: 'rsiDivergence', label: 'RSI Divergence' },
  { id: 'bbSqueeze', label: 'BB Squeeze' },
];

const api = {
  async get(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error(await response.text());
    return response.json();
  },
  async post(path, body = {}) {
    const response = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error || response.statusText);
    }
    return response.json();
  },
};

function formatMoney(value) {
  if (value === undefined || value === null || value === 'N/A') return 'N/A';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  return `$${number.toFixed(2)}`;
}

function formatPrice(value) {
  if (value === undefined || value === null || value === 'N/A') return 'N/A';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  const decimals = Math.abs(number) >= 100 ? 2 : Math.abs(number) >= 10 ? 3 : 5;
  return number.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatTime(value) {
  if (!value) return 'N/A';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function extractBalance(agent, config) {
  if (agent?.stats?.balance !== undefined) return agent.stats.balance;
  return config.BALANCE;
}

function normalizeMarketQuery(query) {
  return {
    platform: query.platform || 'binance',
    symbol: query.symbol || 'BTC/USDT',
    timeframe: query.timeframe || '5m',
    limit: query.limit || 96,
  };
}

function StatCard({ icon: Icon, label, value, subvalue, tone = 'neutral' }) {
  return (
    <section className="stat-card">
      <div className={`stat-icon ${tone}`}>
        <Icon size={19} />
      </div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {subvalue && <small>{subvalue}</small>}
      </div>
    </section>
  );
}

function MetaBox({ label, value, subvalue, children }) {
  return (
    <div className="meta-box">
      <span>{label}</span>
      <strong>{value}</strong>
      {subvalue && <small>{subvalue}</small>}
      {children}
    </div>
  );
}

function EmptyChart() {
  return (
    <div className="chart-empty">
      <BarChart3 size={22} />
      <span>No candle data yet</span>
    </div>
  );
}

function CandlestickChart({ market }) {
  const candles = market?.candles || [];
  const price = Number(market?.price ?? candles.at(-1)?.close);

  if (!candles.length) return <EmptyChart />;

  const width = 860;
  const height = 330;
  const padding = { top: 18, right: 92, bottom: 28, left: 54 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const values = candles.flatMap(candle => [candle.high, candle.low]).concat(Number.isFinite(price) ? [price] : []);
  const minValue = Math.min(...values);
  const maxValue = Math.max(...values);
  const range = maxValue - minValue || Math.max(maxValue * 0.01, 1);
  const yMin = minValue - range * 0.08;
  const yMax = maxValue + range * 0.08;
  const candleStep = plotWidth / Math.max(candles.length, 1);
  const candleWidth = Math.max(3, Math.min(12, candleStep * 0.62));
  const y = value => padding.top + ((yMax - value) / (yMax - yMin)) * plotHeight;
  const x = index => padding.left + index * candleStep + candleStep / 2;
  const gridLines = Array.from({ length: 5 }, (_, index) => {
    const value = yMax - ((yMax - yMin) / 4) * index;
    return { value, y: y(value) };
  });
  const last = candles.at(-1);
  const isPriceUp = Number.isFinite(price) && last ? price >= last.open : true;
  const priceY = Number.isFinite(price) ? y(price) : null;

  return (
    <div className="candle-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${market.symbol} candlestick chart`}>
        <rect className="plot-bg" x={padding.left} y={padding.top} width={plotWidth} height={plotHeight} />
        {gridLines.map(line => (
          <g key={line.value}>
            <line className="grid-line" x1={padding.left} x2={width - padding.right} y1={line.y} y2={line.y} />
            <text className="axis-label" x={width - padding.right + 10} y={line.y + 4}>{formatPrice(line.value)}</text>
          </g>
        ))}
        {candles.map((candle, index) => {
          const up = candle.close >= candle.open;
          const center = x(index);
          const openY = y(candle.open);
          const closeY = y(candle.close);
          const bodyY = Math.min(openY, closeY);
          const bodyHeight = Math.max(Math.abs(closeY - openY), 2);
          return (
            <g key={`${candle.time}-${index}`} className={up ? 'candle up' : 'candle down'}>
              <line x1={center} x2={center} y1={y(candle.high)} y2={y(candle.low)} />
              <rect x={center - candleWidth / 2} y={bodyY} width={candleWidth} height={bodyHeight} rx="1.5" />
            </g>
          );
        })}
        {priceY !== null && (
          <g className={isPriceUp ? 'price-line up' : 'price-line down'}>
            <line x1={padding.left} x2={width - padding.right} y1={priceY} y2={priceY} />
            <rect x={width - padding.right + 8} y={priceY - 13} width="76" height="26" rx="4" />
            <text x={width - padding.right + 46} y={priceY + 5}>{formatPrice(price)}</text>
          </g>
        )}
        <line className="axis-line" x1={padding.left} x2={width - padding.right} y1={height - padding.bottom} y2={height - padding.bottom} />
      </svg>
    </div>
  );
}

function App() {
  const [status, setStatus] = useState(null);
  const [market, setMarket] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [marketError, setMarketError] = useState('');
  const [backtest, setBacktest] = useState({
    strategy: 'all',
    platform: 'binance',
    symbol: 'BTC/USDT',
    timeframe: '15m',
    days: 3,
  });
  const [marketQuery, setMarketQuery] = useState({
    platform: 'binance',
    symbol: 'BTC/USDT',
    timeframe: '5m',
    limit: 96,
  });

  async function refresh() {
    const [statusPayload, logsPayload] = await Promise.all([
      api.get('/api/status'),
      api.get('/api/logs?limit=80'),
    ]);
    setStatus(statusPayload);
    setLogs(logsPayload.lines || []);
    return statusPayload;
  }

  async function refreshMarket(query = marketQuery) {
    const normalized = normalizeMarketQuery(query);
    const params = new URLSearchParams(normalized);
    const payload = await api.get(`/api/market/candles?${params.toString()}`);
    setMarket(payload);
    setMarketError('');
    return payload;
  }

  async function action(fn) {
    setBusy(true);
    setError('');
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        const statusPayload = await refresh();
        if (cancelled) return;
        const nextQuery = {
          platform: statusPayload.config?.PLATFORM || 'binance',
          symbol: statusPayload.agent?.currentPair || statusPayload.config?.OVERRIDE_PAIR || 'BTC/USDT',
          timeframe: statusPayload.config?.LTF_TIMEFRAME || '5m',
          limit: 96,
        };
        setMarketQuery(nextQuery);
        await refreshMarket(nextQuery);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    }

    bootstrap();
    const statusTimer = setInterval(() => refresh().catch(() => {}), 5000);
    return () => {
      cancelled = true;
      clearInterval(statusTimer);
    };
  }, []);

  useEffect(() => {
    const marketTimer = setInterval(() => {
      refreshMarket(marketQuery).catch(err => setMarketError(err.message));
    }, 15000);
    return () => clearInterval(marketTimer);
  }, [marketQuery.platform, marketQuery.symbol, marketQuery.timeframe, marketQuery.limit]);

  const agent = status?.agent;
  const config = status?.config || {};
  const latestBacktests = status?.backtests || [];
  const openPositions = agent?.openPositions || [];
  const signal = agent?.lastSignal;
  const latestResult = latestBacktests[0];
  const chartData = useMemo(() => {
    const result = latestResult;
    if (!result?.trades?.length) return [];
    const startingEquity = Number(result.stats?.balance || 100) - Number(result.stats?.totalPnL || 0);
    let equity = startingEquity;
    return [
      { name: 'Start', equity: Number(startingEquity.toFixed(2)) },
      ...result.trades.map((trade, index) => {
        equity += Number(trade.pnl || 0);
        return { name: String(index + 1), equity: Number(equity.toFixed(2)) };
      }),
    ];
  }, [latestResult]);

  const runBacktest = () => action(() => api.post('/api/backtest/run', backtest));
  const runMarketRefresh = () => action(() => refreshMarket(marketQuery));

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <Bot size={28} />
          <div>
            <strong>Micro Trading Agent</strong>
            <span>v1.2.3</span>
          </div>
        </div>
        {['Dashboard', 'Agent', 'Strategy Lab', 'Backtests', 'Risk', 'Platforms', 'Logs'].map(item => (
          <button className={item === 'Dashboard' ? 'nav-item active' : 'nav-item'} key={item}>
            {item}
          </button>
        ))}
        <div className="operator-card">
          <span className="ok-dot" />
          <strong>System OK</strong>
          <small>Local runtime</small>
        </div>
      </aside>

      <main className="main">
        <header className="meta-row">
          <div className="meta-cluster">
            <MetaBox label="Platform" value={(config.PLATFORM || 'binance').toUpperCase()} subvalue={market?.symbol || agent?.currentPair || 'BTC/USDT'} />
            <MetaBox label="Account" value={config.MT5_SERVER || 'Local'} subvalue={config.DRY_RUN === 'false' ? 'Live credentials set' : 'Simulation account'} />
            <MetaBox label="Environment" value={config.DRY_RUN === 'false' ? 'LIVE' : 'DRY_RUN'}>
              <span className={config.DRY_RUN === 'false' ? 'env-pill live' : 'env-pill'}>{config.DRY_RUN === 'false' ? 'guarded' : 'safe'}</span>
            </MetaBox>
          </div>
          <div className="status-cluster">
            <MetaBox label="Agent Status" value={agent?.running ? 'RUNNING' : 'STOPPED'} subvalue={`Updated ${formatTime(status?.app?.apiStartedAt)}`}>
              <span className={agent?.running ? 'status-dot running' : 'status-dot'} />
            </MetaBox>
            <MetaBox label="Heartbeat" value={market?.price ? formatPrice(market.price) : 'N/A'} subvalue={market?.updatedAt ? `Market ${formatTime(market.updatedAt)}` : 'No tick'} />
            <button className="danger xl" disabled={busy} onClick={() => action(() => api.post('/api/agent/stop'))}>
              <CircleStop size={17} />
              Emergency Stop
            </button>
          </div>
        </header>

        {error && (
          <div className="alert">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}

        <section className="stats-grid">
          <StatCard icon={Shield} label="Balance (USD)" value={formatMoney(extractBalance(agent, config))} subvalue={`Equity ${formatMoney(agent?.stats?.equity || extractBalance(agent, config))}`} />
          <StatCard icon={BarChart3} label="Daily P&L (USD)" value={formatMoney(agent?.stats?.dailyPnL || 0)} subvalue={`${Number(agent?.stats?.dailyPnL || 0) >= 0 ? '+' : ''}${Number(agent?.stats?.dailyPnL || 0).toFixed(2)}`} tone={Number(agent?.stats?.dailyPnL || 0) < 0 ? 'loss' : 'gain'} />
          <StatCard icon={Activity} label="Open Positions" value={openPositions.length || agent?.stats?.openPositions || 0} subvalue={`${openPositions.filter(p => p.direction === 'LONG').length} Long / ${openPositions.filter(p => p.direction === 'SHORT').length} Short`} />
          <StatCard icon={Cable} label="Current Pair" value={market?.symbol || agent?.currentPair || config.OVERRIDE_PAIR || 'BTC/USDT'} subvalue={`Price ${market?.price ? formatPrice(market.price) : 'N/A'}`} />
        </section>

        <section className="workspace-grid">
          <div className="panel market-panel">
            <div className="panel-header">
              <div>
                <h2>Live Candles</h2>
                <p>{market ? `${market.platform.toUpperCase()} ${market.symbol} ${market.timeframe}` : 'Loading local market feed'}</p>
              </div>
              <div className="chart-controls">
                <select value={marketQuery.platform} onChange={event => setMarketQuery({ ...marketQuery, platform: event.target.value })}>
                  <option value="binance">Binance</option>
                  <option value="mt5">MT5</option>
                </select>
                <input value={marketQuery.symbol} onChange={event => setMarketQuery({ ...marketQuery, symbol: event.target.value })} />
                <select value={marketQuery.timeframe} onChange={event => setMarketQuery({ ...marketQuery, timeframe: event.target.value })}>
                  <option value="5m">5m</option>
                  <option value="15m">15m</option>
                  <option value="1h">1h</option>
                </select>
                <button disabled={busy} onClick={runMarketRefresh} title="Refresh candles">
                  <RefreshCw size={15} />
                </button>
              </div>
            </div>
            {marketError && <div className="inline-alert">{marketError}</div>}
            <CandlestickChart market={market} />
          </div>

          <div className="panel signal-panel">
            <div className="panel-header">
              <div>
                <h2>Live Signal</h2>
                <p>{signal ? 'Latest strategy decision' : 'Waiting for agent analysis'}</p>
              </div>
              <span className={signal ? 'signal-badge active' : 'signal-badge'}>{signal ? 'ACTIVE' : 'IDLE'}</span>
            </div>
            <div className="signal-action">
              <span>Action</span>
              <strong className={signal?.signal === 'SHORT' ? 'sell' : 'buy'}>{signal?.signal || 'WAIT'}</strong>
            </div>
            <div className="signal-grid">
              <div><span>Pair</span><strong>{agent?.currentPair || market?.symbol || 'BTC/USDT'}</strong></div>
              <div><span>Strategy</span><strong>{agent?.strategy || config.STRATEGY || 'auto'}</strong></div>
              <div><span>Entry</span><strong>{signal?.entry ? formatPrice(signal.entry) : 'N/A'}</strong></div>
              <div><span>RRR</span><strong>{signal?.riskRewardRatio || config.MIN_RISK_REWARD_RATIO || '1:2'}</strong></div>
            </div>
            <p className="signal-reason">{signal?.reason || 'No active signal. Run one tick or start the agent to refresh analysis.'}</p>
            <div className="control-row">
              <button disabled={busy || agent?.running} onClick={() => action(() => api.post('/api/agent/start', { confirmLive: false }))}>
                <Play size={16} />
                Start
              </button>
              <button disabled={busy || !agent?.running} onClick={() => action(() => api.post('/api/agent/stop'))}>
                <Square size={16} />
                Stop
              </button>
              <button disabled={busy} onClick={() => action(() => api.post('/api/agent/tick'))}>
                <RefreshCw size={16} />
                One Tick
              </button>
            </div>
          </div>
        </section>

        <section className="positions-grid">
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Open Positions ({openPositions.length})</h2>
                <p>Positions controlled by RiskManager.</p>
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Ticket</th>
                  <th>Pair</th>
                  <th>Type</th>
                  <th>Volume</th>
                  <th>Entry</th>
                  <th>P&L</th>
                  <th>Opened</th>
                </tr>
              </thead>
              <tbody>
                {openPositions.map(position => (
                  <tr key={position.id || position.platformOrderId}>
                    <td>{position.id || position.platformOrderId || 'N/A'}</td>
                    <td>{position.pair || position.symbol}</td>
                    <td><span className={position.direction === 'SHORT' ? 'side sell' : 'side buy'}>{position.direction || 'N/A'}</span></td>
                    <td>{position.positionSize || position.amount || position.volume || 'N/A'}</td>
                    <td>{formatPrice(position.entry || position.entryPrice || position.openPrice)}</td>
                    <td>{formatMoney(position.pnl || 0)}</td>
                    <td>{formatTime(position.openTime)}</td>
                  </tr>
                ))}
                {openPositions.length === 0 && <tr><td colSpan="7">No open positions.</td></tr>}
              </tbody>
            </table>
          </div>

          <div className="panel platform-panel">
            <div className="panel-header">
              <div>
                <h2>Platform Health</h2>
                <p>Local bridge and free public market data checks.</p>
              </div>
              <Wifi size={18} />
            </div>
            <div className="platform-box">
              <span>MT5 Bridge</span>
              <strong>{config.MT5_HOST || '127.0.0.1'}:{config.MT5_PORT || 5555}</strong>
              <button disabled={busy} onClick={() => action(() => api.post('/api/platform/mt5/preflight'))}>
                Check MT5
              </button>
            </div>
            <div className="platform-box">
              <span>Mode Guard</span>
              <strong>{config.DRY_RUN === 'false' ? 'Live controls guarded' : 'Simulation safe'}</strong>
              <small>Local server only, no paid cloud runtime.</small>
            </div>
          </div>
        </section>

        <section className="grid lab">
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2>Strategy Testing</h2>
                <p>Run backtests without starting live trading.</p>
              </div>
              <FlaskConical size={18} />
            </div>
            <div className="form-grid">
              <label>
                Strategy
                <select value={backtest.strategy} onChange={event => setBacktest({ ...backtest, strategy: event.target.value })}>
                  {strategies.map(strategy => <option key={strategy.id} value={strategy.id}>{strategy.label}</option>)}
                </select>
              </label>
              <label>
                Platform
                <select value={backtest.platform} onChange={event => setBacktest({ ...backtest, platform: event.target.value })}>
                  <option value="binance">Binance</option>
                  <option value="mt5">MT5</option>
                </select>
              </label>
              <label>
                Symbol
                <input value={backtest.symbol} onChange={event => setBacktest({ ...backtest, symbol: event.target.value })} />
              </label>
              <label>
                Timeframe
                <select value={backtest.timeframe} onChange={event => setBacktest({ ...backtest, timeframe: event.target.value })}>
                  <option value="5m">5m</option>
                  <option value="15m">15m</option>
                  <option value="1h">1h</option>
                </select>
              </label>
              <label>
                Days
                <input type="number" min="1" max="120" value={backtest.days} onChange={event => setBacktest({ ...backtest, days: Number(event.target.value) })} />
              </label>
            </div>
            <button className="primary" disabled={busy} onClick={runBacktest}>
              <BarChart3 size={16} />
              Run Backtest
            </button>
          </div>

          <div className="panel chart-panel">
            <div className="panel-header">
              <div>
                <h2>Backtest Results</h2>
                <p>{latestResult ? `${latestResult.strategy} - ${latestResult.symbol}` : 'Run a backtest to populate chart'}</p>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} domain={['dataMin - 1', 'dataMax + 1']} />
                <Tooltip />
                <Line
                  type="linear"
                  dataKey="equity"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2>Backtest Runs</h2>
              <p>Recent runs are kept in memory while the local API server is running.</p>
            </div>
          </div>
          <table>
            <thead>
              <tr>
                <th>Strategy</th>
                <th>Symbol</th>
                <th>Trades</th>
                <th>Win rate</th>
                <th>Total P&L</th>
                <th>Balance</th>
              </tr>
            </thead>
            <tbody>
              {latestBacktests.map(result => (
                <tr key={result.id}>
                  <td>{result.strategy}</td>
                  <td>{result.symbol}</td>
                  <td>{result.stats?.totalTrades ?? 0}</td>
                  <td>{result.stats?.winRate ?? 'N/A'}</td>
                  <td>{result.stats?.totalPnL ?? '0.00'}</td>
                  <td>{result.stats?.balance ?? 'N/A'}</td>
                </tr>
              ))}
              {latestBacktests.length === 0 && <tr><td colSpan="6">No backtests yet.</td></tr>}
            </tbody>
          </table>
        </section>

        <section className="panel logs">
          <div className="panel-header">
            <div>
              <h2>Logs</h2>
              <p>Latest agent log lines.</p>
            </div>
            <Terminal size={18} />
          </div>
          <pre>{logs.slice(-40).join('\n') || 'No logs yet.'}</pre>
        </section>
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
