import { useEffect } from 'react';
import { useNotifications } from '../context/useNotifications';

const TOAST_MS = 5000;

export default function ToastNotification() {
  const { toast, dismissToast } = useNotifications();

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(dismissToast, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast, dismissToast]);

  if (!toast) return null;

  const failed = toast.type === 'payment_failed';

  return (
    <div role="status" className="fixed bottom-6 right-6 z-30 flex w-[min(360px,calc(100vw-48px))] items-start gap-3 rounded-2xl border border-white/10 bg-panel p-4 shadow-2xl shadow-black/30">
      <span className={`mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-xl ${failed ? 'bg-rose-400/10 text-rose-200' : 'bg-lime/10 text-lime'}`}>
        {failed ? '!' : '✓'}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{toast.title}</p>
        <p className="mt-0.5 break-words text-xs text-muted">{toast.message}</p>
      </div>
      <button type="button" onClick={dismissToast} aria-label="Dismiss notification" className="text-lg leading-none text-muted transition hover:text-white">×</button>
    </div>
  );
}
