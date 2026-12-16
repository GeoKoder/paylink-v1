import { useState } from 'react';

export default function PaymentForm({ amount, description, linkSlug }) {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      const digits = phoneNumber.replace(/\D/g, '');
      const normalizedPhone = digits.startsWith('254') ? digits : digits.startsWith('0') ? `254${digits.slice(1)}` : `254${digits}`;
      const response = await fetch('/api/mpesa/stkpush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: normalizedPhone,
          amount,
          accountReference: linkSlug,
          transactionDesc: description,
          linkSlug,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'We could not start your payment. Please try again.');
      }

      setMessage('Payment prompt sent. Check your phone and enter your M‑Pesa PIN to approve.');
      for (let attempt = 0; attempt < 20; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const statusResponse = await fetch(`/api/payments/${result.data.paymentId}`);
        const statusResult = await statusResponse.json();
        if (!statusResponse.ok || !statusResult.success) continue;
        if (statusResult.data.status === 'completed') {
          setMessage(`Payment confirmed${statusResult.data.mpesaReceiptNumber ? ` · Receipt ${statusResult.data.mpesaReceiptNumber}` : ''}.`);
          return;
        }
        if (statusResult.data.status === 'failed') {
          setError(statusResult.data.resultDesc || 'The payment was not completed. You can try again.');
          setMessage('');
          return;
        }
      }
      setMessage('Your payment prompt was sent. It is still processing; this page will not mark it paid until M‑Pesa confirms it.');
    } catch (requestError) {
      setError(requestError.message || 'Could not connect to the payment service. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-ink px-4 py-8 text-white sm:grid sm:place-items-center sm:py-12">
      <div className="w-full max-w-md overflow-hidden rounded-[28px] border border-white/10 bg-panel shadow-2xl shadow-black/30">
        <div className="border-b border-white/5 px-6 pb-6 pt-6 sm:px-8">
          <div className="mb-8 flex items-center justify-between">
            <a href="/" className="flex items-center gap-2.5 text-sm font-semibold"><span className="grid h-8 w-8 place-items-center rounded-xl bg-lime text-ink">✳</span>Pay<span className="-ml-2 text-lime">Link</span></a>
            <span className="rounded-full border border-lime/20 bg-lime/10 px-3 py-1.5 text-xs font-medium text-lime">Secure checkout</span>
          </div>
          <p className="mb-2 text-sm text-muted">Payment request</p>
          <h1 className="text-xl font-semibold tracking-tight">{description}</h1>
          <p className="mt-5 text-xs font-medium uppercase tracking-[.16em] text-muted">Amount due</p>
          <p className="mt-1 text-4xl font-semibold tracking-tight">{Number(amount).toLocaleString('en-KE')} <span className="text-lg font-medium text-muted">KES</span></p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 px-6 py-6 sm:px-8">
          <div>
            <label htmlFor="phoneNumber" className="mb-2 block text-sm font-medium">M‑Pesa phone number</label>
            <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#10151e] px-4 focus-within:border-lime/70 focus-within:ring-2 focus-within:ring-lime/15">
              <span className="border-r border-white/10 py-3.5 pr-3 text-sm text-muted">+254</span>
              <input id="phoneNumber" type="tel" inputMode="tel" autoComplete="tel-national" value={phoneNumber} onChange={(event) => setPhoneNumber(event.target.value)} placeholder="712 345 678" className="min-w-0 flex-1 bg-transparent py-3.5 text-white outline-none placeholder:text-slate-600" required pattern="(?:\+?254|0)?[17][0-9\s-]{8,12}" title="Enter a valid Kenyan mobile number" />
            </div>
            <p className="mt-2 text-xs leading-5 text-muted">We’ll send an M‑Pesa prompt to this number. Enter your PIN on your phone to complete payment.</p>
          </div>

          {error && <p role="alert" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">{error}</p>}
          {message && <p role="status" className="rounded-xl border border-lime/20 bg-lime/10 px-4 py-3 text-sm leading-5 text-lime">{message}</p>}

          <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-lime px-4 py-3.5 font-semibold text-ink transition hover:bg-lime-dark disabled:cursor-wait disabled:opacity-60">
            {loading ? 'Sending request…' : `Pay ${Number(amount).toLocaleString('en-KE')} KES`}
            {!loading && <span aria-hidden="true">↗</span>}
          </button>
          <p className="text-center text-xs text-muted">Your payment is processed securely through M‑Pesa.</p>
        </form>
      </div>
    </div>
  );
}
