export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  message: string;
  source: string;
  timestamp: string;
}

export type LogListener = (entry: LogEntry) => void;

const MAX_BUFFER_SIZE = 500;

export class Logger {
  private debugMode: boolean;
  private source: string;
  private buffer: LogEntry[];
  private listeners: Set<LogListener>;

  // Root logger holds the shared buffer and listeners
  private root: Logger;

  constructor(debugMode: boolean = false, source: string = 'bot') {
    this.debugMode = debugMode;
    this.source = source;
    this.buffer = [];
    this.listeners = new Set();
    this.root = this;
  }

  /** Create a child logger that shares the same buffer but tags a different source */
  child(source: string): Logger {
    const child = new Logger(this.debugMode, source);
    child.buffer = this.root.buffer;
    child.listeners = this.root.listeners;
    child.root = this.root;
    return child;
  }

  onLog(listener: LogListener): () => void {
    this.root.listeners.add(listener);
    return () => this.root.listeners.delete(listener);
  }

  getRecentLogs(count: number = 200): LogEntry[] {
    return this.root.buffer.slice(-count);
  }

  info(message: string): void {
    this.emit('info', message);
    console.log(`[INFO] ${new Date().toISOString()} - ${message}`);
  }

  error(message: string): void {
    this.emit('error', message);
    console.error(`[ERROR] ${new Date().toISOString()} - ${message}`);
  }

  debug(message: string): void {
    if (this.debugMode) {
      this.emit('debug', message);
      console.log(`[DEBUG] ${new Date().toISOString()} - ${message}`);
    }
  }

  warn(message: string): void {
    this.emit('warn', message);
    console.warn(`[WARN] ${new Date().toISOString()} - ${message}`);
  }

  private emit(level: LogLevel, message: string): void {
    const entry: LogEntry = {
      level,
      message,
      source: this.source,
      timestamp: new Date().toISOString(),
    };

    const buf = this.root.buffer;
    buf.push(entry);
    if (buf.length > MAX_BUFFER_SIZE) {
      buf.splice(0, buf.length - MAX_BUFFER_SIZE);
    }

    for (const listener of this.root.listeners) {
      try {
        listener(entry);
      } catch {
        // don't let listener errors break logging
      }
    }
  }
}
