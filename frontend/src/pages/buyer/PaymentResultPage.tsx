import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, XCircle } from 'lucide-react';
import api from '../../lib/api';
import { PageLoader } from '../../components/LoadingSpinner';
import { useCartStore } from '../../store/cartStore';
import { useTranslation } from 'react-i18next';

export default function PaymentResultPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [state, setState] = useState<'loading' | 'success' | 'pending' | 'error'>('loading');
  const [orderId, setOrderId] = useState<number>();
  const txRef = params.get('tx_ref');
  const { clearCart } = useCartStore();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!txRef) { setState('error'); return; }

    let cancelled = false;
    const verify = async (attempt = 0): Promise<void> => {
      if (cancelled) return;
      try {
        const { data } = await api.get(
          `/payments/verify/${encodeURIComponent(txRef)}`
        );
        if (data.success && data.order_id) {
          clearCart();
          queryClient.removeQueries({ queryKey: ['cart'], exact: true });
          setOrderId(data.order_id);
          setState('success');
        } else if (attempt < 6) {
          window.setTimeout(() => void verify(attempt + 1), 1500);
        } else {
          setState('pending');
        }
      } catch {
        if (attempt < 6) {
          window.setTimeout(() => void verify(attempt + 1), 1500);
        } else {
          setState('error');
        }
      }
    };

    void verify();
    return () => { cancelled = true; };
  }, [clearCart, queryClient, txRef]);

  if (state === 'loading') return <PageLoader />;
  const successful = state === 'success';
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      {successful ? <CheckCircle2 className="mx-auto mb-4 text-green-600" size={52} /> : <XCircle className="mx-auto mb-4 text-amber-500" size={52} />}
      <h1 className="text-2xl font-bold text-slate-900">{successful ? t('paymentSuccessful') : state === 'pending' ? t('paymentPending') : t('paymentFailed')}</h1>
      <p className="mt-3 text-slate-600">{successful ? t('orderConfirmed') : t('cartNotTurned')}</p>
      <Link to={successful ? `/orders/${orderId}#receipt` : '/checkout'} className="btn-primary inline-flex mt-7">{successful ? t('viewReceipt') : t('returnToCheckout')}</Link>
    </div>
  );
}
