import { createLogger } from './logger.js';

const log = createLogger('ConfigValidator');

export function validateConfig() {
  const errors = [];
  const warnings = [];

  // Обязательные параметры
  if (!process.env.PLATFORM) {
    errors.push('PLATFORM not set (binance | mt5)');
  }

  if (!process.env.BALANCE || isNaN(parseFloat(process.env.BALANCE))) {
    errors.push('BALANCE must be a number');
  } else if (parseFloat(process.env.BALANCE) < 50) {
    warnings.push('BALANCE < $50 may result in low profitability');
  }

  if (!process.env.LEVERAGE || isNaN(parseInt(process.env.LEVERAGE))) {
    errors.push('LEVERAGE must be a number');
  } else if (parseInt(process.env.LEVERAGE) > 500) {
    warnings.push('LEVERAGE > 500 is very risky');
  }

  // Проверить платформу-специфичные параметры
  if (process.env.PLATFORM === 'binance') {
    if (!process.env.BINANCE_KEY && process.env.DRY_RUN !== 'true') {
      errors.push('BINANCE_KEY required for live trading');
    }
    if (!process.env.BINANCE_SECRET && process.env.DRY_RUN !== 'true') {
      errors.push('BINANCE_SECRET required for live trading');
    }
  }

  if (process.env.PLATFORM === 'mt5') {
    if (!process.env.MT5_HOST) {
      warnings.push('MT5_HOST not set, using default 127.0.0.1');
    }
    if (!process.env.MT5_PORT) {
      warnings.push('MT5_PORT not set, using default 5555');
    }
  }

  // Предупреждения
  if (process.env.DRY_RUN !== 'true') {
    warnings.push('LIVE MODE ENABLED - Be careful!');
  }

  // Вывести результаты
  if (errors.length > 0) {
    log.error('Configuration errors:');
    errors.forEach(e => log.error(`  ❌ ${e}`));
    return false;
  }

  if (warnings.length > 0) {
    log.warn('Configuration warnings:');
    warnings.forEach(w => log.warn(`  ⚠️ ${w}`));
  }

  log.info('✅ Configuration valid');
  return true;
}

export default validateConfig;
