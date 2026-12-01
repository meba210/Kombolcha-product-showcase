import { useQuery } from '@tanstack/react-query';
import { Package, ShoppingCart, TrendingUp, DollarSign } from 'lucide-react';
import api from '../../lib/api';
import { PageLoader } from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { useAuthStore } from '../../store/authStore';
import { useTranslation } from 'react-i18next';
import { DonutChart, HorizontalBarChart, MonthlyBarChart, type ChartDatum } from '../../components/DashboardCharts';

export default function FactoryDashboard() {
  const { t, i18n } = useTranslation();
  const { user } = useAuthStore();

  const { data, isLoading } = useQuery({
    queryKey: ['factory-report'],
    queryFn: () => api.get('/reports/factory').then((r) => r.data),
  });

  if (isLoading) return <PageLoader />;

  const report = data?.report;
  const topProducts = report?.topProducts ?? [];
  const productColors = ['#6366f1', '#06b6d4', '#f59e0b', '#ec4899', '#14b8a6'];
  const unitsSoldData = topProducts.map((item: {
    product_id: number;
    _sum: { quantity: number | null };
    product: { product_name: string };
  }, index: number) => ({
    label: item.product?.product_name ?? t('unknownProduct'),
    value: Number(item._sum.quantity ?? 0),
    color: productColors[index % productColors.length],
  }));
  const salesShareData: ChartDatum[] = topProducts.map((item: {
    product_id: number;
    _sum: { subtotal: number | null };
    product: { product_name: string };
  }, index: number) => ({
    label: item.product?.product_name ?? t('unknownProduct'),
    value: Number(item._sum.subtotal ?? 0),
    color: productColors[index % productColors.length],
  }));
  const remainingSales = Math.max(
    0,
    Number(report?.totalSales ?? 0) - salesShareData.reduce((sum, item) => sum + item.value, 0),
  );
  if (remainingSales > 0) {
    salesShareData.push({
      label: t('otherProducts'),
      value: remainingSales,
      color: '#94a3b8',
    });
  }
  const orderTrend = (report?.orderTrend ?? []).map((item: { month: string; count: number }) => ({
    label: item.month,
    value: item.count,
    color: '#0891b2',
  }));

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-slate-900">{t('factoryDashboard')}</h1>
        <p className="text-slate-500 mt-1">{t('welcomeBackName', { name: user?.full_name?.split(' ')[0] ?? '' })}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[
          { labelKey: 'totalProducts', value: report?.totalProducts || 0, icon: Package, color: 'bg-blue-50 text-blue-600' },
          { labelKey: 'totalSales', value: `${Number(report?.totalSales || 0).toLocaleString()}`, icon: DollarSign, color: 'bg-green-50 text-green-600' },
          { labelKey: 'recentOrders', value: report?.recentOrders?.length || 0, icon: ShoppingCart, color: 'bg-purple-50 text-purple-600' },
          { labelKey: 'topProducts', value: report?.topProducts?.length || 0, icon: TrendingUp, color: 'bg-orange-50 text-orange-600' },
        ].map((stat) => (
          <div key={stat.labelKey} className="card p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-medium text-slate-500">{t(stat.labelKey)}</p>
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${stat.color}`}>
                <stat.icon size={20} />
              </div>
            </div>
            <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="card mb-8 p-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-semibold text-slate-800">{t('orderTrend')}</h2>
            <p className="mt-1 text-xs text-slate-500">{t('lastTwelveMonths')}</p>
          </div>
          <span className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-semibold text-cyan-700">
            {orderTrend.reduce((sum: number, item: { value: number }) => sum + item.value, 0).toLocaleString()} {t('totalOrders').toLowerCase()}
          </span>
        </div>
        <MonthlyBarChart
          data={orderTrend}
          language={i18n.language}
          accentColor="#0891b2"
          orderLabel={(value) => t('orderCount', { count: value })}
          averageLabel={(value) => t('averageOrdersPerMonth', { average: value.toFixed(1) })}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 mb-8 lg:grid-cols-2">
        <div className="card p-6">
          <h2 className="mb-6 font-semibold text-slate-800">{t('unitsSoldByProduct')}</h2>
          <HorizontalBarChart
            data={unitsSoldData}
            formatValue={(value) => t('unitsSold', { count: value })}
            emptyMessage={t('noSalesData')}
          />
        </div>
        <div className="card p-6">
          <h2 className="mb-6 font-semibold text-slate-800">{t('salesByProduct')}</h2>
          <DonutChart
            data={salesShareData}
            totalValue={`ETB ${Number(report?.totalSales ?? 0).toLocaleString()}`}
            totalCaption={t('totalSales')}
            formatValue={(value) => `ETB ${value.toLocaleString()}`}
            emptyMessage={t('noSalesData')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-800 mb-4">{t('recentOrders')}</h2>
          {report?.recentOrders?.length === 0 ? (
            <p className="text-slate-400 text-sm">{t('noOrdersYet')}</p>
          ) : (
            <div className="space-y-3">
              {report?.recentOrders?.map((order: {
                order_id: number;
                order_status: string;
                total_amount: number;
                buyer: { user: { full_name: string } };
              }) => (
                <div key={order.order_id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div>
                    <p className="font-medium text-sm text-slate-800">{t('orderNumber', { id: order.order_id })}</p>
                    <p className="text-xs text-slate-500">{order.buyer.user.full_name}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={order.order_status} />
                    <p className="text-sm font-semibold text-slate-800 mt-1">ETB {Number(order.total_amount).toLocaleString()}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Products */}
        <div className="card p-6">
          <h2 className="font-semibold text-slate-800 mb-4">{t('topProducts')}</h2>
          {report?.topProducts?.length === 0 ? (
            <p className="text-slate-400 text-sm">{t('noSalesData')}</p>
          ) : (
            <div className="space-y-3">
              {report?.topProducts?.map((item: {
                product_id: number;
                _count: { order_item_id: number };
                _sum: { subtotal: number };
                product: { product_name: string };
              }) => (
                <div key={item.product_id} className="flex items-center justify-between py-2 border-b border-slate-50 last:border-0">
                  <div>
                    <p className="font-medium text-sm text-slate-800">{item.product?.product_name}</p>
                    <p className="text-xs text-slate-500">{t('orderCount', { count: item._count.order_item_id })}</p>
                  </div>
                  <p className="text-sm font-semibold text-green-600">ETB {Number(item._sum.subtotal || 0).toLocaleString()}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
