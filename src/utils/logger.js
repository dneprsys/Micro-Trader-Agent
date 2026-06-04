import winston from 'winston';
import fs from 'fs';
import path from 'path';

const LOG_DIR = process.env.LOG_DIRECTORY || './logs';

if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

const customFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.printf(({ level, message, timestamp }) => {
    return `${timestamp} [${level.toUpperCase()}] ${message}`;
  })
);

const transports = [
  new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      customFormat
    ),
  }),
];

if (process.env.LOG_TO_FILE !== 'false') {
  transports.push(
    new winston.transports.File({
      filename: path.join(LOG_DIR, 'agent.log'),
      format: customFormat,
      maxsize: 10485760,
      maxFiles: 5,
    })
  );
}

export function createLogger(label) {
  return winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: customFormat,
    defaultMeta: { label },
    transports,
  });
}

export default createLogger;
