import { useBotData } from '../hooks/useBotData';

export function OpportunitiesTable() {
  const { opportunities: data } = useBotData();

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
      <h3 className="text-white font-semibold mb-4">🔍 Recent Opportunities</h3>
      {!data || data.length === 0 ? (
        <div className="text-gray-500 text-center py-4">No opportunities detected yet</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400 border-b border-gray-700">
                <th className="text-left py-2 pr-4">Time</th>
                <th className="text-left py-2 pr-4">Market</th>
                <th className="text-right py-2 pr-4">Basket</th>
                <th className="text-right py-2 pr-4">Margin</th>
                <th className="text-center py-2">Acted On</th>
              </tr>
            </thead>
            <tbody>
              {data.map((opp) => (
                <tr key={opp.id} className="border-b border-gray-700/50 hover:bg-gray-700/30">
                  <td className="py-2 pr-4 text-gray-400 whitespace-nowrap">
                    {new Date(opp.detected_at).toLocaleString()}
                  </td>
                  <td className="py-2 pr-4 text-gray-300 max-w-64 truncate">
                    {opp.question || opp.market_id.slice(0, 16)}
                  </td>
                  <td className="py-2 pr-4 text-right text-gray-300">{opp.basket_price.toFixed(4)}</td>
                  <td className="py-2 pr-4 text-right text-green-400">
                    {(opp.profit_margin * 100).toFixed(2)}%
                  </td>
                  <td className="py-2 text-center">
                    {opp.acted_on ? (
                      <span className="text-green-400">✅</span>
                    ) : (
                      <span className="text-gray-500">❌</span>
                    )}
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
