import { useBotData } from '../hooks/useBotData';

export function StatsCards() {
  const { tradeStats: data } = useBotData();

  if (!data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-gray-800 border border-gray-700 rounded-lg p-4 h-20 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="text-sm text-gray-400 mb-1">Total Trades</div>
        <div className="text-2xl font-bold text-white">{data.total}</div>
        <div className="text-xs text-gray-500">{data.filled} filled · {data.failed} failed</div>
      </div>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="text-sm text-gray-400 mb-1">Win Rate</div>
        <div className={`text-2xl font-bold ${data.win_rate >= 0.5 ? 'text-green-400' : 'text-red-400'}`}>
          {(data.win_rate * 100).toFixed(1)}%
        </div>
        <div className="text-xs text-gray-500">{data.win_count}W / {data.loss_count}L</div>
      </div>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="text-sm text-gray-400 mb-1">Avg Profit</div>
        <div className={`text-2xl font-bold ${data.avg_profit >= 0 ? 'text-green-400' : 'text-red-400'}`}>
          ${data.avg_profit.toFixed(4)}
        </div>
      </div>
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
        <div className="text-sm text-gray-400 mb-1">Best / Worst</div>
        <div className="text-sm">
          <span className="text-green-400">${data.best_trade.toFixed(4)}</span>
          {' / '}
          <span className="text-red-400">${data.worst_trade.toFixed(4)}</span>
        </div>
      </div>
    </div>
  );
}
