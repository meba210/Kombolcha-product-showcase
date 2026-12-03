import { useParams, Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ShoppingCart,
  MessageSquare,
  ArrowLeft,
  Factory,
  Tag,
  Star,
  Send,
} from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../store/authStore';
import { useCartStore } from '../store/cartStore';
import toast from 'react-hot-toast';
import { PageLoader } from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import { useTranslation } from 'react-i18next';

export default function ProductDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { user, isAuthenticated } = useAuthStore();
  const { setCart } = useCartStore();
  const queryClient = useQueryClient();
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`).then((r) => r.data),
  });

  const { data: reviewData } = useQuery({
    queryKey: ['product-reviews', id],
    queryFn: () => api.get(`/products/${id}/reviews`).then((r) => r.data),
    enabled: Boolean(id),
  });

  useEffect(() => {
    if (reviewData?.ownReview) {
      setReviewRating(reviewData.ownReview.rating);
      setReviewComment(reviewData.ownReview.comment ?? '');
    }
  }, [reviewData?.ownReview]);

  const saveReview = useMutation({
    mutationFn: () => api.post(`/products/${id}/reviews`, {
      rating: reviewRating,
      comment: reviewComment,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['product-reviews', id] });
      toast.success(t('reviewSaved'));
    },
    onError: (error: unknown) => {
      const requestError = error as { response?: { data?: { message?: string } } };
      toast.error(requestError.response?.data?.message || t('failedSave'));
    },
  });

  const handleAddToCart = async () => {
    if (!isAuthenticated || user?.role !== 'BUYER') {
      toast.error(t('loginAsBuyer'));
      return;
    }
    try {
      const res = await api.post('/cart/add', {
        product_id: Number(id!),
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

  const navigate = useNavigate();

  // const handleContactSeller = () => {
  //   if (!isAuthenticated) {
  //     toast.error('Please login to contact the seller');
  //     return;
  //   }

  //   const recipient = data?.product?.created_by_admin
  //     ? data.product.admin?.user
  //     : data?.product?.factory?.user;

  //   if (!recipient) {
  //     toast.error('Seller information not available');
  //     return;
  //   }

  //   navigate(
  //     `/messages?to=${recipient.user_id}&product_id=${product.product_id}&product_name=${encodeURIComponent(
  //       product.product_name
  //     )}`
  //   );
  // };

  if (isLoading) return <PageLoader />;
  if (!data?.product)
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <p className="text-slate-500">{t('productNotFound')}</p>
        <Link to="/products" className="btn-primary mt-4 inline-flex">
          {t('backToProducts')}
        </Link>
      </div>
    );

  const { product } = data;

  const handleContactSeller = () => {
    if (!isAuthenticated) {
      toast.error(t('loginToContact'));
      return;
    }

    const recipient = product.created_by_admin
      ? product.admin?.user
      : product.factory?.user;

    if (!recipient) {
      toast.error(t('sellerNotAvailable'));
      return;
    }

    const query = new URLSearchParams();
    query.set('to', String(recipient.user_id));
    query.set('product_id', String(product.product_id));
    query.set('product_name', product.product_name);
    if (product.image) query.set('product_image', product.image);

    navigate(`/messages?${query.toString()}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
        <Link
          to="/products"
          className="hover:text-primary-600 flex items-center gap-1"
        >
          <ArrowLeft size={14} /> Products
        </Link>
        <span>/</span>
        <span className="text-slate-700">{product.product_name}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Image */}
        <div className="aspect-square bg-slate-100 rounded-2xl overflow-hidden">
          {product.image ? (
            <img
              src={product.image}
              alt={product.product_name}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-8xl">📦</span>
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          <div className="flex items-center gap-2 mb-3">
            <span className="badge badge-blue">
              {product.category.category_name}
            </span>
            <StatusBadge status={product.availability_status} />
          </div>

          <h1 className="text-3xl font-bold text-slate-900 mb-2">
            {product.product_name}
          </h1>

          <a href="#product-reviews" className="mb-5 inline-flex items-center gap-2 text-sm text-slate-600 hover:text-primary-700">
            <span className="flex items-center gap-0.5 text-amber-600">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star key={star} size={15} fill={star <= Math.round(reviewData?.summary?.average ?? 0) ? 'currentColor' : 'none'} />
              ))}
            </span>
            <span>{Number(reviewData?.summary?.average ?? 0).toFixed(1)} ({reviewData?.summary?.count ?? 0} {t('reviews')})</span>
          </a>

          {/* <div className="flex items-center gap-2 text-slate-500 mb-6">
            <Factory size={16} />
            <Link
              to={`/factories/${product.factory.factory_id}`}
              className="hover:text-primary-600 font-medium"
            >
              {product.factory.factory_name}
            </Link>
            <span>·</span>
            <span>{product.factory.location}</span>
          </div> */}

          <div className="flex items-center gap-2 text-slate-500 mb-6">
            <Factory size={16} />

            {product.factory ? (
              <>
                <Link
                  to={`/factories/${product.factory.factory_id}`}
                  className="hover:text-primary-600 font-medium"
                >
                  {product.factory.factory_name}
                </Link>

                <span>·</span>

                <span>{product.factory.location}</span>
              </>
            ) : product.admin ? (
              <>
                <span className="font-medium text-slate-700">
                  {product.admin.user?.full_name || 'Admin Seller'}
                </span>

                <span>·</span>

                <span>{t('adminRole')}</span>
              </>
            ) : (
              <span>{t('sellerUnavailable')}</span>
            )}
          </div>
          <div className="text-4xl font-bold text-slate-900 mb-6">
            ETB {Number(product.price).toLocaleString()}
          </div>

          {product.description && (
            <div className="mb-6">
              <h3 className="font-semibold text-slate-800 mb-2">{t('description')}</h3>
              <p className="text-slate-600 leading-relaxed">
                {product.description}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4 mb-8 p-4 bg-slate-50 rounded-xl">
            <div>
              <p className="text-xs text-slate-500 mb-1">{t('stockQuantity')}</p>
              <p className="font-semibold text-slate-800">
                {product.stock_quantity} {t('units')}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 mb-1">{t('category')}</p>
              <p className="font-semibold text-slate-800">
                {product.category.category_name}
              </p>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleAddToCart}
              disabled={product.availability_status !== 'AVAILABLE'}
              className="btn-primary flex-1 flex items-center justify-center gap-2 py-3"
            >
              <ShoppingCart size={18} />
              {t('addToCart')}
            </button>
            <button
              onClick={handleContactSeller}
              className="btn-secondary flex items-center gap-2 px-5 py-3"
            >
              <MessageSquare size={18} />
              {t('contactSeller')}
            </button>
          </div>
        </div>
      </div>

      <section id="product-reviews" className="mt-12 border-t border-slate-200 pt-8">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{t('productReviews')}</h2>
            <p className="mt-1 text-sm text-slate-500">{t('reviewSummary', {
              average: Number(reviewData?.summary?.average ?? 0).toFixed(1),
              count: reviewData?.summary?.count ?? 0,
            })}</p>
          </div>
          <div className="flex items-center gap-1 text-amber-600" aria-label={`${Number(reviewData?.summary?.average ?? 0).toFixed(1)} ${t('stars')}`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <Star key={star} size={20} fill={star <= Math.round(reviewData?.summary?.average ?? 0) ? 'currentColor' : 'none'} />
            ))}
          </div>
        </div>

        {user?.role === 'BUYER' ? (
          <form className="mb-8 rounded-2xl border border-slate-200 bg-white p-5" onSubmit={(event) => {
            event.preventDefault();
            saveReview.mutate();
          }}>
            <h3 className="font-semibold text-slate-900">{reviewData?.ownReview ? t('updateReview') : t('writeReview')}</h3>
            <fieldset className="mt-3">
              <legend className="mb-2 text-sm font-medium text-slate-700">{t('rateExperience')}</legend>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((rating) => (
                  <button key={rating} type="button" onClick={() => setReviewRating(rating)} aria-label={`${rating} ${t('stars')}`} aria-pressed={reviewRating === rating} className="rounded-md p-1 text-amber-600 hover:scale-110 transition-transform">
                    <Star size={28} fill={reviewRating >= rating ? 'currentColor' : 'none'} />
                  </button>
                ))}
              </div>
            </fieldset>
            <label htmlFor="product-review-comment" className="mt-4 mb-2 block text-sm font-medium text-slate-700">{t('shareFeedback')}</label>
            <textarea id="product-review-comment" value={reviewComment} onChange={(event) => setReviewComment(event.target.value)} rows={4} maxLength={1000} placeholder={t('feedbackPlaceholder')} className="input-field w-full resize-y" />
            <button type="submit" disabled={!reviewRating || saveReview.isPending} className="btn-primary mt-4 flex items-center gap-2 disabled:cursor-not-allowed disabled:opacity-50">
              <Send size={15} />{reviewData?.ownReview ? t('updateReview') : t('submitFeedback')}
            </button>
          </form>
        ) : (
          <p className="mb-8 rounded-xl bg-slate-50 p-4 text-sm text-slate-600">{t('signInToReview')}</p>
        )}

        <div className="space-y-4">
          {reviewData?.reviews?.length ? reviewData.reviews.map((review: {
            review_id: number;
            rating: number;
            comment: string | null;
            created_at: string;
            buyer_name: string;
          }) => (
            <article key={review.review_id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-semibold text-slate-900">{review.buyer_name}</p>
                <time className="text-xs text-slate-500" dateTime={review.created_at}>{new Date(review.created_at).toLocaleDateString()}</time>
              </div>
              <div className="mt-2 flex gap-0.5 text-amber-600" aria-label={`${review.rating} ${t('stars')}`}>
                {[1, 2, 3, 4, 5].map((star) => <Star key={star} size={15} fill={star <= review.rating ? 'currentColor' : 'none'} />)}
              </div>
              {review.comment && <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{review.comment}</p>}
            </article>
          )) : (
            <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">{t('noProductReviews')}</p>
          )}
        </div>
      </section>
    </div>
  );
}
