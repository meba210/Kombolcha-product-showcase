import { Response } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';

const parseProductId = (value: string): number | null => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

export const getProductReviews = async (req: AuthRequest, res: Response): Promise<void> => {
  const productId = parseProductId(req.params.id);
  if (!productId) {
    res.status(400).json({ success: false, message: 'Invalid product ID' });
    return;
  }

  try {
    const [product, summary, reviews, buyer] = await Promise.all([
      prisma.product.findUnique({ where: { product_id: productId }, select: { product_id: true } }),
      prisma.productreview.aggregate({
        where: { product_id: productId },
        _avg: { rating: true },
        _count: { review_id: true },
      }),
      prisma.productreview.findMany({
        where: { product_id: productId },
        include: { buyer: { include: { user: { select: { full_name: true } } } } },
        orderBy: { created_at: 'desc' },
      }),
      req.user?.role === 'BUYER'
        ? prisma.buyer.findUnique({ where: { user_id: req.user.user_id }, select: { buyer_id: true } })
        : Promise.resolve(null),
    ]);

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    const ownReviewRecord = buyer
      ? reviews.find((review) => review.buyer_id === buyer.buyer_id) ?? null
      : null;
    const ownReview = ownReviewRecord
      ? {
          review_id: ownReviewRecord.review_id,
          rating: ownReviewRecord.rating,
          comment: ownReviewRecord.comment,
        }
      : null;
    res.json({
      success: true,
      summary: { average: summary._avg.rating ?? 0, count: summary._count.review_id },
      ownReview,
      reviews: reviews.map((review) => ({
        review_id: review.review_id,
        rating: review.rating,
        comment: review.comment,
        created_at: review.created_at,
        buyer_name: review.buyer.user.full_name,
      })),
    });
  } catch (error) {
    console.error('GetProductReviews error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch product reviews' });
  }
};

export const saveProductReview = async (req: AuthRequest, res: Response): Promise<void> => {
  const productId = parseProductId(req.params.id);
  const rating = Number(req.body.rating);
  const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';

  if (!productId) {
    res.status(400).json({ success: false, message: 'Invalid product ID' });
    return;
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    return;
  }
  if (comment.length > 1000) {
    res.status(400).json({ success: false, message: 'Feedback must be 1000 characters or fewer' });
    return;
  }

  try {
    const [product, buyer] = await Promise.all([
      prisma.product.findUnique({ where: { product_id: productId }, select: { product_id: true } }),
      prisma.buyer.findUnique({ where: { user_id: req.user!.user_id }, select: { buyer_id: true } }),
    ]);
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }
    if (!buyer) {
      res.status(403).json({ success: false, message: 'Buyer profile not found' });
      return;
    }

    const review = await prisma.productreview.upsert({
      where: { product_id_buyer_id: { product_id: productId, buyer_id: buyer.buyer_id } },
      create: { product_id: productId, buyer_id: buyer.buyer_id, rating, comment: comment || null },
      update: { rating, comment: comment || null },
    });
    res.json({ success: true, message: 'Product review saved', review });
  } catch (error) {
    console.error('SaveProductReview error:', error);
    res.status(500).json({ success: false, message: 'Failed to save product review' });
  }
};
