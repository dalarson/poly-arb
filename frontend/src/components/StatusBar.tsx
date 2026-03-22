import { useBotData } from '../hooks/useBotData';

export function StatusBar() {
  const { status: data, connected } = useBotData();

  if (!connected) {
    return (
      <div className="bg-red-900/50 border border-red-700 rounded-lg p-4 flex items-center gap-3">
        <span className="text-red-400 text-lg">⚠️</span>
        <span className="text-red-300">Connecting to bot...</span>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-4 flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className={`w-3 h-3 rounded-full ${data.ws_connected ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
          <span className="text-white font-semibold">
            {data.ws_connected ? 'Running' : 'Disconnected'}
          </span>
        </div>
        <span className={`px-2 py-0.5 rounded text-xs font-medium ${
          data.mode === 'live' ? 'bg-red-600 text-white' : 'bg-yellow-600 text-white'
        }`}>
          {data.mode.toUpperCase()}
        </span>
      </div>
      <div className="flex items-center gap-6 text-sm text-gray-400">
        <span>⏱ {data.uptime_formatted}</span>
        <span>📊 {data.markets_monitored} markets</span>
        <span>📖 {data.orderbook_count} orderbooks</span>
      </div>
    </div>
  );
}
