import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PaymentsChart from '../components/PaymentsChart';

const money = (value) => `KES ${Number(value || 0).toLocaleString('en-KE')}`;

export default function Dashboard() {
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchLinks() {
      try {
        const response = await fetch('/api/links');
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not load payment links.');
        setLinks(result.data);
      } catch (requestError) {
        setError(requestError.message || 'Could not connect to the server.');
      } finally { setLoading(false); }
    }
    fetchLinks();
  }, []);

  const totalCollected = links.reduce((sum, link) => sum + (link.totalCollected || 0), 0);
  const totalPayments = links.reduce((sum, link) => sum + (link.totalPayments || 0), 0);
  const cards = [
    { label: 'Payment links', value: links.length, detail: 'Links created', icon: '↗' },
    { label: 'Successful payments', value: totalPayments, detail: 'Completed transactions', icon: '✓' },
    { label: 'Total collected', value: money(totalCollected), detail: 'Across all payment links', icon: '◈', highlight: true },
  ];

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="mb-2 text-sm text-muted">Your workspace</p><h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Payments overview</h1><p className="mt-2 text-sm text-muted">Track your payment links and collections.</p></div>
        <Link to="/create" className="inline-flex items-center gap-2 rounded-xl bg-lime px-5 py-3 text-sm font-semibold text-ink transition hover:bg-lime-dark"><span className="text-lg">+</span> Create payment link</Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => <div key={card.label} className="rounded-2xl border border-white/5 bg-panel p-5 sm:p-6">
          <div className="mb-7 flex items-center justify-between"><span className="text-sm text-muted">{card.label}</span><span className={`grid h-9 w-9 place-items-center rounded-xl ${card.highlight ? 'bg-lime/10 text-lime' : 'bg-white/5 text-muted'}`}>{card.icon}</span></div>
          <p className={`text-3xl font-semibold tracking-tight ${card.highlight ? 'text-lime' : 'text-white'}`}>{card.value}</p><p className="mt-2 text-xs text-muted">{card.detail}</p>
        </div>)}
      </section>

      <PaymentsChart />

      <section className="overflow-hidden rounded-2xl border border-white/5 bg-panel">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-5 sm:px-6"><div><h2 className="font-semibold">Payment links</h2><p className="mt-1 text-sm text-muted">Your recently created links</p></div><span className="rounded-full bg-white/5 px-3 py-1 text-xs text-muted">{links.length} total</span></div>
        {loading ? <div className="flex items-center gap-3 px-6 py-12 text-sm text-muted"><span className="h-4 w-4 animate-spin rounded-full border-2 border-lime/30 border-t-lime" />Loading payment links…</div> : error ? <div role="alert" className="m-5 rounded-xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-200">{error}</div> : links.length === 0 ? <div className="px-6 py-16 text-center"><span className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-lime/10 text-xl text-lime">↗</span><p className="font-medium">No payment links yet</p><p className="mt-2 text-sm text-muted">Create a link to start collecting payments.</p><Link to="/create" className="mt-5 inline-flex rounded-xl bg-lime px-4 py-2.5 text-sm font-semibold text-ink">Create your first link</Link></div> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left"><thead><tr className="text-xs uppercase tracking-wider text-muted"><th className="px-6 py-4 font-medium">Description</th><th className="px-4 py-4 font-medium">Amount</th><th className="px-4 py-4 font-medium">Payments</th><th className="px-4 py-4 font-medium">Collected</th><th className="px-6 py-4 text-right font-medium">Share</th></tr></thead><tbody className="divide-y divide-white/5">{links.map((link) => <tr key={link.id} className="transition hover:bg-white/[.025]"><td className="px-6 py-4"><p className="font-medium">{link.description}</p><p className="mt-1 text-xs text-muted">/pay/{link.slug}</p></td><td className="px-4 py-4 text-sm">{money(link.amount)}</td><td className="px-4 py-4 text-sm text-muted">{link.totalPayments}</td><td className="px-4 py-4 text-sm font-medium text-lime">{money(link.totalCollected)}</td><td className="px-6 py-4 text-right"><button type="button" onClick={() => navigator.clipboard.writeText(`${window.location.origin}/pay/${link.slug}`)} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-medium text-muted transition hover:border-lime/50 hover:text-lime">Copy link</button></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}
