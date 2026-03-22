import { useBotData } from '../hooks/useBotData';

function Card({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-4">
      <div className="text-sm text-gray-400 mb-1">{label}</div>
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
    </div>
  );
}

export function PortfolioSummary() {
  const { portfolio: data } = useBotData();

  if (!data) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="bg-gray-800 border border-gray-700 rounded-lg p-4 h-20 animate-pulse" />
        ))}
      </div>
    );
  }

  const pnlColor = (val: number) => val >= 0 ? 'text-green-400' : 'text-red-400';
  const fmt = (val: number) => `$${val.toFixed(2)}`;
  const fmtSigned = (val: number) => `${val >= 0 ? '+' : ''}$${val.toFixed(2)}`;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      <Card label="Total Balance" value={fmt(data.totalBalance)} color="text-white" />
      <Card label="Deployed" value={fmt(data.deployed)} color="text-blue-400" />
      <Card label="Available" value={fmt(data.available)} color="text-gray-300" />
      <Card label="Unrealized P&L" value={fmtSigned(data.unrealizedPnl)} color={pnlColor(data.unrealizedPnl)} />
      <Card label="Realized P&L" value={fmtSigned(data.realizedPnl)} color={pnlColor(data.realizedPnl)} />
    </div>
  );
}
