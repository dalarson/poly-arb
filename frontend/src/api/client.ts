const BASE_URL = '/api';

async function fetchApi<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`);
  if (!res.ok) throw new Error(`API error: ${res.status}`);
  const json = await res.json();
  return json.data;
}

export const api = {
  getStatus: () => fetchApi<import('./types/api').BotStatus>('/status'),
  getPortfolio: () => fetchApi<import('./types/api').PortfolioState>('/portfolio'),
  getPortfolioHistory: (limit = 500) =>
    fetchApi<import('./types/api').PortfolioSnapshot[]>(`/portfolio/history?limit=${limit}`),
  getPositions: () => fetchApi<import('./types/api').Position[]>('/positions'),
  getTrades: (limit = 50, offset = 0) =>
    fetchApi<import('./types/api').Trade[]>(`/trades?limit=${limit}&offset=${offset}`),
  getTradeStats: () => fetchApi<import('./types/api').TradeStats>('/trades/stats'),
  getOpportunities: (limit = 50) =>
    fetchApi<import('./types/api').Opportunity[]>(`/opportunities?limit=${limit}`),
};
