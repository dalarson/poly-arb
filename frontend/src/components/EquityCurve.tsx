import { useBotData } from '../hooks/useBotData';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

export function EquityCurve() {
  const { portfolioHistory: data } = useBotData();

  if (!data || data.length === 0) {
    return (
      <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
        <h3 className="text-white font-semibold mb-4">📈 Equity Curve</h3>
        <div className="text-gray-500 text-center py-8">No data yet — snapshots appear after the bot runs</div>
      </div>
    );
  }

  const chartData = data.map((s) => ({
    time: new Date(s.snapshot_at).toLocaleTimeString(),
    balance: s.total_balance,
    deployed: s.deployed,
  }));

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6">
      <h3 className="text-white font-semibold mb-4">📈 Equity Curve</h3>
      <ResponsiveContainer width="100%" height={250}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
          <XAxis dataKey="time" stroke="#9CA3AF" fontSize={12} />
          <YAxis stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => `$${v}`} />
          <Tooltip
            contentStyle={{ backgroundColor: '#1F2937', border: '1px solid #374151', borderRadius: '8px' }}
            labelStyle={{ color: '#9CA3AF' }}
            formatter={(value: number) => [`$${value.toFixed(2)}`]}
          />
          <Line type="monotone" dataKey="balance" stroke="#34D399" strokeWidth={2} dot={false} name="Balance" />
          <Line type="monotone" dataKey="deployed" stroke="#60A5FA" strokeWidth={1} dot={false} name="Deployed" strokeDasharray="4 4" />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
