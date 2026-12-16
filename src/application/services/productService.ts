import { ProductRepository } from '../../infrastructure/repositories/productRepository';
import { CategoryRepository } from '../../infrastructure/repositories/categoryRepository';
import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { Product, Category } from '../../shared/types/models.types';
import { CreateProductInput, UpdateProductInput } from '../../shared/types/ipc.types';
import { ProductSchema } from '../../shared/validation/schemas';

export class ProductService {
  constructor(
    private productRepo: ProductRepository,
    private categoryRepo: CategoryRepository,
    private auditLogRepo: AuditLogRepository
  ) {}

  search(query: string, limit = 20): Product[] {
    if (!query || query.trim().length === 0) {
      return this.productRepo.getAll({ activeOnly: true }).slice(0, limit);
    }
    return this.productRepo.search(query, limit);
  }

  findByBarcode(barcode: string): Product | null {
    if (!barcode || barcode.trim().length === 0) return null;
    return this.productRepo.findByBarcode(barcode.trim());
  }

  getById(id: number): Product | null {
    return this.productRepo.getById(id);
  }

  getAll(options?: { category_id?: number; activeOnly?: boolean; search?: string }): Product[] {
    return this.productRepo.getAll(options);
  }

  create(input: CreateProductInput, userId?: number): { success: boolean; product?: Product; error?: string } {
    try {
      const validation = ProductSchema.safeParse(input);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.errors.map((e) => e.message).join('\n'),
        };
      }

      // Check unique SKU
      const existingSku = this.productRepo.getBySku(input.sku);
      if (existingSku) {
        return { success: false, error: 'رمز المنتج (SKU) مستخدم مسبقاً / SKU already exists' };
      }

      // Check unique Barcodes
      if (input.barcodes) {
        for (const bc of input.barcodes) {
          if (bc.barcode.trim()) {
            const existingBc = this.productRepo.findByBarcode(bc.barcode);
            if (existingBc) {
              return { success: false, error: `الباركود [${bc.barcode}] مستخدم مسبقاً للمنتج [${existingBc.name_ar}] / Barcode [${bc.barcode}] is already used by product [${existingBc.name_ar}]` };
            }
          }
        }
      }

      const product = this.productRepo.create(input);

      this.auditLogRepo.log({
        userId,
        action: 'PRODUCT_CREATED',
        entityType: 'PRODUCT',
        entityId: product.id,
        newValue: JSON.stringify({ sku: product.sku, name_ar: product.name_ar, price: product.selling_price }),
      });

      return { success: true, product };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل إضافة المنتج / Failed to create the product' };
    }
  }

  update(input: UpdateProductInput, userId?: number): { success: boolean; product?: Product; error?: string } {
    try {
      const validation = ProductSchema.safeParse(input);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.errors.map((e) => e.message).join('\n'),
        };
      }

      const oldProduct = this.productRepo.getById(input.id);
      if (!oldProduct) {
        return { success: false, error: 'المنتج غير موجود / Product not found' };
      }

      // If SKU changed, check uniqueness
      if (oldProduct.sku !== input.sku) {
        const existingSku = this.productRepo.getBySku(input.sku);
        if (existingSku && existingSku.id !== input.id) {
          return { success: false, error: 'رمز المنتج (SKU) مستخدم مسبقاً / SKU already exists' };
        }
      }

      // Check barcodes uniqueness
      if (input.barcodes) {
        for (const bc of input.barcodes) {
          if (bc.barcode.trim()) {
            const existingBc = this.productRepo.findByBarcode(bc.barcode);
            if (existingBc && existingBc.id !== input.id) {
              return { success: false, error: `الباركود [${bc.barcode}] مستخدم مسبقاً للمنتج [${existingBc.name_ar}] / Barcode [${bc.barcode}] is already used by product [${existingBc.name_ar}]` };
            }
          }
        }
      }

      const updated = this.productRepo.update(input);

      this.auditLogRepo.log({
        userId,
        action: 'PRODUCT_UPDATED',
        entityType: 'PRODUCT',
        entityId: updated.id,
        oldValue: JSON.stringify({ price: oldProduct.selling_price, active: oldProduct.active }),
        newValue: JSON.stringify({ price: updated.selling_price, active: updated.active }),
      });

      return { success: true, product: updated };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تعديل المنتج / Failed to update the product' };
    }
  }

  delete(id: number, userId?: number): { success: boolean; error?: string } {
    try {
      const prod = this.productRepo.getById(id);
      if (!prod) {
        return { success: false, error: 'المنتج غير موجود / Product not found' };
      }

      this.productRepo.delete(id);

      this.auditLogRepo.log({
        userId,
        action: 'PRODUCT_DELETED',
        entityType: 'PRODUCT',
        entityId: id,
        oldValue: JSON.stringify({ sku: prod.sku, name: prod.name_ar }),
      });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل حذف المنتج / Failed to delete the product' };
    }
  }

  // Categories
  getCategories(): Category[] {
    return this.categoryRepo.getAll();
  }

  createCategory(data: { name_ar: string; name_en?: string; parent_id?: number }): {
    success: boolean;
    category?: Category;
    error?: string;
  } {
    try {
      const cat = this.categoryRepo.create(data);
      return { success: true, category: cat };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل إضافة التصنيف / Failed to create the category' };
    }
  }

  updateCategory(data: { id: number; name_ar: string; name_en?: string; active: number }): {
    success: boolean;
    category?: Category;
    error?: string;
  } {
    try {
      const cat = this.categoryRepo.update(data);
      return { success: true, category: cat };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل تعديل التصنيف / Failed to update the category' };
    }
  }

  deleteCategory(id: number): { success: boolean; error?: string } {
    try {
      this.categoryRepo.delete(id);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'فشل حذف التصنيف / Failed to delete the category' };
    }
  }
}
