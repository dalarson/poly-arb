import { useBotData } from '../hooks/useBotData';

export function PositionsTable() {
  const { positions: data } = useBotData();

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
      <h3 className="text-white font-semibold mb-4">📋 Open Positions</h3>
      {!data || data.length === 0 ? (
        <div className="text-gray-500 text-center py-4">No open positions</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-gray-700">
                <th className="text-left py-2 pr-4">Market</th>
                <th className="text-left py-2 pr-4">Outcome</th>
                <th className="text-right py-2 pr-4">Size</th>
                <th className="text-right py-2 pr-4">Avg Price</th>
                <th className="text-right py-2 pr-4">Cost Basis</th>
                <th className="text-right py-2">P&L</th>
              </tr>
            </thead>
            <tbody>
              {data.map((pos) => (
                <tr key={pos.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                  <td className="py-2 pr-4 text-gray-300 max-w-48 truncate">{pos.market_id.slice(0, 12)}...</td>
                  <td className="py-2 pr-4 text-white">{pos.outcome || pos.side}</td>
                  <td className="py-2 pr-4 text-right text-gray-300">{pos.size.toFixed(2)}</td>
                  <td className="py-2 pr-4 text-right text-gray-300">${pos.avg_price.toFixed(4)}</td>
                  <td className="py-2 pr-4 text-right text-gray-300">${pos.cost_basis.toFixed(2)}</td>
                  <td className={`py-2 text-right font-medium ${
                    (pos.unrealized_pnl ?? 0) >= 0 ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {pos.unrealized_pnl != null ? `$${pos.unrealized_pnl.toFixed(4)}` : '—'}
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
