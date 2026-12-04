import { describe, it, expect, beforeEach } from 'vitest';
import { createDatabase, IDatabase } from '../../src/main/database/connection';
import { runMigrations } from '../../src/main/database/migrator';
import { seedDatabase } from '../../src/main/database/seed';
import { ProductRepository } from '../../src/infrastructure/repositories/productRepository';
import { CategoryRepository } from '../../src/infrastructure/repositories/categoryRepository';
import { AuditLogRepository } from '../../src/infrastructure/repositories/auditLogRepository';
import { ProductService } from '../../src/application/services/productService';

describe('ProductService & Barcode Lookup', () => {
  let db: IDatabase;
  let productService: ProductService;

  beforeEach(async () => {
    db = await createDatabase(':memory:');
    runMigrations(db);
    seedDatabase(db);

    const productRepo = new ProductRepository(db);
    const categoryRepo = new CategoryRepository(db);
    const auditLogRepo = new AuditLogRepository(db);
    productService = new ProductService(productRepo, categoryRepo, auditLogRepo);
  });

  it('searches product by barcode (EAN-13 and short code)', () => {
    // Seeded product Coca-Cola has barcode 6281001230011
    const p = productService.findByBarcode('6281001230011');
    expect(p).toBeDefined();
    expect(p?.sku).toBe('BEV-001');
    expect(p?.name_ar).toContain('كوكاكولا');
  });

  it('searches product by partial Arabic name', () => {
    const results = productService.search('حليب');
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].name_ar).toContain('حليب');
  });

  it('creates new product with multiple barcodes and verifies uniqueness', () => {
    const createRes = productService.create({
      sku: 'TEST-SKU-99',
      name_ar: 'منتج تجريبي جديد',
      cost_price: 5,
      selling_price: 10,
      initial_stock: 25,
      barcodes: [
        { barcode: '999000111', is_primary: 1 },
        { barcode: '999000222', is_primary: 0 },
      ],
    });

    expect(createRes.success).toBe(true);
    expect(createRes.product?.sku).toBe('TEST-SKU-99');

    // Lookup via primary barcode
    const found1 = productService.findByBarcode('999000111');
    expect(found1?.id).toBe(createRes.product?.id);

    // Lookup via secondary barcode
    const found2 = productService.findByBarcode('999000222');
    expect(found2?.id).toBe(createRes.product?.id);

    // Attempt to create duplicate barcode
    const duplicateRes = productService.create({
      sku: 'TEST-SKU-100',
      name_ar: 'منتج مكرر',
      cost_price: 5,
      selling_price: 10,
      barcodes: [{ barcode: '999000111', is_primary: 1 }],
    });
    expect(duplicateRes.success).toBe(false);
  });

  it('persists and updates promotional bundle fields', () => {
    const createRes = productService.create({
      sku: 'PROMO-TEST-1',
      name_ar: 'منتج عرض كمية',
      cost_price: 0.2,
      selling_price: 0.5,
      initial_stock: 100,
      promo_qty: 3,
      promo_price: 1.0,
      is_promo_active: 1,
      barcodes: [{ barcode: '777000111', is_primary: 1 }],
    });

    expect(createRes.success).toBe(true);
    expect(createRes.product?.promo_qty).toBe(3);
    expect(createRes.product?.promo_price).toBe(1.0);
    expect(createRes.product?.is_promo_active).toBe(1);

    // Update promo fields
    const updateRes = productService.update({
      id: createRes.product!.id,
      sku: 'PROMO-TEST-1',
      name_ar: 'منتج عرض كمية معدل',
      cost_price: 0.2,
      selling_price: 0.5,
      promo_qty: 4,
      promo_price: 1.25,
      is_promo_active: 1,
    });

    expect(updateRes.success).toBe(true);
    expect(updateRes.product?.promo_qty).toBe(4);
    expect(updateRes.product?.promo_price).toBe(1.25);
    expect(updateRes.product?.is_promo_active).toBe(1);
  });
});
