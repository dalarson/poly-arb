import { useState, useEffect, useRef } from 'react';
import { useBotData } from '../hooks/useBotData';
import type { LogEntry } from '../types/api';

type LogLevel = LogEntry['level'];

const levelConfig: Record<LogLevel, { label: string; color: string; bg: string }> = {
  error: { label: 'ERR', color: 'text-red-400', bg: 'bg-red-900/20' },
  warn:  { label: 'WRN', color: 'text-yellow-400', bg: 'bg-yellow-900/10' },
  info:  { label: 'INF', color: 'text-blue-400', bg: '' },
  debug: { label: 'DBG', color: 'text-gray-500', bg: '' },
};

const ALL_LEVELS: LogLevel[] = ['error', 'warn', 'info', 'debug'];

export function LogsPanel() {
  const { logs } = useBotData();
  const [filter, setFilter] = useState<Set<LogLevel>>(new Set(['error', 'warn', 'info']));
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [autoScroll, setAutoScroll] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Derive unique sources
  const sources = Array.from(new Set(logs.map((l) => l.source))).sort();

  const filtered = logs.filter(
    (l) => filter.has(l.level) && (sourceFilter === 'all' || l.source === sourceFilter)
  );

  const errorCount = logs.filter((l) => l.level === 'error').length;
  const warnCount = logs.filter((l) => l.level === 'warn').length;

  useEffect(() => {
    if (autoScroll && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [filtered.length, autoScroll]);

  function toggleLevel(level: LogLevel) {
    setFilter((prev) => {
      const next = new Set(prev);
      if (next.has(level)) {
        next.delete(level);
      } else {
        next.add(level);
      }
      return next;
    });
  }

  return (
    <div className="space-y-4">
      {/* Summary bar */}
      {(errorCount > 0 || warnCount > 0) && (
        <div className="flex gap-4">
          {errorCount > 0 && (
            <div className="bg-red-900/40 border border-red-700 rounded-lg px-4 py-2 flex items-center gap-2">
              <span className="text-red-400 font-bold text-lg">{errorCount}</span>
              <span className="text-red-300 text-sm">error{errorCount !== 1 ? 's' : ''}</span>
            </div>
          )}
          {warnCount > 0 && (
            <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg px-4 py-2 flex items-center gap-2">
              <span className="text-yellow-400 font-bold text-lg">{warnCount}</span>
              <span className="text-yellow-300 text-sm">warning{warnCount !== 1 ? 's' : ''}</span>
            </div>
          )}
        </div>
      )}

      {/* Filters toolbar */}
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-3 flex flex-wrap items-center gap-3">
        <span className="text-gray-400 text-sm font-medium">Level:</span>
        {ALL_LEVELS.map((level) => {
          const cfg = levelConfig[level];
          const active = filter.has(level);
          return (
            <button
              key={level}
              onClick={() => toggleLevel(level)}
              className={`px-2 py-1 rounded text-xs font-mono transition-colors ${
                active
                  ? `${cfg.color} bg-gray-700 border border-gray-600`
                  : 'text-gray-600 bg-gray-800 border border-gray-700'
              }`}
            >
              {cfg.label}
            </button>
          );
        })}

        <span className="text-gray-600 mx-1">|</span>

        <span className="text-gray-400 text-sm font-medium">Source:</span>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          className="bg-gray-700 border border-gray-600 text-gray-300 text-xs rounded px-2 py-1"
        >
          <option value="all">All</option>
          {sources.map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>

        <span className="text-gray-600 mx-1">|</span>

        <label className="flex items-center gap-1 text-xs text-gray-400 cursor-pointer">
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={(e) => setAutoScroll(e.target.checked)}
            className="rounded border-gray-600"
          />
          Auto-scroll
        </label>

        <span className="ml-auto text-gray-500 text-xs">{filtered.length} entries</span>
      </div>

      {/* Log entries */}
      <div
        ref={scrollRef}
        className="bg-gray-950 border border-gray-700 rounded-lg font-mono text-xs overflow-auto"
        style={{ maxHeight: '600px' }}
      >
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            {logs.length === 0 ? 'Waiting for log entries...' : 'No entries match current filters'}
          </div>
        ) : (
          <table className="w-full">
            <tbody>
              {filtered.map((entry, i) => {
                const cfg = levelConfig[entry.level];
                return (
                  <tr key={i} className={`${cfg.bg} border-b border-gray-800/50 hover:bg-gray-800/40`}>
                    <td className="px-2 py-0.5 text-gray-600 whitespace-nowrap align-top">
                      {formatTime(entry.timestamp)}
                    </td>
                    <td className={`px-2 py-0.5 font-bold whitespace-nowrap align-top ${cfg.color}`}>
                      {cfg.label}
                    </td>
                    <td className="px-2 py-0.5 text-gray-500 whitespace-nowrap align-top">
                      {entry.source}
                    </td>
                    <td className="px-2 py-0.5 text-gray-300 whitespace-pre-wrap break-all">
                      {entry.message}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}
