import { useBotData } from '../hooks/useBotData';

const statusColors: Record<string, string> = {
  filled: 'bg-green-700 text-green-100',
  pending: 'bg-yellow-700 text-yellow-100',
  partial: 'bg-blue-700 text-blue-100',
  failed: 'bg-red-700 text-red-100',
  cancelled: 'bg-gray-600 text-gray-300',
};

export function TradesTable() {
  const { trades: data } = useBotData();

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
      <h3 className="text-white font-semibold mb-4">💹 Recent Trades</h3>
      {!data || data.length === 0 ? (
        <div className="text-gray-500 text-center py-4">No trades yet</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-gray-700">
                <th className="text-left py-2 pr-4">#</th>
                <th className="text-left py-2 pr-4">Time</th>
                <th className="text-left py-2 pr-4">Market</th>
                <th className="text-right py-2 pr-4">Basket Cost</th>
                <th className="text-right py-2 pr-4">Expected</th>
                <th className="text-right py-2 pr-4">Realized</th>
                <th className="text-left py-2 pr-4">Mode</th>
                <th className="text-left py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {data.map((trade) => (
                <tr key={trade.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                  <td className="py-2 pr-4 text-gray-500">{trade.id}</td>
                  <td className="py-2 pr-4 text-gray-400 whitespace-nowrap">
                    {new Date(trade.created_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 text-gray-300 max-w-48 truncate">
                    {trade.question || trade.market_id.slice(0, 16)}
                  </td>
                  <td className="py-2 pr-4 text-right text-gray-300">
                    {trade.basket_cost != null ? `$${trade.basket_cost.toFixed(4)}` : '—'}
                  </td>
                  <td className="py-2 pr-4 text-right text-green-400">
                    {trade.expected_profit != null ? `$${trade.expected_profit.toFixed(4)}` : '—'}
                  </td>
                  <td className={`py-2 pr-4 text-right ${
                    (trade.realized_pnl ?? 0) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {trade.realized_pnl != null ? `$${trade.realized_pnl.toFixed(4)}` : '—'}
                  </td>
                  <td className="py-2 pr-4">
                    <span className={`px-1.5 py-0.5 rounded text-xs ${
                      trade.mode === 'live' ? 'bg-red-900 text-red-300' : 'bg-gray-700 text-gray-300'
                    }`}>
                      {trade.mode}
                    </span>
                  </td>
                  <td className="py-2">
                    <span className={`px-1.5 py-0.5 rounded text-xs ${statusColors[trade.status] || 'bg-gray-600'}`}>
                      {trade.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
