import { useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, Download } from 'lucide-react';
import api from '../../lib/api';
import { PageLoader } from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useTranslation } from 'react-i18next';

export default function OrderDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();

  const { data, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.get(`/orders/${id}`).then((r) => r.data),
  });

  useEffect(() => {
    const clearPrintState = () =>
      document.body.classList.remove('printing-receipt');
    window.addEventListener('afterprint', clearPrintState);
    return () => {
      window.removeEventListener('afterprint', clearPrintState);
      clearPrintState();
    };
  }, []);

  if (isLoading) return <PageLoader />;
  if (!data?.order)
    return (
      <div className="text-center py-16 text-slate-500">
        {t('orderNotFound')}
      </div>
    );

  const { order } = data;
  const deliveries = order.orderdelivery ?? [];
  const receiptAvailable =
    order.payment?.payment_status === 'COMPLETED' &&
    Boolean(order.payment?.verified_at && order.payment?.transaction_reference);
  const printReceipt = () => {
    document.body.classList.add('printing-receipt');
    window.print();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <Link
        to="/orders"
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-primary-600 mb-6"
      >
        <ArrowLeft size={14} /> {t('backToOrders')}
      </Link>

      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-slate-900">
          {t('orderNumber', { id: order.order_id })}
        </h1>
        <StatusBadge status={order.order_status} />
      </div>

      {receiptAvailable && (
        <section
          id="receipt"
          className="payment-receipt card p-6 sm:p-8 mb-6 border-amber-200"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-100 pb-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-amber-800">
                {t('paymentReceipt')}
              </p>
              <h2 className="mt-2 text-2xl font-bold text-slate-900">
                {t('paymentSuccessful')}
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {t('orderNumber', { id: order.order_id })}
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-sm font-medium text-green-800">
              <CheckCircle2 size={17} />
              {t('verifiedPayment')}
            </div>
            <button
              type="button"
              onClick={printReceipt}
              className="receipt-print-button btn-secondary inline-flex items-center gap-2"
            >
              <Download size={16} />
              {t('downloadReceiptPdf')}
            </button>
          </div>

          <div className="grid gap-x-8 gap-y-5 pt-5 sm:grid-cols-2">
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t('buyerName')}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {order.buyer?.user?.full_name || '—'}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t('amount')}
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {order.payment.currency || 'ETB'}{' '}
                {Number(order.payment.amount).toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t('method')}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {order.payment.payment_method}
              </p>
            </div>
            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t('date')}
              </p>
              <p className="mt-1 font-medium text-slate-900">
                {new Date(
                  order.payment.verified_at || order.payment.payment_date
                ).toLocaleString()}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-xs uppercase tracking-wide text-slate-500">
                {t('chapaReference')}
              </p>
              <p className="mt-1 break-all font-mono text-sm font-medium text-slate-900">
                {order.payment.chapa_reference ||
                  order.payment.transaction_reference}
              </p>
            </div>
            {order.payment.chapa_transaction_id && (
              <div className="sm:col-span-2">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  {t('chapaTransactionId')}
                </p>
                <p className="mt-1 break-all font-mono text-sm font-medium text-slate-900">
                  {order.payment.chapa_transaction_id}
                </p>
              </div>
            )}
          </div>
          <p className="mt-6 border-t border-amber-100 pt-4 text-xs text-slate-500">
            {t('receiptVerifiedNotice')}
          </p>
        </section>
      )}

      {/* Order Items */}
      <div className="card p-6 mb-6">
        <h2 className="font-semibold text-slate-800 mb-4">{t('items')}</h2>
        <div className="space-y-4">
          {order.orderitem.map(
            (item: {
              order_item_id: number;
              quantity: number;
              price: number;
              subtotal: number;
              product: {
                product_name: string;
                image: string | null;
                factory: { factory_name: string } | null;
              };
            }) => (
              <div key={item.order_item_id} className="flex items-center gap-4">
                <div className="w-14 h-14 bg-slate-100 rounded-lg overflow-hidden flex-shrink-0">
                  {item.product.image ? (
                    <img
                      src={item.product.image}
                      alt={item.product.product_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xl">
                      📦
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <p className="font-medium text-slate-800">
                    {item.product.product_name}
                  </p>

                  <p className="text-sm text-slate-500">
                    {item.product.factory?.factory_name || t('platformProduct')}
                  </p>

                  <p className="text-sm text-slate-500">
                    {t('qty')}: {item.quantity} × ETB{' '}
                    {Number(item.price).toLocaleString()}
                  </p>
                </div>

                <p className="font-semibold text-slate-900">
                  ETB {Number(item.subtotal).toLocaleString()}
                </p>
              </div>
            )
          )}
        </div>
        <div className="border-t border-slate-100 mt-4 pt-4 flex justify-between font-bold text-slate-900">
          <span>{t('total')}</span>
          <span>ETB {Number(order.total_amount).toLocaleString()}</span>
        </div>
      </div>

      {deliveries.length > 0 && (
        <div className="card p-6 mb-6">
          <h2 className="font-semibold text-slate-800 mb-4">
            {t('deliveryTracking')}
          </h2>
          <div className="space-y-4">
            {deliveries.map(
              (delivery: {
                order_delivery_id: number;
                seller_name: string;
                provider_type: string;
                town: string;
                address: string;
                delivery_fee: number;
                tracking_code: string;
                status: string;
                driver: {
                  full_name: string;
                  phone_number: string | null;
                } | null;
              }) => (
                <div
                  key={delivery.order_delivery_id}
                  className="border-b border-slate-100 last:border-0 pb-4 last:pb-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-medium text-slate-800">
                      {delivery.seller_name}
                    </p>
                    <StatusBadge status={delivery.status} />
                  </div>
                  <p className="text-sm text-slate-500 mt-1">
                    {t(
                      delivery.provider_type === 'FACTORY'
                        ? 'factoryDelivery'
                        : 'platformDelivery'
                    )}{' '}
                    · {delivery.town} · ETB{' '}
                    {Number(delivery.delivery_fee).toLocaleString()}
                  </p>
                  <p className="text-sm text-slate-600 mt-1">
                    {delivery.address}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {t('trackingCode')}: {delivery.tracking_code}
                  </p>
                  {delivery.driver && (
                    <p className="text-sm text-slate-500 mt-1">
                      {delivery.driver.full_name} ·{' '}
                      {delivery.driver.phone_number}
                    </p>
                  )}
                </div>
              )
            )}
          </div>
        </div>
      )}

      {/* Payment Info */}
      {order.payment && (
        <div className="card p-6">
          <h2 className="font-semibold text-slate-800 mb-4">{t('payment')}</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-slate-500">{t('status')}</p>
              <StatusBadge
                status={order.payment.payment_status}
                className="mt-1"
              />
            </div>
            <div>
              <p className="text-slate-500">{t('method')}</p>
              <p className="font-medium text-slate-800 mt-1">
                {order.payment.payment_method}
              </p>
            </div>
            <div>
              <p className="text-slate-500">{t('amount')}</p>
              <p className="font-medium text-slate-800 mt-1">
                ETB {Number(order.payment.amount).toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-slate-500">{t('date')}</p>
              <p className="font-medium text-slate-800 mt-1">
                {new Date(order.payment.payment_date).toLocaleDateString()}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
