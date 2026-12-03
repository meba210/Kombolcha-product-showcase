import { Link } from 'react-router-dom';
import { ShoppingCart, Eye, Star } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import { useQueryClient } from '@tanstack/react-query';
import api from '../lib/api';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { useTranslation } from 'react-i18next';

export interface Product {
  product_id: number;
  product_name: string;
  description: string | null;
  price: number;
  stock_quantity: number;
  availability_status: 'AVAILABLE' | 'OUT_OF_STOCK' | 'DISCONTINUED';
  image: string | null;
  factory: { factory_name: string; location?: string };
  category: { category_name: string };
  review_average?: number;
  review_count?: number;
}

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const { t } = useTranslation();
  const { user, isAuthenticated } = useAuthStore();
  const { setCart } = useCartStore();
  const queryClient = useQueryClient();

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (!isAuthenticated || user?.role !== 'BUYER') {
      toast.error(t('loginAsBuyer'));
      return;
    }
    try {
      const res = await api.post('/cart/add', {
        product_id: Number(product.product_id),
        quantity: Number(1),
      });
      setCart(res.data.cart);
      queryClient.setQueryData(['cart'], res.data);
      toast.success(t('addedToCart'));
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || t('failedAddToCart'));
    }
  };

  const isAvailable = product.availability_status === 'AVAILABLE';

  return (
    <Link
      to={`/products/${product.product_id}`}
      className="card group hover:shadow-md transition-shadow duration-200"
    >
      {/* Image */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        {product.image ? (
          <img
            src={product.image}
            alt={product.product_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <div className="text-slate-300 text-center">
              <div className="w-16 h-16 mx-auto mb-2 bg-slate-200 rounded-full flex items-center justify-center">
                <span className="text-2xl">📦</span>
              </div>
              <p className="text-xs text-slate-400">{t('noImage')}</p>
            </div>
          </div>
        )}
        {/* Availability badge */}
        <div className="absolute top-2 right-2">
          <span
            className={clsx(
              'badge text-xs',
              isAvailable ? 'badge-green' : 'badge-red'
            )}
          >
            {t(isAvailable ? 'inStock' : 'outOfStock')}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <p className="text-xs text-primary-600 font-medium mb-1">
          {product.category.category_name}
        </p>
        <h3 className="font-semibold text-slate-900 text-sm leading-tight mb-1 line-clamp-2">
          {product.product_name}
        </h3>
        <p className="text-xs text-slate-500 mb-3 truncate">
          {product.factory?.factory_name || t('noFactory')}
        </p>

        <div className="mb-3 flex items-center gap-2" aria-label={product.review_count ? `${Number(product.review_average ?? 0).toFixed(1)} ${t('stars')}, ${product.review_count} ${t('reviews')}` : t('noReviewsYet')}>
          <span className="flex items-center gap-0.5 text-amber-500" aria-hidden="true">
            {[1, 2, 3, 4, 5].map((star) => (
              <Star
                key={star}
                size={14}
                fill={star <= Math.round(product.review_average ?? 0) ? 'currentColor' : 'none'}
              />
            ))}
          </span>
          {product.review_count ? (
            <span className="text-xs text-slate-600">
              {Number(product.review_average ?? 0).toFixed(1)} <span className="text-slate-400">({product.review_count})</span>
            </span>
          ) : (
            <span className="text-xs text-slate-400">{t('noReviewsYet')}</span>
          )}
        </div>

        <div className="flex items-center justify-between">
          <span className="text-lg font-bold text-slate-900">
            ETB {Number(product.price).toLocaleString()}
          </span>
          <div className="flex gap-1.5">
            <button
              onClick={handleAddToCart}
              disabled={!isAvailable}
              className={clsx(
                'p-2 rounded-lg transition-colors',
                isAvailable
                  ? 'bg-primary-50 text-primary-600 hover:bg-primary-100'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              )}
              title={t('addToCart')}
            >
              <ShoppingCart size={16} />
            </button>
            <div className="p-2 rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100 transition-colors">
              <Eye size={16} />
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
