import { InventoryRepository } from '../../infrastructure/repositories/inventoryRepository';
import { ProductRepository } from '../../infrastructure/repositories/productRepository';
import { AuditLogRepository } from '../../infrastructure/repositories/auditLogRepository';
import { InventoryTransaction, LowStockItem, Product } from '../../shared/types/models.types';
import { StockAdjustmentInput } from '../../shared/types/ipc.types';
import { StockAdjustmentSchema } from '../../shared/validation/schemas';

export class InventoryService {
  constructor(
    private inventoryRepo: InventoryRepository,
    private productRepo: ProductRepository,
    private auditLogRepo: AuditLogRepository
  ) {}

  getOverview(): Product[] {
    return this.productRepo.getAll({ activeOnly: true });
  }

  getLowStock(): LowStockItem[] {
    return this.inventoryRepo.getLowStockItems();
  }

  getTransactions(options?: { productId?: number; limit?: number }): InventoryTransaction[] {
    return this.inventoryRepo.getTransactions(options);
  }

  adjustStock(input: StockAdjustmentInput): { success: boolean; newStock?: number; error?: string } {
    try {
      const validation = StockAdjustmentSchema.safeParse(input);
      if (!validation.success) {
        return {
          success: false,
          error: validation.error.errors.map((e) => e.message).join(', '),
        };
      }

      const result = this.inventoryRepo.adjustStock(input);

      this.auditLogRepo.log({
        userId: input.userId,
        action: 'STOCK_ADJUSTED',
        entityType: 'PRODUCT',
        entityId: input.productId,
        newValue: JSON.stringify({ adjustedBy: input.quantity, newStock: result.newStock, type: input.type }),
      });

      return {
        success: true,
        newStock: result.newStock,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'فشل تعديل المخزون / Failed to adjust stock',
      };
    }
  }
}
