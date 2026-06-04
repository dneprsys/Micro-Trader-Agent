export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function round(value, decimals) {
  return Number(`${Math.round(`${value}e${decimals}`)}e-${decimals}`);
}

export function calculateRR(entry, stopLoss, takeProfit) {
  const risk = Math.abs(entry - stopLoss);
  const reward = Math.abs(takeProfit - entry);
  return risk > 0 ? reward / risk : 0;
}

export function getUTCDate() {
  return new Date().toUTCString();
}

export function getMinutesDiff(t1, t2) {
  return Math.abs((new Date(t2) - new Date(t1)) / (1000 * 60));
}

export function formatCurrency(value, decimals = 2) {
  return `$${value.toFixed(decimals)}`;
}
