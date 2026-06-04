import fs from 'fs';
import path from 'path';

const logDirectory = process.env.LOG_DIRECTORY || './logs';
const logFile = path.join(logDirectory, 'agent.log');

if (!fs.existsSync(logFile)) {
  console.error(`Log file not found: ${logFile}`);
  process.exit(1);
}

let lastSize = 0;

function printNewContent() {
  const stats = fs.statSync(logFile);
  if (stats.size <= lastSize) {
    lastSize = stats.size;
    return;
  }

  const start = Math.max(lastSize, stats.size - 8192);
  const stream = fs.createReadStream(logFile, { start, end: stats.size - 1 });

  stream.pipe(process.stdout, { end: false });
  lastSize = stats.size;
}

printNewContent();
fs.watch(logFile, { persistent: true }, printNewContent);
