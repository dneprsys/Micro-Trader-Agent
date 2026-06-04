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

const DEFAULT_MARKET_QUERY = {
  platform: 'mt5',
  symbol: 'EUR/USD',
  timeframe: '5m',
  limit: 96,
};

const DEFAULT_BACKTEST = {
  strategy: 'all',
  platform: 'mt5',
  symbol: 'EUR/USD',
  timeframe: '5m',
  days: 3,
};

const strategies = [
  { id: 'all', labelKey: 'compareAll' },
  { id: 'emaCross', labelKey: 'emaCross' },
  { id: 'rsiDivergence', labelKey: 'rsiDivergence' },
  { id: 'bbSqueeze', labelKey: 'bbSqueeze' },
];

const tabs = [
  { id: 'dashboard', labelKey: 'dashboard' },
  { id: 'agent', labelKey: 'agent' },
  { id: 'strategy', labelKey: 'strategyLab' },
  { id: 'backtests', labelKey: 'backtests' },
  { id: 'risk', labelKey: 'risk' },
  { id: 'platforms', labelKey: 'platforms' },
  { id: 'logs', labelKey: 'logs' },
];

const dictionary = {
  en: {
    dashboard: 'Dashboard',
    agent: 'Agent',
    strategyLab: 'Strategy Lab',
    backtests: 'Backtests',
    risk: 'Risk',
    platforms: 'Platforms',
    logs: 'Logs',
    localRuntime: 'Local runtime',
    systemOk: 'System OK',
    platform: 'Platform',
    account: 'Account',
    environment: 'Environment',
    agentStatus: 'Agent Status',
    heartbeat: 'Heartbeat',
    emergencyStop: 'Emergency Stop',
    liveCredentials: 'Live credentials set',
    simulationAccount: 'Simulation account',
    guarded: 'guarded',
    safe: 'safe',
    running: 'RUNNING',
    stopped: 'STOPPED',
    updated: 'Updated',
    market: 'Market',
    noTick: 'No tick',
    balance: 'Balance (USD)',
    equity: 'Equity',
    dailyPnl: 'Daily P&L (USD)',
    openPositions: 'Open Positions',
    currentPair: 'Current Pair',
    price: 'Price',
    liveCandles: 'Live Candles',
    loadingMarket: 'Loading local market feed',
    refreshCandles: 'Refresh candles',
    noCandles: 'No candle data yet',
    liveSignal: 'Live Signal',
    latestDecision: 'Latest strategy decision',
    waitingAnalysis: 'Waiting for agent analysis',
    active: 'ACTIVE',
    idle: 'IDLE',
    action: 'Action',
    wait: 'WAIT',
    pair: 'Pair',
    strategy: 'Strategy',
    entry: 'Entry',
    rrr: 'RRR',
    noSignal: 'No active signal. Run one tick or start the agent to refresh analysis.',
    start: 'Start',
    stop: 'Stop',
    oneTick: 'One Tick',
    positionsControlled: 'Positions controlled by RiskManager.',
    ticket: 'Ticket',
    type: 'Type',
    volume: 'Volume',
    pnl: 'P&L',
    opened: 'Opened',
    noOpenPositions: 'No open positions.',
    platformHealth: 'Platform Health',
    platformHealthDesc: 'Local bridge and free public market data checks.',
    mt5Bridge: 'MT5 Bridge',
    checkMt5: 'Check MT5',
    modeGuard: 'Mode Guard',
    liveGuarded: 'Live controls guarded',
    simulationSafe: 'Simulation safe',
    localOnly: 'Local server only, no paid cloud runtime.',
    strategyTesting: 'Strategy Testing',
    runBacktestsSafely: 'Run backtests without starting live trading.',
    compareAll: 'Compare all',
    emaCross: 'EMA Cross',
    rsiDivergence: 'RSI Divergence',
    bbSqueeze: 'BB Squeeze',
    symbol: 'Symbol',
    timeframe: 'Timeframe',
    days: 'Days',
    runBacktest: 'Run Backtest',
    backtestResults: 'Backtest Results',
    runBacktestToChart: 'Run a backtest to populate chart',
    backtestRuns: 'Backtest Runs',
    recentRunsMemory: 'Recent runs are kept in memory while the local API server is running.',
    trades: 'Trades',
    winRate: 'Win rate',
    totalPnl: 'Total P&L',
    noBacktests: 'No backtests yet.',
    latestLogs: 'Latest agent log lines.',
    noLogs: 'No logs yet.',
    agentControls: 'Agent Controls',
    agentControlsDesc: 'Start the loop, stop it, or run one analysis cycle.',
    runtimeState: 'Runtime State',
    lastUpdate: 'Last update',
    trend: 'Trend',
    atr: 'ATR',
    activeSignal: 'Active signal',
    noActiveSignal: 'No active signal',
    riskLimits: 'Risk Limits',
    riskLimitsDesc: 'Current local RiskManager configuration.',
    leverage: 'Leverage',
    riskPerTrade: 'Risk per trade',
    maxDailyLoss: 'Max daily loss',
    maxOpenTrades: 'Max open trades',
    minRrr: 'Minimum R:R',
    safetyChecklist: 'Safety Checklist',
    dryRunEnabled: 'DRY_RUN enabled before live trading',
    envIgnored: '.env ignored by git',
    liveRequiresConfirm: 'LIVE start requires backend confirmation',
    mt5Timeouts: 'MT5 bridge calls have timeouts',
    publicDataFree: 'Market data uses local bridge or public feed',
    platformConfig: 'Platform Configuration',
    platformConfigDesc: 'Default UI load is MT5 EUR/USD 5m.',
    language: 'Language',
  },
  uk: {
    dashboard: 'Панель',
    agent: 'Агент',
    strategyLab: 'Лабораторія стратегій',
    backtests: 'Бектести',
    risk: 'Ризик',
    platforms: 'Платформи',
    logs: 'Логи',
    localRuntime: 'Локальний запуск',
    systemOk: 'Система OK',
    platform: 'Платформа',
    account: 'Рахунок',
    environment: 'Середовище',
    agentStatus: 'Статус агента',
    heartbeat: 'Поточна ціна',
    emergencyStop: 'Екстрена зупинка',
    liveCredentials: 'Live-дані налаштовано',
    simulationAccount: 'Симуляційний рахунок',
    guarded: 'захищено',
    safe: 'безпечно',
    running: 'ПРАЦЮЄ',
    stopped: 'ЗУПИНЕНО',
    updated: 'Оновлено',
    market: 'Ринок',
    noTick: 'Немає тіку',
    balance: 'Баланс (USD)',
    equity: 'Equity',
    dailyPnl: 'Денний P&L (USD)',
    openPositions: 'Відкриті позиції',
    currentPair: 'Поточна пара',
    price: 'Ціна',
    liveCandles: 'Живі свічки',
    loadingMarket: 'Завантаження локального ринку',
    refreshCandles: 'Оновити свічки',
    noCandles: 'Дані свічок ще не завантажені',
    liveSignal: 'Живий сигнал',
    latestDecision: 'Останнє рішення стратегії',
    waitingAnalysis: 'Очікування аналізу агента',
    active: 'АКТИВНИЙ',
    idle: 'ОЧІКУЄ',
    action: 'Дія',
    wait: 'ОЧІКУВАТИ',
    pair: 'Пара',
    strategy: 'Стратегія',
    entry: 'Вхід',
    rrr: 'RRR',
    noSignal: 'Активного сигналу немає. Запустіть один цикл або стартуйте агента.',
    start: 'Старт',
    stop: 'Стоп',
    oneTick: 'Один цикл',
    positionsControlled: 'Позиції контролює RiskManager.',
    ticket: 'Тікет',
    type: 'Тип',
    volume: 'Обсяг',
    pnl: 'P&L',
    opened: 'Відкрито',
    noOpenPositions: 'Відкритих позицій немає.',
    platformHealth: 'Стан платформи',
    platformHealthDesc: 'Перевірка локального bridge та безкоштовних ринкових даних.',
    mt5Bridge: 'MT5 Bridge',
    checkMt5: 'Перевірити MT5',
    modeGuard: 'Захист режиму',
    liveGuarded: 'LIVE-керування захищене',
    simulationSafe: 'Симуляція безпечна',
    localOnly: 'Лише локальний сервер, без платної хмари.',
    strategyTesting: 'Тестування стратегій',
    runBacktestsSafely: 'Запускайте бектести без старту live-торгівлі.',
    compareAll: 'Порівняти всі',
    emaCross: 'EMA Cross',
    rsiDivergence: 'RSI Divergence',
    bbSqueeze: 'BB Squeeze',
    symbol: 'Символ',
    timeframe: 'Таймфрейм',
    days: 'Дні',
    runBacktest: 'Запустити бектест',
    backtestResults: 'Результати бектесту',
    runBacktestToChart: 'Запустіть бектест, щоб побудувати графік',
    backtestRuns: 'Запуски бектестів',
    recentRunsMemory: 'Останні запуски зберігаються в памʼяті локального API.',
    trades: 'Угоди',
    winRate: 'Win rate',
    totalPnl: 'Загальний P&L',
    noBacktests: 'Бектестів ще немає.',
    latestLogs: 'Останні рядки логів агента.',
    noLogs: 'Логів ще немає.',
    agentControls: 'Керування агентом',
    agentControlsDesc: 'Старт циклу, зупинка або один цикл аналізу.',
    runtimeState: 'Стан виконання',
    lastUpdate: 'Останнє оновлення',
    trend: 'Тренд',
    atr: 'ATR',
    activeSignal: 'Активний сигнал',
    noActiveSignal: 'Активного сигналу немає',
    riskLimits: 'Ліміти ризику',
    riskLimitsDesc: 'Поточна локальна конфігурація RiskManager.',
    leverage: 'Плече',
    riskPerTrade: 'Ризик на угоду',
    maxDailyLoss: 'Макс. денний збиток',
    maxOpenTrades: 'Макс. відкритих позицій',
    minRrr: 'Мінімум R:R',
    safetyChecklist: 'Чекліст безпеки',
    dryRunEnabled: 'DRY_RUN увімкнено перед live-торгівлею',
    envIgnored: '.env ігнорується git',
    liveRequiresConfirm: 'LIVE-старт потребує backend-підтвердження',
    mt5Timeouts: 'MT5 bridge має таймаути',
    publicDataFree: 'Ринкові дані з локального bridge або public feed',
    platformConfig: 'Конфігурація платформи',
    platformConfigDesc: 'Дефолт UI: MT5 EUR/USD 5m.',
    language: 'Мова',
  },
};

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

function getInitialLanguage() {
  const saved = localStorage.getItem('micro-trader-language');
  if (saved === 'uk' || saved === 'en') return saved;
  return navigator.language?.toLowerCase().startsWith('uk') ? 'uk' : 'en';
}

function formatMoney(value) {
  if (value === undefined || value === null || value === 'N/A') return 'N/A';
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  return `$${number.toFixed(2)}`;
}

function formatPercent(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return 'N/A';
  return `${(number * 100).toFixed(2)}%`;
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
    platform: query.platform || DEFAULT_MARKET_QUERY.platform,
    symbol: query.symbol || DEFAULT_MARKET_QUERY.symbol,
    timeframe: query.timeframe || DEFAULT_MARKET_QUERY.timeframe,
    limit: query.limit || DEFAULT_MARKET_QUERY.limit,
  };
}

function symbolForPlatform(platform, currentSymbol) {
  if (platform === 'mt5') return currentSymbol?.includes('/') && currentSymbol !== 'BTC/USDT' ? currentSymbol : 'EUR/USD';
  return currentSymbol === 'EUR/USD' ? 'BTC/USDT' : currentSymbol || 'BTC/USDT';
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

function EmptyChart({ t }) {
  return (
    <div className="chart-empty">
      <BarChart3 size={22} />
      <span>{t('noCandles')}</span>
    </div>
  );
}

function CandlestickChart({ market, t }) {
  const candles = market?.candles || [];
  const price = Number(market?.price ?? candles.at(-1)?.close);

  if (!candles.length) return <EmptyChart t={t} />;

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
  const [language, setLanguage] = useState(getInitialLanguage);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [status, setStatus] = useState(null);
  const [market, setMarket] = useState(null);
  const [logs, setLogs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [marketError, setMarketError] = useState('');
  const [backtest, setBacktest] = useState(DEFAULT_BACKTEST);
  const [marketQuery, setMarketQuery] = useState(DEFAULT_MARKET_QUERY);

  const t = key => dictionary[language]?.[key] || dictionary.en[key] || key;

  useEffect(() => {
    localStorage.setItem('micro-trader-language', language);
  }, [language]);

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
        await refresh();
        if (cancelled) return;
        await refreshMarket(DEFAULT_MARKET_QUERY);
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
    if (!latestResult?.trades?.length) return [];
    const startingEquity = Number(latestResult.stats?.balance || 100) - Number(latestResult.stats?.totalPnL || 0);
    let equity = startingEquity;
    return [
      { name: 'Start', equity: Number(startingEquity.toFixed(2)) },
      ...latestResult.trades.map((trade, index) => {
        equity += Number(trade.pnl || 0);
        return { name: String(index + 1), equity: Number(equity.toFixed(2)) };
      }),
    ];
  }, [latestResult]);

  const longCount = openPositions.filter(position => position.direction === 'LONG').length;
  const shortCount = openPositions.filter(position => position.direction === 'SHORT').length;
  const runBacktest = () => action(() => api.post('/api/backtest/run', backtest));
  const runMarketRefresh = () => action(() => refreshMarket(marketQuery));

  const updateMarketPlatform = platform => {
    setMarketQuery(query => ({ ...query, platform, symbol: symbolForPlatform(platform, query.symbol) }));
  };

  const updateBacktestPlatform = platform => {
    setBacktest(query => ({ ...query, platform, symbol: symbolForPlatform(platform, query.symbol) }));
  };

  const metaHeader = (
    <header className="meta-row">
      <div className="meta-cluster">
        <MetaBox label={t('platform')} value={(market?.platform || DEFAULT_MARKET_QUERY.platform).toUpperCase()} subvalue={market?.symbol || DEFAULT_MARKET_QUERY.symbol} />
        <MetaBox label={t('account')} value={config.MT5_SERVER || 'MetaQuotes-Demo'} subvalue={config.DRY_RUN === 'false' ? t('liveCredentials') : t('simulationAccount')} />
        <MetaBox label={t('environment')} value={config.DRY_RUN === 'false' ? 'LIVE' : 'DRY_RUN'}>
          <span className={config.DRY_RUN === 'false' ? 'env-pill live' : 'env-pill'}>{config.DRY_RUN === 'false' ? t('guarded') : t('safe')}</span>
        </MetaBox>
      </div>
      <div className="status-cluster">
        <MetaBox label={t('agentStatus')} value={agent?.running ? t('running') : t('stopped')} subvalue={`${t('updated')} ${formatTime(agent?.lastUpdate || status?.app?.apiStartedAt)}`}>
          <span className={agent?.running ? 'status-dot running' : 'status-dot'} />
        </MetaBox>
        <MetaBox label={t('heartbeat')} value={market?.price ? formatPrice(market.price) : 'N/A'} subvalue={market?.updatedAt ? `${t('market')} ${formatTime(market.updatedAt)}` : t('noTick')} />
        <select className="language-select" value={language} onChange={event => setLanguage(event.target.value)} aria-label={t('language')}>
          <option value="en">EN</option>
          <option value="uk">UK</option>
        </select>
        <button className="danger xl" disabled={busy} onClick={() => action(() => api.post('/api/agent/stop'))}>
          <CircleStop size={17} />
          {t('emergencyStop')}
        </button>
      </div>
    </header>
  );

  const statsGrid = (
    <section className="stats-grid">
      <StatCard icon={Shield} label={t('balance')} value={formatMoney(extractBalance(agent, config))} subvalue={`${t('equity')} ${formatMoney(agent?.stats?.equity || extractBalance(agent, config))}`} />
      <StatCard icon={BarChart3} label={t('dailyPnl')} value={formatMoney(agent?.stats?.dailyPnL || 0)} subvalue={`${Number(agent?.stats?.dailyPnL || 0) >= 0 ? '+' : ''}${Number(agent?.stats?.dailyPnL || 0).toFixed(2)}`} tone={Number(agent?.stats?.dailyPnL || 0) < 0 ? 'loss' : 'gain'} />
      <StatCard icon={Activity} label={t('openPositions')} value={openPositions.length || agent?.stats?.openPositions || 0} subvalue={`${longCount} Long / ${shortCount} Short`} />
      <StatCard icon={Cable} label={t('currentPair')} value={market?.symbol || DEFAULT_MARKET_QUERY.symbol} subvalue={`${t('price')} ${market?.price ? formatPrice(market.price) : 'N/A'}`} />
    </section>
  );

  const marketPanel = (
    <div className="panel market-panel">
      <div className="panel-header">
        <div>
          <h2>{t('liveCandles')}</h2>
          <p>{market ? `${market.platform.toUpperCase()} ${market.symbol} ${market.timeframe}` : t('loadingMarket')}</p>
        </div>
        <div className="chart-controls">
          <select value={marketQuery.platform} onChange={event => updateMarketPlatform(event.target.value)}>
            <option value="mt5">MT5</option>
            <option value="binance">Binance</option>
          </select>
          <input value={marketQuery.symbol} onChange={event => setMarketQuery({ ...marketQuery, symbol: event.target.value })} />
          <select value={marketQuery.timeframe} onChange={event => setMarketQuery({ ...marketQuery, timeframe: event.target.value })}>
            <option value="5m">5m</option>
            <option value="15m">15m</option>
            <option value="1h">1h</option>
          </select>
          <button disabled={busy} onClick={runMarketRefresh} title={t('refreshCandles')}>
            <RefreshCw size={15} />
          </button>
        </div>
      </div>
      {marketError && <div className="inline-alert">{marketError}</div>}
      <CandlestickChart market={market} t={t} />
    </div>
  );

  const signalPanel = (
    <div className="panel signal-panel">
      <div className="panel-header">
        <div>
          <h2>{t('liveSignal')}</h2>
          <p>{signal ? t('latestDecision') : t('waitingAnalysis')}</p>
        </div>
        <span className={signal ? 'signal-badge active' : 'signal-badge'}>{signal ? t('active') : t('idle')}</span>
      </div>
      <div className="signal-action">
        <span>{t('action')}</span>
        <strong className={signal?.signal === 'SHORT' ? 'sell' : 'buy'}>{signal?.signal || t('wait')}</strong>
      </div>
      <div className="signal-grid">
        <div><span>{t('pair')}</span><strong>{signal?.pair || market?.symbol || agent?.currentPair || DEFAULT_MARKET_QUERY.symbol}</strong></div>
        <div><span>{t('strategy')}</span><strong>{agent?.strategy || config.STRATEGY || 'auto'}</strong></div>
        <div><span>{t('entry')}</span><strong>{signal?.entry ? formatPrice(signal.entry) : 'N/A'}</strong></div>
        <div><span>{t('rrr')}</span><strong>{signal?.riskRewardRatio || `1:${config.MIN_RISK_REWARD_RATIO || 2}`}</strong></div>
      </div>
      <p className="signal-reason">{signal?.reason || t('noSignal')}</p>
      <div className="control-row">
        <button disabled={busy || agent?.running} onClick={() => action(() => api.post('/api/agent/start', { confirmLive: false }))}>
          <Play size={16} />
          {t('start')}
        </button>
        <button disabled={busy || !agent?.running} onClick={() => action(() => api.post('/api/agent/stop'))}>
          <Square size={16} />
          {t('stop')}
        </button>
        <button disabled={busy} onClick={() => action(() => api.post('/api/agent/tick'))}>
          <RefreshCw size={16} />
          {t('oneTick')}
        </button>
      </div>
    </div>
  );

  const positionsPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('openPositions')} ({openPositions.length})</h2>
          <p>{t('positionsControlled')}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('ticket')}</th>
            <th>{t('pair')}</th>
            <th>{t('type')}</th>
            <th>{t('volume')}</th>
            <th>{t('entry')}</th>
            <th>{t('pnl')}</th>
            <th>{t('opened')}</th>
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
          {openPositions.length === 0 && <tr><td colSpan="7">{t('noOpenPositions')}</td></tr>}
        </tbody>
      </table>
    </div>
  );

  const platformPanel = (
    <div className="panel platform-panel">
      <div className="panel-header">
        <div>
          <h2>{t('platformHealth')}</h2>
          <p>{t('platformHealthDesc')}</p>
        </div>
        <Wifi size={18} />
      </div>
      <div className="platform-box">
        <span>{t('mt5Bridge')}</span>
        <strong>{config.MT5_HOST || '127.0.0.1'}:{config.MT5_PORT || 5555}</strong>
        <button disabled={busy} onClick={() => action(() => api.post('/api/platform/mt5/preflight'))}>
          {t('checkMt5')}
        </button>
      </div>
      <div className="platform-box">
        <span>{t('modeGuard')}</span>
        <strong>{config.DRY_RUN === 'false' ? t('liveGuarded') : t('simulationSafe')}</strong>
        <small>{t('localOnly')}</small>
      </div>
    </div>
  );

  const strategyPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('strategyTesting')}</h2>
          <p>{t('runBacktestsSafely')}</p>
        </div>
        <FlaskConical size={18} />
      </div>
      <div className="form-grid">
        <label>
          {t('strategy')}
          <select value={backtest.strategy} onChange={event => setBacktest({ ...backtest, strategy: event.target.value })}>
            {strategies.map(strategy => <option key={strategy.id} value={strategy.id}>{t(strategy.labelKey)}</option>)}
          </select>
        </label>
        <label>
          {t('platform')}
          <select value={backtest.platform} onChange={event => updateBacktestPlatform(event.target.value)}>
            <option value="mt5">MT5</option>
            <option value="binance">Binance</option>
          </select>
        </label>
        <label>
          {t('symbol')}
          <input value={backtest.symbol} onChange={event => setBacktest({ ...backtest, symbol: event.target.value })} />
        </label>
        <label>
          {t('timeframe')}
          <select value={backtest.timeframe} onChange={event => setBacktest({ ...backtest, timeframe: event.target.value })}>
            <option value="5m">5m</option>
            <option value="15m">15m</option>
            <option value="1h">1h</option>
          </select>
        </label>
        <label>
          {t('days')}
          <input type="number" min="1" max="120" value={backtest.days} onChange={event => setBacktest({ ...backtest, days: Number(event.target.value) })} />
        </label>
      </div>
      <button className="primary" disabled={busy} onClick={runBacktest}>
        <BarChart3 size={16} />
        {t('runBacktest')}
      </button>
    </div>
  );

  const backtestChartPanel = (
    <div className="panel chart-panel">
      <div className="panel-header">
        <div>
          <h2>{t('backtestResults')}</h2>
          <p>{latestResult ? `${latestResult.strategy} - ${latestResult.symbol}` : t('runBacktestToChart')}</p>
        </div>
      </div>
      <ResponsiveContainer width="100%" height={220}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
          <XAxis dataKey="name" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} domain={['dataMin - 1', 'dataMax + 1']} />
          <Tooltip />
          <Line type="linear" dataKey="equity" stroke="#2563eb" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  const backtestRunsPanel = (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('backtestRuns')}</h2>
          <p>{t('recentRunsMemory')}</p>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>{t('strategy')}</th>
            <th>{t('symbol')}</th>
            <th>{t('trades')}</th>
            <th>{t('winRate')}</th>
            <th>{t('totalPnl')}</th>
            <th>{t('balance')}</th>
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
          {latestBacktests.length === 0 && <tr><td colSpan="6">{t('noBacktests')}</td></tr>}
        </tbody>
      </table>
    </section>
  );

  const logsPanel = (
    <section className="panel logs">
      <div className="panel-header">
        <div>
          <h2>{t('logs')}</h2>
          <p>{t('latestLogs')}</p>
        </div>
        <Terminal size={18} />
      </div>
      <pre>{logs.slice(-40).join('\n') || t('noLogs')}</pre>
    </section>
  );

  const runtimePanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('runtimeState')}</h2>
          <p>{t('agentControlsDesc')}</p>
        </div>
      </div>
      <dl className="info-list">
        <div><dt>{t('strategy')}</dt><dd>{agent?.strategy || config.STRATEGY || 'auto'}</dd></div>
        <div><dt>{t('lastUpdate')}</dt><dd>{formatTime(agent?.lastUpdate)}</dd></div>
        <div><dt>{t('activeSignal')}</dt><dd>{signal?.signal || t('noActiveSignal')}</dd></div>
        <div><dt>{t('trend')}</dt><dd>{agent?.analysis?.trend?.direction || 'N/A'} {agent?.analysis?.trend?.strength || ''}</dd></div>
        <div><dt>{t('atr')}</dt><dd>{agent?.analysis?.atr ? Number(agent.analysis.atr).toFixed(4) : 'N/A'}</dd></div>
      </dl>
      <div className="control-row">
        <button disabled={busy || agent?.running} onClick={() => action(() => api.post('/api/agent/start', { confirmLive: false }))}>
          <Play size={16} />
          {t('start')}
        </button>
        <button disabled={busy || !agent?.running} onClick={() => action(() => api.post('/api/agent/stop'))}>
          <Square size={16} />
          {t('stop')}
        </button>
        <button disabled={busy} onClick={() => action(() => api.post('/api/agent/tick'))}>
          <RefreshCw size={16} />
          {t('oneTick')}
        </button>
      </div>
    </div>
  );

  const riskPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('riskLimits')}</h2>
          <p>{t('riskLimitsDesc')}</p>
        </div>
        <Shield size={18} />
      </div>
      <dl className="info-list">
        <div><dt>{t('balance')}</dt><dd>{formatMoney(extractBalance(agent, config))}</dd></div>
        <div><dt>{t('leverage')}</dt><dd>1:{config.LEVERAGE || 100}</dd></div>
        <div><dt>{t('riskPerTrade')}</dt><dd>{formatPercent(config.RISK_PER_TRADE || 0.01)}</dd></div>
        <div><dt>{t('maxDailyLoss')}</dt><dd>{formatPercent(config.MAX_DAILY_LOSS || 0.03)}</dd></div>
        <div><dt>{t('maxOpenTrades')}</dt><dd>{config.MAX_OPEN_TRADES || 3}</dd></div>
        <div><dt>{t('minRrr')}</dt><dd>{config.MIN_RISK_REWARD_RATIO || 2}</dd></div>
      </dl>
    </div>
  );

  const safetyPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('safetyChecklist')}</h2>
          <p>{t('localOnly')}</p>
        </div>
      </div>
      <ul className="check-list">
        {[t('dryRunEnabled'), t('envIgnored'), t('liveRequiresConfirm'), t('mt5Timeouts'), t('publicDataFree')].map(item => (
          <li key={item}><span className="ok-dot" />{item}</li>
        ))}
      </ul>
    </div>
  );

  const platformConfigPanel = (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2>{t('platformConfig')}</h2>
          <p>{t('platformConfigDesc')}</p>
        </div>
      </div>
      <dl className="info-list">
        <div><dt>{t('platform')}</dt><dd>{(marketQuery.platform || 'mt5').toUpperCase()}</dd></div>
        <div><dt>{t('symbol')}</dt><dd>{marketQuery.symbol}</dd></div>
        <div><dt>{t('timeframe')}</dt><dd>{marketQuery.timeframe}</dd></div>
        <div><dt>{t('mt5Bridge')}</dt><dd>{config.MT5_HOST || '127.0.0.1'}:{config.MT5_PORT || 5555}</dd></div>
      </dl>
    </div>
  );

  function renderTab() {
    if (activeTab === 'agent') {
      return (
        <>
          <section className="workspace-grid">{runtimePanel}{signalPanel}</section>
          <section className="positions-grid">{positionsPanel}{platformPanel}</section>
        </>
      );
    }
    if (activeTab === 'strategy') {
      return (
        <>
          <section className="grid lab">{strategyPanel}{backtestChartPanel}</section>
          {backtestRunsPanel}
        </>
      );
    }
    if (activeTab === 'backtests') {
      return (
        <>
          <section className="grid lab">{backtestChartPanel}{strategyPanel}</section>
          {backtestRunsPanel}
        </>
      );
    }
    if (activeTab === 'risk') {
      return <section className="grid lab">{riskPanel}{safetyPanel}</section>;
    }
    if (activeTab === 'platforms') {
      return (
        <>
          <section className="workspace-grid">{marketPanel}{platformPanel}</section>
          <section className="grid lab">{platformConfigPanel}{riskPanel}</section>
        </>
      );
    }
    if (activeTab === 'logs') {
      return (
        <>
          <section className="grid lab">{runtimePanel}{platformConfigPanel}</section>
          {logsPanel}
        </>
      );
    }
    return (
      <>
        {statsGrid}
        <section className="workspace-grid">{marketPanel}{signalPanel}</section>
        <section className="positions-grid">{positionsPanel}{platformPanel}</section>
        <section className="grid lab">{strategyPanel}{backtestChartPanel}</section>
        {backtestRunsPanel}
      </>
    );
  }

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
        {tabs.map(tab => (
          <button className={activeTab === tab.id ? 'nav-item active' : 'nav-item'} key={tab.id} onClick={() => setActiveTab(tab.id)}>
            {t(tab.labelKey)}
          </button>
        ))}
        <div className="operator-card">
          <span className="ok-dot" />
          <strong>{t('systemOk')}</strong>
          <small>{t('localRuntime')}</small>
        </div>
      </aside>

      <main className="main">
        {metaHeader}
        {error && (
          <div className="alert">
            <AlertTriangle size={16} />
            {error}
          </div>
        )}
        {activeTab !== 'dashboard' && statsGrid}
        {renderTab()}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
