import { ReceiptData } from '../../shared/types/printer.types';
import { STORE_LOGO_BASE64 } from '../assets/logoBase64';

export function formatPaymentMethodLabel(paymentMethod: any): string {
  if (!paymentMethod) return 'نقداً';

  if (typeof paymentMethod === 'object') {
    const val =
      paymentMethod.name ||
      paymentMethod.label ||
      paymentMethod.title ||
      paymentMethod.value ||
      paymentMethod.method ||
      paymentMethod.type ||
      '';
    if (typeof val === 'string' && val.trim()) {
      return formatPaymentMethodLabel(val);
    }
    return 'نقداً';
  }

  const str = String(paymentMethod).trim();
  const upper = str.toUpperCase();

  if (upper === 'CREDIT' || str.includes('آجل') || str.includes('حساب')) {
    return 'آجل (على الحساب)';
  }

  if (upper === 'CASH' || str === 'نقداً' || str.includes('نقد')) {
    return 'نقداً';
  }

  if (
    upper === 'CARD' ||
    upper === 'MADA' ||
    upper === 'DEBIT' ||
    str.includes('بطاقة') ||
    str.includes('مدى') ||
    str.includes('ائتمان')
  ) {
    return 'بطاقة مدى / ائتمان';
  }

  return str || 'نقداً';
}

export async function printThermalReceipt(receipt: ReceiptData): Promise<void> {
  const is58 = receipt.receiptWidth === '58mm' || !receipt.receiptWidth;
  const paperSize = is58 ? '58mm auto' : '80mm auto';
  const paperWidth = is58 ? '58mm' : '80mm';
  const printableWidth = is58 ? '48mm' : '72mm';

  const newItems = receipt.items.filter((i) => i.quantity > 0 && i.total > 0);
  const returnItems = receipt.items.filter((i) => i.quantity < 0 || i.total < 0);
  const hasReturns = returnItems.length > 0;
  const newItemsTotal = newItems.reduce((sum, i) => sum + i.total, 0);
  const returnedCredit = returnItems.reduce((sum, i) => sum + Math.abs(i.total), 0);

  const paymentLabel = formatPaymentMethodLabel(receipt.paymentMethod);
  const isCreditSale = receipt.paymentMethod === 'CREDIT' || paymentLabel.includes('آجل') || (receipt.debtAmount || 0) > 0;

  // Construct items rows
  const itemsHtml = receipt.items
    .map((item) => {
      const isReturn = item.quantity < 0 || item.total < 0;
      const isLongName = item.name.length > 22;
      const itemNameFontSize = isLongName ? '9px' : '10px';
      return `
      <tr style="border-bottom: 1px dotted #000000;">
        <td class="col-item" style="width: 44%; text-align: right; word-break: break-word; white-space: normal; font-weight: bold; line-height: 1.25; vertical-align: top; padding: 2px 1px; font-size: ${itemNameFontSize}; color: #000000;">
          <div style="word-break: break-word; overflow-wrap: break-word; white-space: normal; width: 100%; display: block; color: #000000;">
            ${item.name}
          </div>
          ${isReturn ? '<span style="background: #000000; color: #ffffff !important; font-size: 7.5px; padding: 0.5px 2px; border-radius: 2px; margin-right: 2px; display: inline-block;">مرتجع</span>' : ''}
          ${
            item.discount > 0
              ? `<div style="font-size: 8px; font-weight: bold; color: #000000;">(خصم: -${item.discount.toFixed(2)})</div>`
              : ''
          }
        </td>
        <td class="col-qty" style="width: 14%; text-align: center; font-weight: bold; font-family: monospace, Tahoma; white-space: nowrap; vertical-align: top; padding: 2px 1px; font-size: 10px; color: #000000;">${item.quantity}</td>
        <td class="col-price" style="width: 20%; text-align: center; font-weight: bold; font-family: monospace, Tahoma; white-space: nowrap; vertical-align: top; padding: 2px 1px; font-size: 10px; color: #000000;">${item.unitPrice.toFixed(2)}</td>
        <td class="col-total" style="width: 22%; text-align: left; font-weight: bold; font-family: monospace, Tahoma; white-space: nowrap; vertical-align: top; padding: 2px 1px; font-size: 10px; color: #000000;">${item.total.toFixed(2)}</td>
      </tr>
    `;
    })
    .join('');

  const totalsHtml = hasReturns
    ? `
    <!-- Exchange Breakdown -->
    <div class="flex-row">
      <span>إجمالي المشتريات الجديدة:</span>
      <span style="font-family: monospace, Tahoma; font-weight: bold;">${newItemsTotal.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
    <div class="flex-row" style="font-weight: bold;">
      <span>رصيد المرتجع (الاستبدال):</span>
      <span style="font-family: monospace, Tahoma;">-${returnedCredit.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
  `
    : `
    <!-- Normal Subtotal -->
    <div class="flex-row">
      <span>المجموع الفرعي:</span>
      <span style="font-family: monospace, Tahoma; font-weight: bold;">${receipt.subtotal.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
  `;

  const receiptHtml = `
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="utf-8">
  <title>${receipt.invoiceNumber}</title>
  <style>
    @page {
      size: 58mm auto;
      margin: 0mm !important;
    }
    *, *::before, *::after {
      box-sizing: border-box !important;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      color: #000000 !important;
      letter-spacing: 0 !important;
    }
    html, body {
      width: 100% !important;
      max-width: 48mm !important;
      margin: 0 auto !important;
      padding: 1mm 0.5mm !important;
      font-family: 'Tahoma', 'Arial', sans-serif !important;
      font-size: 10px;
      font-weight: bold;
      line-height: 1.25;
      letter-spacing: 0;
      direction: rtl;
      text-align: right;
      background: #ffffff !important;
      color: #000000 !important;
      overflow-x: hidden !important;
    }
    #receipt-print-area {
      width: 100% !important;
      max-width: 48mm !important;
      margin: 0 auto !important;
      padding: 0 !important;
      box-sizing: border-box !important;
      overflow-x: hidden !important;
      background: #ffffff !important;
      font-family: 'Tahoma', 'Arial', sans-serif !important;
      font-weight: bold !important;
      color: #000000 !important;
      text-align: right;
      direction: rtl;
    }
    table {
      width: 100% !important;
      table-layout: fixed !important;
      border-collapse: collapse !important;
      margin: 2px 0 !important;
      direction: rtl;
    }
    th, td {
      padding: 2px 1px;
      vertical-align: top;
      font-weight: bold;
      color: #000000 !important;
    }
    .col-item  { width: 44%; text-align: right; word-break: break-word; overflow-wrap: break-word; white-space: normal; }
    .col-qty   { width: 14%; text-align: center; }
    .col-price { width: 20%; text-align: center; }
    .col-total { width: 22%; text-align: left; }
    .text-center { text-align: center !important; }
    .dashed-divider {
      border-bottom: 1px dashed #000000;
      margin: 2.5px 0;
    }
    .double-divider {
      border-bottom: 1.5px solid #000000;
      margin: 2.5px 0;
    }
    .flex-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      direction: rtl;
      margin: 1px 0;
      padding: 0.5px 0;
      font-size: 10px;
      font-weight: bold;
      line-height: 1.25;
      color: #000000 !important;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      direction: rtl;
      margin: 0.5px 0;
      padding: 0.5px 0;
      font-size: 9.5px;
      font-weight: bold;
      line-height: 1.25;
      color: #000000 !important;
    }
    .store-title {
      font-size: 11.5px;
      font-weight: 800;
      line-height: 1.25;
      margin: 0 0 2px 0;
      text-align: center;
      color: #000000 !important;
    }
    .tax-badge {
      display: inline-block;
      background: #000000;
      color: #ffffff !important;
      font-weight: bold;
      font-size: 8px;
      padding: 1px 4px;
      border-radius: 2px;
      margin-top: 2px;
      text-align: center;
    }
    .customer-box {
      background: #ffffff;
      border: 1px dashed #000000;
      border-radius: 2px;
      padding: 2px;
      margin: 2px 0;
    }
    .grand-total {
      font-size: 11.5px;
      font-weight: 800;
      margin: 2px 0;
      color: #000000 !important;
    }
    .footer-note {
      font-size: 9px;
      font-weight: bold;
      color: #000000 !important;
      margin-top: 2px;
      line-height: 1.25;
      text-align: center;
    }

    @media print {
      @page {
        size: 58mm auto;
        margin: 0mm !important;
      }
      html, body {
        width: 48mm !important;
        max-width: 48mm !important;
        margin: 0 auto !important;
        padding: 0 !important;
        overflow: hidden !important;
        overflow-x: hidden !important;
      }
      #receipt-print-area {
        width: 48mm !important;
        max-width: 48mm !important;
        margin: 0 auto !important;
        padding: 0.5mm 1mm !important;
        overflow: hidden !important;
        overflow-x: hidden !important;
      }
    }
  </style>
</head>
<body>
  <div id="receipt-print-area">
    <!-- Store Header (Centered) -->
    <div class="text-center" style="text-align: center;">
      <!-- Store Logo (Thermal Grayscale Optimized) -->
      <div style="text-align: center; margin-bottom: 2px;">
        <img src="${STORE_LOGO_BASE64}" alt="Logo" style="width: 72px; max-height: 36px; object-fit: contain; filter: grayscale(100%) contrast(150%); display: inline-block;" />
      </div>
      <div class="store-title">${receipt.storeName}</div>
      ${receipt.storeAddress ? `<div style="font-size: 8.5px; text-align: center;">${receipt.storeAddress}</div>` : ''}
      ${receipt.storePhone ? `<div style="font-size: 8.5px; text-align: center;">هاتف: ${receipt.storePhone}</div>` : ''}
      <div style="text-align: center;"><div class="tax-badge">${isCreditSale ? 'فاتورة بيع آجل (على الحساب)' : hasReturns ? 'فاتورة استبدال / ضريبية مبسطة' : 'فاتورة ضريبية مبسطة'}</div></div>
    </div>

    <div class="dashed-divider"></div>

    <!-- Metadata -->
    <div class="meta-row">
      <span style="font-weight: bold;">رقم الفاتورة:</span>
      <span style="font-family: monospace, Tahoma; font-weight: bold;">${receipt.invoiceNumber}</span>
    </div>
    <div class="meta-row">
      <span>التاريخ والوقت:</span>
      <span style="font-family: monospace, Tahoma;">${receipt.date} | ${receipt.time}</span>
    </div>
    <div class="meta-row">
      <span>الكاشير:</span>
      <span>${receipt.cashierName}</span>
    </div>
    <div class="meta-row">
      <span>نوع العملية:</span>
      <span style="font-weight: bold;">${paymentLabel}</span>
    </div>

    ${
      receipt.customerName
        ? `
    <!-- Customer Box -->
    <div class="customer-box">
      <div class="meta-row">
        <span style="font-weight: bold;">اسم العميل:</span>
        <span style="font-weight: bold;">${receipt.customerName}</span>
      </div>
      ${
        receipt.customerPhone
          ? `
      <div class="meta-row">
        <span>رقم الهاتف:</span>
        <span style="font-family: monospace, Tahoma;">${receipt.customerPhone}</span>
      </div>
      `
          : ''
      }
    </div>
    `
        : ''
    }

    ${
      receipt.notes
        ? `
    <div class="meta-row" style="font-weight: bold; margin-top: 1px;">
      <span>المرجع / ملاحظة:</span>
      <span>${receipt.notes}</span>
    </div>
    `
        : ''
    }

    <div class="dashed-divider"></div>

    <!-- Items Table (All 4 Columns Fitted Inside 46mm Width) -->
    <table>
      <thead>
        <tr style="border-bottom: 1px solid #000000; font-weight: bold;">
          <th class="col-item" style="width: 44%; text-align: right; padding: 2px 1px;">المنتج</th>
          <th class="col-qty" style="width: 14%; text-align: center; padding: 2px 1px;">الكمية</th>
          <th class="col-price" style="width: 20%; text-align: center; padding: 2px 1px;">السعر</th>
          <th class="col-total" style="width: 22%; text-align: left; padding: 2px 1px;">الإجمالي</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <div class="dashed-divider"></div>

    <!-- Totals -->
    ${totalsHtml}

    ${
      receipt.discountTotal > 0
        ? `
    <div class="flex-row" style="font-weight: bold;">
      <span>إجمالي الخصم:</span>
      <span style="font-family: monospace, Tahoma;">-${receipt.discountTotal.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
    `
        : ''
    }

    ${
      receipt.taxTotal > 0
        ? `
    <div class="flex-row">
      <span>ضريبة القيمة المضافة (15%):</span>
      <span style="font-family: monospace, Tahoma;">${receipt.taxTotal.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
    `
        : ''
    }

    <div class="double-divider"></div>

    <div class="flex-row grand-total">
      <span>${hasReturns ? 'صافي المبلغ المطلوب:' : 'إجمالي الفاتورة:'}</span>
      <span style="font-family: monospace, Tahoma; font-weight: 800;">${receipt.grandTotal.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>

    <div class="dashed-divider"></div>

    <!-- Payment Breakdown -->
    <div class="flex-row">
      <span>طريقة الدفع:</span>
      <span style="font-weight: bold;">${paymentLabel}</span>
    </div>
    <div class="flex-row">
      <span>المدفوع:</span>
      <span style="font-family: monospace, Tahoma; font-weight: bold;">${receipt.paidAmount.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>

    ${
      isCreditSale
        ? `
    <div class="flex-row" style="font-weight: bold;">
      <span>المتبقي (دين / ذمة):</span>
      <span style="font-family: monospace, Tahoma; font-weight: 900;">${(receipt.debtAmount !== undefined ? receipt.debtAmount : Math.max(0, receipt.grandTotal - receipt.paidAmount)).toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
    `
        : `
    <div class="flex-row" style="font-weight: bold;">
      <span>المتبقي (الفكة):</span>
      <span style="font-family: monospace, Tahoma;">${receipt.changeAmount.toFixed(2)} ${receipt.currencySymbol}</span>
    </div>
    `
    }

    <div class="dashed-divider"></div>

    <!-- Footer Notes (Centered) -->
    <div class="text-center" style="margin-top: 4px; text-align: center;">
      <div class="footer-note" style="font-weight: bold; text-align: center;">${receipt.footerMessageAr || 'شكراً لاختياركم متجرنا ونتمنى أن تزورونا مجدداً'}</div>
      ${receipt.footerMessageEn ? `<div class="footer-note" style="font-size: 8.5px; text-align: center;">${receipt.footerMessageEn}</div>` : ''}
    </div>
  </div>
</body>
</html>
  `;

  // Remove any previously created print frames to avoid duplicates/conflicts
  const oldFrame = document.getElementById('receipt-print-frame');
  if (oldFrame) {
    oldFrame.remove();
  }

  // Hidden Iframe printing implementation
  const iframe = document.createElement('iframe');
  iframe.id = 'receipt-print-frame';
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0px';
  iframe.style.height = '0px';
  iframe.style.border = 'none';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-9999';

  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
    throw new Error('Unable to create print document iframe');
  }

  doc.open();
  doc.write(receiptHtml);
  doc.close();

  // Trigger print after styles load
  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } catch (err) {
      console.error('Printing error:', err);
    } finally {
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 3000);
    }
  }, 250);
}
