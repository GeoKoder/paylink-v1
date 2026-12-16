// client/src/pages/CreateLink.jsx
import { useState } from 'react';

const inputClass = 'w-full rounded-xl border border-white/10 bg-[#10151e] px-4 py-3 text-white outline-none transition placeholder:text-slate-600 focus:border-lime/70 focus:ring-2 focus:ring-lime/15';

export default function CreateLink() {
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [slug, setSlug] = useState('');
  const [createdLink, setCreatedLink] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: parseInt(amount, 10), description, slug: slug || undefined }),
      });

      const result = await response.json();

      if (!result.success) {
        setError(result.error);
        return;
      }

      setCreatedLink(result.data);
    } catch {
      setError('Failed to create payment link. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  function getFullUrl() {
    return `${window.location.origin}/pay/${createdLink.slug}`;
  }

  function copyToClipboard() {
    navigator.clipboard.writeText(getFullUrl());
  }

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-7"><p className="mb-2 text-sm text-muted">Get paid simply</p><h1 className="text-3xl font-semibold tracking-tight">Create a payment link</h1><p className="mt-2 text-sm text-muted">Set an amount and description, then share your secure checkout.</p></div>

      {createdLink ? (
        <div className="rounded-2xl border border-white/5 bg-panel p-6 sm:p-8">
          <h2 className="mb-4 text-lg font-semibold text-lime">
            Payment link created
          </h2>
          <div className="mb-4 rounded-xl border border-white/5 bg-[#10151e] p-4">
            <p className="mb-1 text-sm text-muted">Share this link:</p>
            <p className="break-all font-mono text-sm text-white">{getFullUrl()}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={copyToClipboard}
              className="flex-1 rounded-xl bg-lime py-3 font-medium text-ink transition hover:bg-lime-dark"
            >
              Copy Link
            </button>
            <button
              onClick={() => {
                setCreatedLink(null);
                setAmount('');
                setDescription('');
                setSlug('');
              }}
              className="flex-1 rounded-xl border border-white/10 py-3 font-medium text-white transition hover:bg-white/5"
            >
              Create Another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-white/5 bg-panel p-6 sm:p-8">
          <div>
            <label htmlFor="amount" className="mb-2 block text-sm font-medium text-white">
              Amount (KES)
            </label>
            <input
              id="amount"
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1500"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="description" className="mb-2 block text-sm font-medium text-white">
              Description
            </label>
            <input
              id="description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Invoice #1042 - Web design"
              className={inputClass}
              required
            />
          </div>

          <div>
            <label htmlFor="slug" className="mb-2 block text-sm font-medium text-white">
              Custom Link (optional)
            </label>
            <div className="flex items-center">
              <span className="mr-2 text-sm text-muted">/pay/</span>
              <input
                id="slug"
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="logo-design"
                className={inputClass}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              Leave blank for a random link. Letters, numbers, and dashes only.
            </p>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-lime py-3.5 font-semibold text-ink transition hover:bg-lime-dark disabled:cursor-wait disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Payment Link'}
          </button>
        </form>
      )}
    </div>
  );
}
