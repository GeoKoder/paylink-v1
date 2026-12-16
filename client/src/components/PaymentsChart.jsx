import { useEffect, useState } from 'react';

const compact = (value) => Number(value || 0).toLocaleString('en-KE', { notation: 'compact', maximumFractionDigits: 1 });

export default function PaymentsChart() {
  const [days, setDays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function fetchAnalytics() {
      try {
        const response = await fetch('/api/analytics');
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not load the chart.');
        if (active) setDays(result.data.chartData);
      } catch (requestError) {
        if (active) setError(requestError.message || 'Could not load the chart.');
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAnalytics();
    return () => { active = false; };
  }, []);

  const maxTotal = Math.max(...days.map((day) => day.total), 1);
  const weekTotal = days.reduce((sum, day) => sum + day.total, 0);

  return (
    <section className="rounded-2xl border border-white/5 bg-panel p-5 sm:p-6">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold">Payments, last 7 days</h2>
          <p className="mt-1 text-sm text-muted">Collected per day, Nairobi time</p>
        </div>
        <span className="rounded-full bg-white/5 px-3 py-1 text-xs text-muted">KES {Number(weekTotal).toLocaleString('en-KE')}</span>
      </div>

      {loading ? (
        <div className="flex items-center gap-3 py-16 text-sm text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-lime/30 border-t-lime" />Loading chart…</div>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-200">{error}</div>
      ) : (
        <div className="flex gap-3">
          {days.map((day) => (
            <div key={day.date} className="flex flex-1 flex-col items-center gap-2">
              <span className="h-4 text-[11px] font-medium text-lime">{day.total > 0 ? compact(day.total) : ''}</span>
              <div className="flex h-40 w-full items-end">
                <div
                  title={`KES ${Number(day.total).toLocaleString('en-KE')}`}
                  className={`w-full rounded-t-lg transition-all duration-300 ${day.total > 0 ? 'bg-lime' : 'bg-white/5'}`}
                  style={{ height: day.total > 0 ? `${Math.max((day.total / maxTotal) * 100, 4)}%` : '4px' }}
                />
              </div>
              <span className="text-xs text-muted">{day.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
