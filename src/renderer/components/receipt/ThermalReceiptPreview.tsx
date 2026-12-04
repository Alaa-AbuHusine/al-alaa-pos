import React from 'react';
import { ReceiptData } from '../../../shared/types/printer.types';
import { formatPaymentMethodLabel } from '../../utils/printReceipt';
import storeLogo from '../../assets/logo.png';

interface ThermalReceiptPreviewProps {
  receipt: ReceiptData;
}

export const ThermalReceiptPreview: React.FC<ThermalReceiptPreviewProps> = ({ receipt }) => {
  const is58 = receipt.receiptWidth === '58mm' || !receipt.receiptWidth;
  const widthClass = is58 ? 'w-[230px]' : 'w-[310px]';

  const newItems = receipt.items.filter((i) => i.quantity > 0 && i.total > 0);
  const returnItems = receipt.items.filter((i) => i.quantity < 0 || i.total < 0);
  const hasReturns = returnItems.length > 0;
  const newItemsTotal = newItems.reduce((sum, i) => sum + i.total, 0);
  const returnedCredit = returnItems.reduce((sum, i) => sum + Math.abs(i.total), 0);

  const paymentLabel = formatPaymentMethodLabel(receipt.paymentMethod);
  const isCreditSale =
    receipt.paymentMethod === 'CREDIT' || paymentLabel.includes('آجل') || (receipt.debtAmount || 0) > 0;

  return (
    <div
      id="receipt-print-area"
      className={`${widthClass} mx-auto bg-white text-black p-2 pb-2 font-mono text-[10.5px] font-bold leading-tight border border-slate-300 shadow-md select-text`}
      dir="rtl"
    >
      {/* Store Header */}
      <div className="text-center flex flex-col items-center gap-0.5 border-b border-dashed border-black pb-1.5">
        {/* Store Logo (Thermal Grayscale Optimized) */}
        <div className="w-full flex justify-center mb-1">
          <img
            src={storeLogo}
            alt="Store Logo"
            className="w-18 sm:w-20 h-auto max-h-9 object-contain filter grayscale contrast-125 select-none"
          />
        </div>
        <h2 className="font-black text-xs sm:text-[11.5px] leading-tight text-black">{receipt.storeName}</h2>
        {receipt.storeAddress && <p className="text-[8.5px] text-black font-medium">{receipt.storeAddress}</p>}
        {receipt.storePhone && <p className="text-[8.5px] text-black font-medium">هاتف: {receipt.storePhone}</p>}
        <div className="mt-0.5 font-bold text-[8px] bg-black text-white px-2 py-0.5 rounded-xs tracking-wide">
          {isCreditSale
            ? 'فاتورة بيع آجل (على الحساب)'
            : hasReturns
            ? 'فاتورة استبدال / ضريبية مبسطة'
            : 'فاتورة ضريبية مبسطة'}
        </div>
      </div>

      {/* Invoice Meta Information */}
      <div className="py-1 border-b border-dashed border-black flex flex-col gap-0.5 text-[9.5px]">
        <div className="flex justify-between items-center px-0.5 py-0.25">
          <span className="font-bold text-slate-900">رقم الفاتورة:</span>
          <span className="font-bold font-mono text-[10px] tracking-wider">{receipt.invoiceNumber}</span>
        </div>
        <div className="flex justify-between items-center px-0.5 py-0.25">
          <span>التاريخ والوقت:</span>
          <span className="font-mono text-[9px]">
            {receipt.date} | {receipt.time}
          </span>
        </div>
        <div className="flex justify-between items-center px-0.5 py-0.25">
          <span>الكاشير:</span>
          <span className="font-semibold">{receipt.cashierName}</span>
        </div>
        <div className="flex justify-between items-center px-0.5 py-0.25">
          <span>نوع العملية:</span>
          <span className="font-bold">{paymentLabel}</span>
        </div>

        {/* Customer Details Box if Credit or attached */}
        {receipt.customerName && (
          <div className="mt-0.5 p-1 bg-slate-50 border border-dashed border-slate-400 rounded-sm flex flex-col gap-0.5">
            <div className="flex justify-between items-center px-0.5">
              <span className="font-bold text-slate-900">اسم العميل:</span>
              <span className="font-bold">{receipt.customerName}</span>
            </div>
            {receipt.customerPhone && (
              <div className="flex justify-between items-center px-0.5 text-[8.5px]">
                <span className="text-slate-600">رقم الهاتف:</span>
                <span className="font-mono text-slate-800">{receipt.customerPhone}</span>
              </div>
            )}
          </div>
        )}

        {receipt.notes && (
          <div className="mt-0.5 pt-0.5 border-t border-dotted border-gray-400 flex justify-between items-center px-0.5 font-bold text-[8.5px] text-gray-900">
            <span>المرجع / الملاحظة:</span>
            <span>{receipt.notes}</span>
          </div>
        )}
      </div>

      {/* Items Table (44% / 14% / 20% / 22% Column Ratio) */}
      <div className="py-1 border-b border-dashed border-black">
        <table className="w-full text-right border-collapse text-[10px] table-fixed" dir="rtl">
          <thead>
            <tr className="border-b border-black font-bold pb-0.5 text-[9.5px]">
              <th className="text-right py-0.5 w-[44%] font-bold">المنتج</th>
              <th className="text-center py-0.5 w-[14%] font-bold">الكمية</th>
              <th className="text-center py-0.5 w-[20%] font-bold">السعر</th>
              <th className="text-left py-0.5 w-[22%] font-bold">الإجمالي</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dotted divide-gray-200">
            {receipt.items.map((item, idx) => {
              const isReturn = item.quantity < 0 || item.total < 0;
              return (
                <tr key={idx} className="align-top">
                  <td className="py-0.5 text-right font-bold break-words leading-tight pr-0.5 w-[44%] align-top">
                    <div className="flex flex-col gap-0.5">
                      <div className="flex items-center gap-1 flex-wrap break-words">
                        <span className={`break-words ${item.name.length > 22 ? 'text-[9px]' : 'text-[10px]'}`}>{item.name}</span>
                        {isReturn && (
                          <span className="text-[7.5px] bg-black text-white px-1 py-0.2 rounded-xs font-bold shrink-0">
                            مرتجع
                          </span>
                        )}
                      </div>
                      {item.discount > 0 && (
                        <div className="text-[8px] text-black font-bold">
                          (خصم: -{item.discount.toFixed(2)})
                        </div>
                      )}
                    </div>
                  </td>
                  <td className="py-0.5 text-center font-mono font-bold w-[14%] align-top text-[10px]">{item.quantity}</td>
                  <td className="py-0.5 text-center font-mono font-bold text-[10px] w-[20%] align-top">{item.unitPrice.toFixed(2)}</td>
                  <td
                    className={`py-0.5 text-left font-mono font-bold text-[10px] w-[22%] align-top ${
                      isReturn ? 'text-rose-700 font-black' : ''
                    }`}
                  >
                    {item.total.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Totals Section */}
      <div className="py-1 border-b border-dashed border-black flex flex-col gap-0.5 text-[9.5px]">
        {hasReturns ? (
          <>
            {/* 1. New Items Total */}
            <div className="flex justify-between items-center text-slate-700 font-medium px-0.5">
              <span>إجمالي المشتريات الجديدة:</span>
              <span className="font-mono font-bold text-[10.5px]">
                {newItemsTotal.toFixed(2)} {receipt.currencySymbol}
              </span>
            </div>

            {/* 2. Returned Credit */}
            <div className="flex justify-between items-center text-rose-700 font-bold px-0.5">
              <span>رصيد المرتجع (الاستبدال):</span>
              <span className="font-mono text-[10.5px]">
                -{returnedCredit.toFixed(2)} {receipt.currencySymbol}
              </span>
            </div>
          </>
        ) : (
          <div className="flex justify-between items-center px-0.5">
            <span>المجموع الفرعي:</span>
            <span className="font-mono font-bold text-[10.5px]">
              {receipt.subtotal.toFixed(2)} {receipt.currencySymbol}
            </span>
          </div>
        )}

        {receipt.discountTotal > 0 && (
          <div className="flex justify-between items-center font-bold text-slate-900 px-0.5">
            <span>إجمالي الخصم:</span>
            <span className="font-mono text-[10.5px]">
              -{receipt.discountTotal.toFixed(2)} {receipt.currencySymbol}
            </span>
          </div>
        )}

        {receipt.taxTotal > 0 && (
          <div className="flex justify-between items-center px-0.5">
            <span>ضريبة القيمة المضافة (15%):</span>
            <span className="font-mono text-[10.5px]">
              {receipt.taxTotal.toFixed(2)} {receipt.currencySymbol}
            </span>
          </div>
        )}

        <div className="h-0.5 bg-black my-0.5" />

        {/* Grand Total / Net Difference */}
        <div className="flex justify-between items-center font-black text-xs text-black px-0.5">
          <span>{hasReturns ? 'صافي المبلغ المطلوب:' : 'إجمالي الفاتورة:'}</span>
          <span className="font-mono text-[13px] font-black">
            {receipt.grandTotal.toFixed(2)} {receipt.currencySymbol}
          </span>
        </div>
      </div>

      {/* Payment Details */}
      <div className="py-1 border-b border-dashed border-black flex flex-col gap-0.5 text-[9.5px]">
        <div className="flex justify-between items-center px-0.5">
          <span>طريقة الدفع:</span>
          <span className="font-bold">{paymentLabel}</span>
        </div>
        <div className="flex justify-between items-center px-0.5">
          <span>المدفوع:</span>
          <span className="font-mono text-[10.5px] font-bold">
            {receipt.paidAmount.toFixed(2)} {receipt.currencySymbol}
          </span>
        </div>

        {isCreditSale ? (
          <div className="flex justify-between items-center font-black text-rose-800 px-0.5">
            <span>المتبقي (دين / ذمة):</span>
            <span className="font-mono text-[10.5px]">
              {(receipt.debtAmount !== undefined
                ? receipt.debtAmount
                : Math.max(0, receipt.grandTotal - receipt.paidAmount)
              ).toFixed(2)}{' '}
              {receipt.currencySymbol}
            </span>
          </div>
        ) : (
          <div className="flex justify-between items-center font-bold px-0.5">
            <span>المتبقي:</span>
            <span className="font-mono text-[10.5px]">
              {receipt.changeAmount.toFixed(2)} {receipt.currencySymbol}
            </span>
          </div>
        )}
      </div>

      {/* Footer Greeting */}
      <div className="text-center pt-2 pb-0 flex flex-col items-center gap-0.5 text-[10px]">
        <p className="font-bold text-black">
          {receipt.footerMessageAr || 'شكراً لاختياركم متجرنا ونتمنى أن تزورونا مجدداً'}
        </p>
        {receipt.footerMessageEn && <p className="text-[9px] text-gray-700">{receipt.footerMessageEn}</p>}
      </div>
    </div>
  );
};
