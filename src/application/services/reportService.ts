import { IDatabase } from '../../main/database/connection';
import { DailyReportSummary, ProductSaleReportItem } from '../../shared/types/models.types';
import { roundMoney } from '../../domain/calculationEngine';
import { localDaysToDbRange } from '../../shared/utils/dateTime';

export class ReportService {
  constructor(private db: IDatabase) {}

  getDailySummary(dateStr: string): DailyReportSummary {
    const targetDate = dateStr.trim();
    // created_at is stored in UTC: query the UTC range that covers the local day.
    const [startOfDay, endOfDay] = localDaysToDbRange(targetDate);

    const salesSql = `
      SELECT
        COUNT(*) as total_transactions,
        COALESCE(SUM(total_amount), 0) as total_sales,
        COALESCE(SUM(discount_amount), 0) as total_discount,
        COALESCE(SUM(tax_amount), 0) as total_tax,
        COALESCE(SUM(CASE WHEN payment_method = 'CASH' THEN total_amount ELSE 0 END), 0) as cash_sales,
        COALESCE(SUM(CASE WHEN payment_method = 'CARD' THEN total_amount ELSE 0 END), 0) as card_sales
      FROM sales
      WHERE created_at BETWEEN ? AND ? AND status = 'COMPLETED'
    `;

    const result = this.db.prepare(salesSql).get(startOfDay, endOfDay) as any;

    const totalSales = roundMoney(Number(result?.total_sales || 0));
    const totalTax = roundMoney(Number(result?.total_tax || 0));
    const netRevenue = roundMoney(totalSales - totalTax);

    return {
      date: targetDate,
      totalSales,
      totalTransactions: Number(result?.total_transactions || 0),
      cashSales: roundMoney(Number(result?.cash_sales || 0)),
      cardSales: roundMoney(Number(result?.card_sales || 0)),
      totalDiscount: roundMoney(Number(result?.total_discount || 0)),
      totalTax,
      netRevenue,
    };
  }

  getProductSales(startDate: string, endDate: string): ProductSaleReportItem[] {
    const [start, end] = localDaysToDbRange(startDate, endDate);

    const sql = `
      SELECT
        si.product_id,
        p.sku,
        si.product_name_snapshot as name_ar,
        SUM(si.quantity) as quantity_sold,
        SUM(si.total) as total_revenue,
        SUM(si.discount_amount) as total_discount
      FROM sale_items si
      JOIN sales s ON si.sale_id = s.id
      LEFT JOIN products p ON si.product_id = p.id
      WHERE s.created_at BETWEEN ? AND ? AND s.status = 'COMPLETED'
      GROUP BY si.product_id, si.product_name_snapshot
      ORDER BY total_revenue DESC
    `;

    const rows = this.db.prepare(sql).all(start, end) as any[];

    return rows.map((r) => ({
      product_id: r.product_id,
      sku: r.sku || 'N/A',
      name_ar: r.name_ar,
      quantity_sold: Number(r.quantity_sold),
      total_revenue: roundMoney(Number(r.total_revenue)),
      total_discount: roundMoney(Number(r.total_discount)),
    }));
  }

  getInventoryValuation(): { totalItems: number; totalCostValue: number; totalRetailValue: number } {
    const sql = `
      SELECT
        SUM(stock_quantity) as total_items,
        SUM(stock_quantity * cost_price) as total_cost,
        SUM(stock_quantity * selling_price) as total_retail
      FROM products
      WHERE active = 1 AND track_inventory = 1
    `;

    const result = this.db.prepare(sql).get() as any;

    return {
      totalItems: Number(result?.total_items || 0),
      totalCostValue: roundMoney(Number(result?.total_cost || 0)),
      totalRetailValue: roundMoney(Number(result?.total_retail || 0)),
    };
  }
}
