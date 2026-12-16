import React, { useState, useRef, useCallback } from 'react';
import { useTranslation } from '../i18n';
import { usePosCartStore } from '../stores/posCartStore';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { CartTable } from '../components/pos/CartTable';
import { TotalsCard } from '../components/pos/TotalsCard';
import { PaymentModal } from '../components/pos/PaymentModal';
import { ReceiptModal } from '../components/pos/ReceiptModal';
import { HeldSalesModal } from '../components/pos/HeldSalesModal';
import { DiscountModal } from '../components/pos/DiscountModal';
import { ExchangeModal } from '../components/pos/ExchangeModal';
import { ReturnItemModal } from '../components/pos/ReturnItemModal';
import { ShiftCloseModal } from '../components/pos/ShiftCloseModal';
import { OutOfStockModal } from '../components/pos/OutOfStockModal';
import { Sale } from '../../shared/types/models.types';
import { ReceiptData } from '../../shared/types/printer.types';
import { playScanBeep, playErrorBeep } from '../utils/beep';

export const PosPage: React.FC = () => {
  const { t, tr } = useTranslation();
  const {
    addProductToCart,
    clearCart,
    holdCurrentSale,
    removeLastItem,
    items,
  } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Modals state
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [isHeldSalesOpen, setIsHeldSalesOpen] = useState(false);
  const [isDiscountOpen, setIsDiscountOpen] = useState(false);
  const [isExchangeOpen, setIsExchangeOpen] = useState(false);
  const [isReturnItemOpen, setIsReturnItemOpen] = useState(false);
  const [isShiftCloseOpen, setIsShiftCloseOpen] = useState(false);
  const [outOfStockItem, setOutOfStockItem] = useState<{
    productName: string;
    availableStock: number;
    requestedQty: number;
  } | null>(null);
  const [completedReceiptData, setCompletedReceiptData] = useState<ReceiptData | null>(null);

  // Focus search input
  const focusSearchInput = useCallback(() => {
    searchInputRef.current?.focus();
    searchInputRef.current?.select();
  }, []);

  const handleDeleteLastItem = useCallback(() => {
    const res = removeLastItem(settings.tax_rate, settings.tax_enabled);
    if (!res.success) {
      showToast(tr('السلة فارغة', 'The cart is empty'), 'warning');
    }
    focusSearchInput();
  }, [removeLastItem, settings, showToast, focusSearchInput, tr]);

  const handleOpenReturnModal = useCallback(() => {
    if (items.length === 0) {
      showToast(tr('السلة فارغة - لا توجد مواد لإرجاعها', 'The cart is empty: there are no items to return'), 'warning');
      focusSearchInput();
      return;
    }
    setIsReturnItemOpen(true);
  }, [items.length, showToast, focusSearchInput, tr]);

  // Hardware Barcode Scanner listener
  useBarcodeScanner({
    onScan: async (scannedBarcode) => {
      try {
        if (window.api?.products) {
          const product = await window.api.products.findByBarcode(scannedBarcode);
          if (product) {
            playScanBeep();
            const res = addProductToCart(
              product,
              1,
              settings.tax_rate,
              settings.tax_enabled
            );
            if (!res.success) {
              playErrorBeep();
              setOutOfStockItem({
                productName: product.name_ar,
                availableStock: product.stock_quantity || 0,
                requestedQty: 1,
              });
            }
          } else {
            playErrorBeep();
            showToast(`${t('product_not_found')} (${scannedBarcode})`, 'warning');
          }
        }
      } catch (err) {
        console.error('Barcode scan error', err);
      } finally {
        focusSearchInput();
      }
    },
    enabled: !isPaymentOpen && !isReceiptOpen && !isHeldSalesOpen && !isDiscountOpen && !isExchangeOpen && !isReturnItemOpen && !isShiftCloseOpen && !outOfStockItem,
  });

  // Global POS Keyboard Shortcuts (F1 to F10, ESC, Alt hotkeys)
  useKeyboardShortcuts({
    onSearch: () => focusSearchInput(),
    onNewSale: () => {
      clearCart();
      focusSearchInput();
      showToast(t('ready_for_sale'), 'info');
    },
    onReturnItem: handleOpenReturnModal,
    onPayment: () => {
      if (items.length > 0) {
        setIsPaymentOpen(true);
      }
    },
    onDiscount: () => {
      if (items.length > 0) {
        setIsDiscountOpen(true);
      }
    },
    onDeleteLast: handleDeleteLastItem,
    onHoldSale: () => {
      if (items.length > 0) {
        holdCurrentSale();
        showToast(tr('تم وضع الفاتورة في الانتظار بنجاح', 'The invoice was put on hold'), 'info');
        focusSearchInput();
      }
    },
    onRecallSale: () => {
      setIsHeldSalesOpen(true);
    },
    onExchange: () => {
      setIsExchangeOpen(true);
    },
    onCloseModal: () => {
      setIsPaymentOpen(false);
      setIsReceiptOpen(false);
      setIsHeldSalesOpen(false);
      setIsDiscountOpen(false);
      setIsExchangeOpen(false);
      setIsReturnItemOpen(false);
      setIsShiftCloseOpen(false);
      setOutOfStockItem(null);
      focusSearchInput();
    },
  });

  const handleSaleComplete = (_sale: Sale, receiptData?: ReceiptData) => {
    if (receiptData) {
      setCompletedReceiptData(receiptData);
      setIsReceiptOpen(true);
    } else {
      focusSearchInput();
    }
  };

  const handleCloseReceipt = () => {
    setIsReceiptOpen(false);
    setCompletedReceiptData(null);
    focusSearchInput();
  };

  return (
    <div className="h-full w-full p-4 flex flex-col gap-4 overflow-hidden">
      {/* Main POS Workspace (Falcon POS Layout: Cart Table on Left with Embedded Scanner + Totals on Right) */}
      <div className="flex-1 flex gap-4 overflow-hidden">
        {/* Cart Table with In-Table Barcode Scanner Entry Line */}
        <CartTable searchInputRef={searchInputRef} />

        {/* Totals & Action Card */}
        <TotalsCard
          onOpenPayment={() => setIsPaymentOpen(true)}
          onOpenDiscount={() => setIsDiscountOpen(true)}
          onOpenHeldSales={() => setIsHeldSalesOpen(true)}
          onOpenExchange={() => setIsExchangeOpen(true)}
          onOpenReturnModal={handleOpenReturnModal}
          onOpenShiftClose={() => setIsShiftCloseOpen(true)}
          onHoldSale={() => {
            if (items.length > 0) {
              holdCurrentSale();
              showToast(tr('تم وضع الفاتورة في الانتظار بنجاح', 'The invoice was put on hold'), 'info');
              focusSearchInput();
            } else {
              setIsHeldSalesOpen(true);
            }
          }}
          onDeleteLastItem={handleDeleteLastItem}
        />
      </div>

      {/* Modals */}
      <PaymentModal
        isOpen={isPaymentOpen}
        onClose={() => {
          setIsPaymentOpen(false);
          focusSearchInput();
        }}
        onSaleComplete={handleSaleComplete}
      />

      <ReturnItemModal
        isOpen={isReturnItemOpen}
        onClose={() => {
          setIsReturnItemOpen(false);
          focusSearchInput();
        }}
      />

      <ExchangeModal
        isOpen={isExchangeOpen}
        onClose={() => {
          setIsExchangeOpen(false);
          focusSearchInput();
        }}
      />

      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={handleCloseReceipt}
        receiptData={completedReceiptData}
      />

      <HeldSalesModal
        isOpen={isHeldSalesOpen}
        onClose={() => {
          setIsHeldSalesOpen(false);
          focusSearchInput();
        }}
      />

      <DiscountModal
        isOpen={isDiscountOpen}
        onClose={() => {
          setIsDiscountOpen(false);
          focusSearchInput();
        }}
      />

      <ShiftCloseModal
        isOpen={isShiftCloseOpen}
        onClose={() => {
          setIsShiftCloseOpen(false);
          focusSearchInput();
        }}
      />

      {/* Out of Stock Center Alert Modal */}
      <OutOfStockModal
        isOpen={outOfStockItem !== null}
        onClose={() => {
          setOutOfStockItem(null);
          focusSearchInput();
        }}
        productName={outOfStockItem?.productName}
        availableStock={outOfStockItem?.availableStock}
        requestedQty={outOfStockItem?.requestedQty}
      />
    </div>
  );
};
