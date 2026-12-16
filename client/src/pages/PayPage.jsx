// client/src/pages/PayPage.jsx
import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import PaymentForm from '../components/PaymentForm';

export default function PayPage() {
  const { slug } = useParams();
  const [link, setLink] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function fetchLink() {
      try {
        const response = await fetch(`/api/links/${slug}`);
        const result = await response.json();

        if (!result.success) {
          setError(result.error || 'Payment link not found.');
          return;
        }

        setLink(result.data);
      } catch {
        setError('Could not load payment link. Please try again.');
      } finally {
        setLoading(false);
      }
    }

    fetchLink();
  }, [slug]);

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-lime/20 border-t-lime" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="grid min-h-screen place-items-center bg-ink px-5 text-center">
        <div className="max-w-sm rounded-2xl border border-white/10 bg-panel p-8"><span className="mx-auto mb-5 grid h-12 w-12 place-items-center rounded-full bg-rose-400/10 text-xl text-rose-200">!</span>
        <h2 className="mb-2 text-xl font-semibold">Payment link unavailable</h2>
        <p className="text-sm leading-6 text-muted">{error}</p></div>
      </div>
    );
  }

  return (
    <div>
      <PaymentForm
        amount={link.amount}
        description={link.description}
        linkSlug={slug}
      />
    </div>
  );
}
