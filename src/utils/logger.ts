export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'fatal';

interface LogEntry {
  level: LogLevel;
  message: string;
  timestamp: string;
  context?: string;
  data?: Record<string, unknown>;
  error?: { name: string; message: string; stack?: string };
}

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 0, info: 1, warn: 2, error: 3, fatal: 4,
};

/**
 * Structured logger with level filtering and context support.
 * Outputs JSON in production, pretty-prints in development.
 */
export class Logger {
  private context: string;
  private minLevel: LogLevel;
  private static globalMinLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || 'info';

  constructor(context: string) {
    this.context = context;
    this.minLevel = Logger.globalMinLevel;
  }

  private shouldLog(level: LogLevel): boolean {
    return LEVEL_PRIORITY[level] >= LEVEL_PRIORITY[this.minLevel];
  }

  private formatEntry(entry: LogEntry): string {
    if (process.env.NODE_ENV === 'production') {
      return JSON.stringify(entry);
    }

    const levelColors: Record<LogLevel, string> = {
      debug: '\x1b[36m', info: '\x1b[32m', warn: '\x1b[33m',
      error: '\x1b[31m', fatal: '\x1b[35m',
    };
    const reset = '\x1b[0m';
    const color = levelColors[entry.level];
    let out = `${color}[${entry.level.toUpperCase()}]${reset} ${entry.timestamp} [${entry.context}] ${entry.message}`;
    if (entry.data) out += ` ${JSON.stringify(entry.data)}`;
    if (entry.error) out += `\n  Error: ${entry.error.name}: ${entry.error.message}`;
    return out;
  }

  private log(level: LogLevel, message: string, data?: Record<string, unknown>, err?: Error): void {
    if (!this.shouldLog(level)) return;

    const entry: LogEntry = {
      level, message, timestamp: new Date().toISOString(), context: this.context,
    };

    if (data) entry.data = data;
    if (err) entry.error = { name: err.name, message: err.message, stack: err.stack };

    const formatted = this.formatEntry(entry);
    if (level === 'error' || level === 'fatal') {
      console.error(formatted);
    } else if (level === 'warn') {
      console.warn(formatted);
    } else {
      console.log(formatted);
    }
  }

  debug(message: string, data?: Record<string, unknown>): void { this.log('debug', message, data); }
  info(message: string, data?: Record<string, unknown>): void { this.log('info', message, data); }
  warn(message: string, data?: Record<string, unknown>): void { this.log('warn', message, data); }
  error(message: string, error?: Error, data?: Record<string, unknown>): void { this.log('error', message, data, error); }
  fatal(message: string, error?: Error, data?: Record<string, unknown>): void { this.log('fatal', message, data, error); }

  child(subContext: string): Logger {
    return new Logger(`${this.context}:${subContext}`);
  }

  static setGlobalLevel(level: LogLevel): void { Logger.globalMinLevel = level; }
}

export function createLogger(context: string): Logger {
  return new Logger(context);
}
