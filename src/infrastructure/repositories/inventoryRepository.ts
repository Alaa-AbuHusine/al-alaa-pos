import { IDatabase } from '../../main/database/connection';
import { InventoryTransaction, LowStockItem } from '../../shared/types/models.types';
import { StockAdjustmentInput } from '../../shared/types/ipc.types';

export class InventoryRepository {
  constructor(private db: IDatabase) {}

  getLowStockItems(): LowStockItem[] {
    const sql = `
      SELECT id, sku, name_ar, stock_quantity, low_stock_threshold, selling_price
      FROM products
      WHERE active = 1 AND track_inventory = 1 AND stock_quantity <= low_stock_threshold
      ORDER BY stock_quantity ASC
    `;
    return this.db.prepare(sql).all() as LowStockItem[];
  }

  getTransactions(options?: { productId?: number; limit?: number }): InventoryTransaction[] {
    let sql = `
      SELECT it.*, p.name_ar as product_name_ar, p.sku as product_sku, u.display_name as user_display_name
      FROM inventory_transactions it
      JOIN products p ON it.product_id = p.id
      LEFT JOIN users u ON it.user_id = u.id
      WHERE 1=1
    `;
    const params: (number | string)[] = [];

    if (options?.productId) {
      sql += ` AND it.product_id = ?`;
      params.push(options.productId);
    }

    sql += ` ORDER BY it.created_at DESC LIMIT ?`;
    params.push(options?.limit ?? 100);

    return this.db.prepare(sql).all(...params) as InventoryTransaction[];
  }

  adjustStock(input: StockAdjustmentInput): { newStock: number } {
    const adjustTx = this.db.transaction(() => {
      const prod = this.db
        .prepare('SELECT id, stock_quantity, track_inventory FROM products WHERE id = ?')
        .get(input.productId) as { id: number; stock_quantity: number; track_inventory: number } | undefined;

      if (!prod) {
        throw new Error('المنتج غير موجود / Product not found');
      }

      const prevStock = prod.stock_quantity;
      const newStock = prevStock + input.quantity;

      if (newStock < 0) {
        const negSetting = this.db
          .prepare("SELECT value FROM settings WHERE key = 'allow_negative_stock'")
          .get() as { value: string } | undefined;
        const allowNeg = negSetting?.value === 'true';

        if (!allowNeg) {
          throw new Error(
            `لا يمكن أن يصبح المخزون سالباً. المتوفر حالياً: ${prevStock} / Negative stock disallowed. Current stock: ${prevStock}`
          );
        }
      }

      this.db
        .prepare('UPDATE products SET stock_quantity = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(newStock, input.productId);

      this.db
        .prepare(`
          INSERT INTO inventory_transactions (
            product_id, transaction_type, quantity, previous_quantity, new_quantity,
            reference_type, reference_id, user_id, note
          ) VALUES (?, ?, ?, ?, ?, 'MANUAL_ADJUSTMENT', NULL, ?, ?)
        `)
        .run(
          input.productId,
          input.type,
          Math.abs(input.quantity),
          prevStock,
          newStock,
          input.userId,
          input.note || null
        );

      return { newStock };
    });

    return adjustTx();
  }
}
