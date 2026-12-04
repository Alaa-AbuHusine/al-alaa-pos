import { IDatabase } from '../../main/database/connection';
import { Product, ProductBarcode } from '../../shared/types/models.types';
import { CreateProductInput, UpdateProductInput } from '../../shared/types/ipc.types';

export class ProductRepository {
  constructor(private db: IDatabase) {}

  getAll(options?: { category_id?: number; activeOnly?: boolean; search?: string }): Product[] {
    let sql = `
      SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en,
             (SELECT barcode FROM product_barcodes WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_barcode
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params: (string | number)[] = [];

    if (options?.activeOnly) {
      sql += ` AND p.active = 1`;
    }

    if (options?.category_id) {
      sql += ` AND p.category_id = ?`;
      params.push(options.category_id);
    }

    if (options?.search) {
      const q = `%${options.search.trim()}%`;
      sql += ` AND (p.name_ar LIKE ? OR p.name_en LIKE ? OR p.sku LIKE ? OR p.id IN (SELECT product_id FROM product_barcodes WHERE barcode LIKE ?))`;
      params.push(q, q, q, q);
    }

    sql += ` ORDER BY p.name_ar ASC`;

    const rows = this.db.prepare(sql).all(...params) as any[];
    return rows.map((r) => this.mapRowToProduct(r));
  }

  getById(id: number): Product | null {
    const sql = `
      SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en,
             (SELECT barcode FROM product_barcodes WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_barcode
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = ?
    `;
    const row = this.db.prepare(sql).get(id) as any;
    if (!row) return null;
    return this.mapRowToProduct(row, true);
  }

  getBySku(sku: string): Product | null {
    const sql = `
      SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en,
             (SELECT barcode FROM product_barcodes WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_barcode
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.sku = ?
    `;
    const row = this.db.prepare(sql).get(sku) as any;
    if (!row) return null;
    return this.mapRowToProduct(row, true);
  }

  findByBarcode(barcode: string): Product | null {
    const cleanBarcode = barcode.trim();
    const sql = `
      SELECT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en,
             (SELECT barcode FROM product_barcodes WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_barcode
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      JOIN product_barcodes pb ON pb.product_id = p.id
      WHERE pb.barcode = ? AND p.active = 1
      LIMIT 1
    `;
    const row = this.db.prepare(sql).get(cleanBarcode) as any;
    if (!row) return null;
    return this.mapRowToProduct(row, true);
  }

  search(query: string, limit = 20): Product[] {
    const q = `%${query.trim()}%`;
    const sql = `
      SELECT DISTINCT p.*, c.name_ar as category_name_ar, c.name_en as category_name_en,
             (SELECT barcode FROM product_barcodes WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_barcode
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      LEFT JOIN product_barcodes pb ON pb.product_id = p.id
      WHERE p.active = 1 AND (
        p.name_ar LIKE ? OR 
        p.name_en LIKE ? OR 
        p.sku LIKE ? OR 
        pb.barcode LIKE ?
      )
      ORDER BY p.name_ar ASC
      LIMIT ?
    `;
    const rows = this.db.prepare(sql).all(q, q, q, q, limit) as any[];
    return rows.map((r) => this.mapRowToProduct(r));
  }

  create(input: CreateProductInput): Product {
    const insert = this.db.prepare(`
      INSERT INTO products (
        sku, name_ar, name_en, description, category_id, brand,
        cost_price, selling_price, tax_rate, track_inventory,
        stock_quantity, low_stock_threshold, active,
        promo_qty, promo_price, is_promo_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
    `);

    const initialStock = input.initial_stock || 0;
    const isPromoActive = input.is_promo_active ? 1 : 0;
    const promoQty = input.promo_qty && input.promo_qty > 0 ? input.promo_qty : null;
    const promoPrice = input.promo_price !== undefined && input.promo_price !== null && input.promo_price >= 0 ? input.promo_price : null;

    const info = insert.run(
      input.sku.trim(),
      input.name_ar.trim(),
      input.name_en?.trim() || null,
      input.description?.trim() || null,
      input.category_id || null,
      input.brand?.trim() || null,
      input.cost_price,
      input.selling_price,
      input.tax_rate ?? 15,
      input.track_inventory ?? 1,
      initialStock,
      input.low_stock_threshold ?? 5,
      promoQty,
      promoPrice,
      isPromoActive
    );

    const productId = Number(info.lastInsertRowid);

    // Insert barcodes
    if (input.barcodes && input.barcodes.length > 0) {
      const insertBc = this.db.prepare(
        'INSERT INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, ?)'
      );
      for (const bc of input.barcodes) {
        if (bc.barcode.trim()) {
          insertBc.run(productId, bc.barcode.trim(), bc.is_primary ? 1 : 0);
        }
      }
    }

    // Insert initial inventory transaction if stock > 0
    if (initialStock > 0) {
      const insertTx = this.db.prepare(`
        INSERT INTO inventory_transactions (
          product_id, transaction_type, quantity, previous_quantity, new_quantity, reference_type, note
        ) VALUES (?, 'INITIAL', ?, 0, ?, 'INITIAL_SETUP', 'Initial stock on product creation')
      `);
      insertTx.run(productId, initialStock, initialStock);
    }

    return this.getById(productId)!;
  }

  update(input: UpdateProductInput): Product {
    const isPromoActive = input.is_promo_active ? 1 : 0;
    const promoQty = input.promo_qty && input.promo_qty > 0 ? input.promo_qty : null;
    const promoPrice = input.promo_price !== undefined && input.promo_price !== null && input.promo_price >= 0 ? input.promo_price : null;

    const update = this.db.prepare(`
      UPDATE products SET
        sku = ?, name_ar = ?, name_en = ?, description = ?,
        category_id = ?, brand = ?, cost_price = ?, selling_price = ?,
        tax_rate = ?, track_inventory = ?, low_stock_threshold = ?,
        active = ?, promo_qty = ?, promo_price = ?, is_promo_active = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);

    update.run(
      input.sku.trim(),
      input.name_ar.trim(),
      input.name_en?.trim() || null,
      input.description?.trim() || null,
      input.category_id || null,
      input.brand?.trim() || null,
      input.cost_price,
      input.selling_price,
      input.tax_rate ?? 15,
      input.track_inventory ?? 1,
      input.low_stock_threshold ?? 5,
      input.active ?? 1,
      promoQty,
      promoPrice,
      isPromoActive,
      input.id
    );

    if (input.barcodes) {
      this.db.prepare('DELETE FROM product_barcodes WHERE product_id = ?').run(input.id);
      const insertBc = this.db.prepare(
        'INSERT INTO product_barcodes (product_id, barcode, is_primary) VALUES (?, ?, ?)'
      );
      for (const bc of input.barcodes) {
        if (bc.barcode.trim()) {
          insertBc.run(input.id, bc.barcode.trim(), bc.is_primary ? 1 : 0);
        }
      }
    }

    return this.getById(input.id)!;
  }

  delete(id: number): void {
    this.db.prepare('UPDATE products SET active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(id);
  }

  private mapRowToProduct(row: any, loadBarcodes = false): Product {
    const product: Product = {
      id: row.id,
      sku: row.sku,
      name_ar: row.name_ar,
      name_en: row.name_en,
      description: row.description,
      category_id: row.category_id,
      category_name_ar: row.category_name_ar,
      category_name_en: row.category_name_en,
      brand: row.brand,
      cost_price: Number(row.cost_price),
      selling_price: Number(row.selling_price),
      tax_rate: Number(row.tax_rate),
      track_inventory: Number(row.track_inventory),
      stock_quantity: Number(row.stock_quantity),
      low_stock_threshold: Number(row.low_stock_threshold),
      active: Number(row.active),
      promo_qty: row.promo_qty !== null && row.promo_qty !== undefined ? Number(row.promo_qty) : null,
      promo_price: row.promo_price !== null && row.promo_price !== undefined ? Number(row.promo_price) : null,
      is_promo_active: Number(row.is_promo_active || 0),
      primary_barcode: row.primary_barcode,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };

    if (loadBarcodes) {
      const barcodes = this.db
        .prepare('SELECT id, product_id, barcode, is_primary, created_at FROM product_barcodes WHERE product_id = ?')
        .all(row.id) as ProductBarcode[];
      product.barcodes = barcodes;
      if (!product.primary_barcode && barcodes.length > 0) {
        const prim = barcodes.find((b) => b.is_primary === 1) || barcodes[0];
        product.primary_barcode = prim.barcode;
      }
    }

    return product;
  }
}
