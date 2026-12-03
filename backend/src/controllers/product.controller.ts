import { Response } from 'express';
import axios from 'axios';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middleware/auth.middleware';

const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';
const AI_SEARCH_TOP_N = 100;

const withProductRatings = async <T extends { product_id: number }>(products: T[]) => {
  if (!products.length) return products.map((product) => ({ ...product, review_average: 0, review_count: 0 }));

  const ratings = await prisma.productreview.groupBy({
    by: ['product_id'],
    where: { product_id: { in: products.map((product) => product.product_id) } },
    _avg: { rating: true },
    _count: { _all: true },
  });
  const byProductId = new Map(ratings.map((rating) => [rating.product_id, rating]));

  return products.map((product) => {
    const rating = byProductId.get(product.product_id);
    return {
      ...product,
      review_average: rating?._avg.rating ?? 0,
      review_count: rating?._count._all ?? 0,
    };
  });
};

/**
 * Get all products with optional search/filter.
 */
export const getProducts = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const {
      search,
      category_id,
      min_price,
      max_price,
      availability,
      factory_id,
      page = '1',
      limit = '12',
      admin_id,
    } = req.query;

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const where: Record<string, unknown> = {};

    if (search) {
      where.OR = [
        { product_name: { contains: search as string } },
        { description: { contains: search as string } },
      ];
    }
    if (category_id) where.category_id = parseInt(category_id as string);
    if (factory_id) where.factory_id = parseInt(factory_id as string);
    if (admin_id) where.admin_id = parseInt(admin_id as string);
    if (availability) where.availability_status = availability;
    if (min_price !== undefined || max_price !== undefined) {
      where.price = {
        ...(min_price ? { gte: parseFloat(min_price as string) } : {}),
        ...(max_price ? { lte: parseFloat(max_price as string) } : {}),
      };
    }

    if (typeof search === 'string' && search.trim()) {
      try {
        const aiResponse = await axios.post(
          `${AI_SERVICE_URL}/recommend`,
          {
            // Keep the established request fields so an already-running AI
            // process that predates the query field can serve product search.
            buyer_id: 1,
            search_history: [{ keyword: search.trim(), category: null }],
            query: search.trim(),
            category_filter: category_id ? parseInt(category_id as string) : undefined,
            factory_filter: factory_id ? parseInt(factory_id as string) : undefined,
            min_price: min_price ? parseFloat(min_price as string) : undefined,
            max_price: max_price ? parseFloat(max_price as string) : undefined,
            top_n: AI_SEARCH_TOP_N,
          },
          { timeout: 60000 }
        );
        const rankedIds: number[] = Array.isArray(aiResponse.data.product_ids)
          ? aiResponse.data.product_ids.filter(
              (id: unknown): id is number => Number.isInteger(id) && Number(id) > 0
            )
          : [];

        const exactSearchWhere = { ...where };
        delete exactSearchWhere.OR;
        const matches = rankedIds.length
          ? await prisma.product.findMany({
              where: {
                product_id: { in: rankedIds },
                ...exactSearchWhere,
              },
              include: {
                factory: { select: { factory_name: true, location: true } },
                category: { select: { category_name: true } },
              },
            })
          : [];
        const matchesById = new Map(matches.map((product) => [product.product_id, product]));
        const ordered = rankedIds.flatMap((id) => {
          const product = matchesById.get(id);
          return product ? [product] : [];
        });
        const total = ordered.length;
        const products = await withProductRatings(ordered.slice(skip, skip + take));

        res.json({
          success: true,
          products,
          search_mode: 'ai',
          pagination: {
            total,
            page: parseInt(page as string),
            limit: take,
            totalPages: Math.ceil(total / take),
          },
        });
        return;
      } catch (aiError) {
        console.error('AI product search failed:', aiError);
        res.status(503).json({
          success: false,
          message: 'AI search is unavailable. Start the AI service and try again.',
        });
        return;
      }
    }

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take,
        include: {
          factory: { select: { factory_name: true, location: true } },
          category: { select: { category_name: true } },
        },
        orderBy: { created_at: 'desc' },
      }),
      prisma.product.count({ where }),
    ]);

    const productsWithRatings = await withProductRatings(products);

    res.json({
      success: true,
      products: productsWithRatings,
      pagination: {
        total,
        page: parseInt(page as string),
        limit: take,
        totalPages: Math.ceil(total / take),
      },
    });
  } catch (error) {
    console.error('GetProducts error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to fetch products' });
  }
};

/**
 * Get single product by ID.
 */
export const getProductById = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
      include: {
        factory: {
          include: {
            user: {
              select: { full_name: true, email: true, phone_number: true,user_id: true},
            },
          },
        },
        admin: {
          include: {
            user: {
              select: {
                user_id: true,
                full_name: true,
                email: true,
                phone_number: true,
              },
            },
          },
        },
        category: true,
      },
    });

    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    // Log search/view history if buyer is authenticated
    if (req.user?.role === 'BUYER') {
      const buyer = await prisma.buyer.findUnique({
        where: { user_id: req.user.user_id },
      });
      if (buyer) {
        await prisma.searchhistory.create({
          data: {
            buyer_id: buyer.buyer_id,
            search_keyword: product.product_name,
            viewed_category: product.category.category_name,
          },
        });
      }
    }

    res.json({ success: true, product });
  } catch (error) {
    console.error('GetProductById error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to fetch product' });
  }
};

/**
 * Create a new product (Factory or Admin).
 */
export const createProduct = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const {
      product_name,
      description,
      price,
      stock_quantity,
      category_id,
      availability_status,
    } = req.body;
    const file = req.file as Express.Multer.File & {
      secure_url?: string;
      url?: string;
      path?: string;
      filename?: string;
    };
    const image = req.file
      ? file.secure_url || file.url || file.path || `/uploads/${file.filename}`
      : null;

    let factory_id: number | null = null;

    if (req.user!.role === 'FACTORY') {
      const factory = await prisma.factory.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!factory) {
        res
          .status(404)
          .json({ success: false, message: 'Factory profile not found' });
        return;
      }
      if (factory.approval_status !== 'APPROVED') {
        res
          .status(403)
          .json({ success: false, message: 'Factory not yet approved' });
        return;
      }
      factory_id = factory.factory_id;
    } else if (req.user!.role === 'ADMIN') {
      // Factory is optional for admin
      factory_id = req.body.factory_id ? parseInt(req.body.factory_id) : null;
    }

    const admin =
      req.user!.role === 'ADMIN'
        ? await prisma.admin.findUnique({
            where: { user_id: req.user!.user_id },
          })
        : null;

    const factory =
      req.user!.role === 'FACTORY'
        ? await prisma.factory.findUnique({
            where: { user_id: req.user!.user_id },
          })
        : null;

    const product = await prisma.product.create({
      data: {
        product_name,
        description,
        price: parseFloat(price),
        stock_quantity: parseInt(stock_quantity) || 0,
        category_id: parseInt(category_id),
        factory_id: factory?.factory_id || undefined,
        availability_status: availability_status || 'AVAILABLE',
        created_by_admin: req.user!.role === 'ADMIN',
        admin_id: admin?.admin_id || undefined,
        image,
      },
      include: {
        factory: { select: { factory_name: true } },
        category: { select: { category_name: true } },
      },
    });

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      product,
    });
  } catch (error) {
    console.error('CreateProduct error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to create product' });
  }
};

/**
 * Update a product.
 */
export const updateProduct = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;
    const {
      product_name,
      description,
      price,
      stock_quantity,
      category_id,
      availability_status,
    } = req.body;

    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
      select: {
        product_id: true,
        factory_id: true,
        category_id: true,
        product_name: true,
        description: true,
        price: true,
        stock_quantity: true,
        availability_status: true,
        image: true,
        admin_id: true,
      },
    });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (req.user!.role === 'FACTORY') {
      const factory = await prisma.factory.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!factory || factory.factory_id !== product.factory_id) {
        res.status(403).json({
          success: false,
          message: 'Not authorized to update this product',
        });
        return;
      }
    }

    if (req.user!.role === 'ADMIN') {
      const admin = await prisma.admin.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!admin || product.admin_id !== admin.admin_id) {
        res.status(403).json({
          success: false,
          message: 'Not authorized to update this product',
        });
        return;
      }
    }

    const file = req.file as Express.Multer.File & {
      secure_url?: string;
      url?: string;
      path?: string;
      filename?: string;
    };
    const image = req.file
      ? file.secure_url || file.url || file.path || `/uploads/${file.filename}`
      : product.image;

    const updated = await prisma.product.update({
      where: { product_id: parseInt(id) },
      data: {
        product_name: product_name || product.product_name,
        description: description ?? product.description,
        price: price ? parseFloat(price) : product.price,
        stock_quantity:
          stock_quantity !== undefined
            ? parseInt(stock_quantity)
            : product.stock_quantity,
        category_id: category_id ? parseInt(category_id) : product.category_id,
        availability_status: availability_status || product.availability_status,
        image,
      },
      include: {
        factory: { select: { factory_name: true } },
        category: { select: { category_name: true } },
      },
    });

    res.json({
      success: true,
      message: 'Product updated successfully',
      product: updated,
    });
  } catch (error) {
    console.error('UpdateProduct error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to update product' });
  }
};

/**
 * Delete a product.
 */
export const deleteProduct = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    const { id } = req.params;

    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
      select: {
        product_id: true,
        factory_id: true,
        category_id: true,
        product_name: true,
        description: true,
        price: true,
        stock_quantity: true,
        availability_status: true,
        image: true,
        admin_id: true,
      },
    });
    if (!product) {
      res.status(404).json({ success: false, message: 'Product not found' });
      return;
    }

    if (req.user!.role === 'FACTORY') {
      const factory = await prisma.factory.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!factory || factory.factory_id !== product.factory_id) {
        res.status(403).json({
          success: false,
          message: 'Not authorized to delete this product',
        });
        return;
      }
    }

    if (req.user!.role === 'ADMIN') {
      const admin = await prisma.admin.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!admin || product.admin_id !== admin.admin_id) {
        res.status(403).json({
          success: false,
          message: 'Not authorized to delete this product',
        });
        return;
      }
    }

    await prisma.product.delete({ where: { product_id: parseInt(id) } });
    res.json({ success: true, message: 'Product deleted successfully' });
  } catch (error) {
    console.error('DeleteProduct error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to delete product' });
  }
};

/**
 * Get products by factory.
 */
export const getFactoryProducts = async (
  req: AuthRequest,
  res: Response
): Promise<void> => {
  try {
    let factory_id: number;

    if (req.user!.role === 'FACTORY') {
      const factory = await prisma.factory.findUnique({
        where: { user_id: req.user!.user_id },
      });
      if (!factory) {
        res.status(404).json({ success: false, message: 'Factory not found' });
        return;
      }
      factory_id = factory.factory_id;
    } else {
      factory_id = parseInt(req.params.factory_id);
    }

    const products = await prisma.product.findMany({
      where: { factory_id },
      include: { category: true },
      orderBy: { created_at: 'desc' },
    });

    res.json({ success: true, products });
  } catch (error) {
    console.error('GetFactoryProducts error:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to fetch factory products' });
  }
};
