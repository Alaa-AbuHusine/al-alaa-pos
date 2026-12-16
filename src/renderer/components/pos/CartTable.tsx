import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { CartItem, Product } from '../../../shared/types/models.types';
import { playScanBeep, playErrorBeep } from '../../utils/beep';
import { QuantityCalculatorModal } from './QuantityCalculatorModal';
import { OutOfStockModal } from './OutOfStockModal';
import {
  Trash2,
  Tag,
  ArrowLeftRight,
  Zap,
  CornerDownLeft,
} from 'lucide-react';

interface CartTableProps {
  searchInputRef?: React.RefObject<HTMLInputElement>;
}

function parseBarcodeQuery(input: string): { multiplier: number; term: string; hasMultiplier: boolean } {
  const trimmed = input.trim();
  const match = trimmed.match(/^(\d{1,4})\s*[*×xX]\s*(.*)$/);
  if (match) {
    const qty = parseInt(match[1], 10);
    const term = match[2].trim();
    if (qty > 0) {
      return { multiplier: qty, term, hasMultiplier: true };
    }
  }
  return { multiplier: 1, term: trimmed, hasMultiplier: false };
}

export const CartTable: React.FC<CartTableProps> = ({ searchInputRef }) => {
  const { t, tr } = useTranslation();
  const {
    items,
    addProductToCart,
    updateQuantity,
    clearCart,
  } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const localInputRef = useRef<HTMLInputElement>(null);
  const inputRef = searchInputRef || localInputRef;
  const tableContainerRef = useRef<HTMLDivElement>(null);
  const inputRowRef = useRef<HTMLTableRowElement>(null);

  // Search & Barcode Input state embedded in table
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  // Quantity editing modal state
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [isQuantityModalOpen, setIsQuantityModalOpen] = useState(false);

  // Out of Stock alert modal state
  const [outOfStockItem, setOutOfStockItem] = useState<{
    productName: string;
    availableStock: number;
    requestedQty: number;
  } | null>(null);

  // 250ms debounce lock against rapid duplicate scan / Enter events
  const lastScanTimeRef = useRef<number>(0);
  const isProcessingRef = useRef<boolean>(false);

  const parsedQuery = parseBarcodeQuery(query);

  // Maintain continuous permanent auto-focus and auto-scroll to active input row
  useEffect(() => {
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus();
      inputRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 50);
    return () => clearTimeout(focusTimer);
  }, [items.length, inputRef]);

  // Live search debouncing for dropdown autocomplete
  useEffect(() => {
    const { term } = parseBarcodeQuery(query);
    if (!term) {
      setResults([]);
      setIsDropdownOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (window.api?.products) {
          const prods = await window.api.products.search(term, 8);
          setResults(prods);
          setIsDropdownOpen(prods.length > 0);
          setSelectedIndex(0);
        }
      } catch (e) {
        console.error('Product search error', e);
      }
    }, 150);

    return () => clearTimeout(timer);
  }, [query]);

  // Safe single-trigger add-to-cart handler with custom quantity
  const handleSelectProduct = useCallback(
    (product: Product, playBeep = true, quantityToAdd = 1) => {
      const now = Date.now();
      if (now - lastScanTimeRef.current < 250 || isProcessingRef.current) {
        return;
      }
      lastScanTimeRef.current = now;
      isProcessingRef.current = true;

      const qty = Math.max(1, quantityToAdd);

      try {
        if (playBeep) {
          playScanBeep();
        }

        const res = addProductToCart(product, qty, settings.tax_rate, settings.tax_enabled);
        if (!res.success) {
          playErrorBeep();
          setOutOfStockItem({
            productName: product.name_ar,
            availableStock: product.stock_quantity || 0,
            requestedQty: qty,
          });
        }

        setQuery('');
        setResults([]);
        setIsDropdownOpen(false);
        inputRef.current?.focus();
      } finally {
        setTimeout(() => {
          isProcessingRef.current = false;
        }, 150);
      }
    },
    [addProductToCart, settings, inputRef]
  );

  // Direct Barcode Lookup handler on Enter / Scan
  const handleBarcodeSubmit = async (codeToSearch: string) => {
    const { multiplier, term } = parseBarcodeQuery(codeToSearch);
    if (!term) return;

    const now = Date.now();
    if (now - lastScanTimeRef.current < 250 || isProcessingRef.current) {
      return;
    }

    try {
      if (window.api?.products) {
        // 1. Direct barcode match
        let prod = await window.api.products.findByBarcode(term);

        // 2. Fallback to exact SKU or query match
        if (!prod) {
          const searchResults = await window.api.products.search(term, 5);
          if (searchResults.length === 1) {
            prod = searchResults[0];
          } else if (searchResults.length > 1) {
            // Show dropdown if multiple results
            setResults(searchResults);
            setIsDropdownOpen(true);
            setSelectedIndex(0);
            return;
          }
        }

        if (prod) {
          handleSelectProduct(prod, true, multiplier);
          return;
        }
      }

      playErrorBeep();
      showToast(`${t('product_not_found')} (${term})`, 'warning');
      setQuery('');
      setResults([]);
      setIsDropdownOpen(false);
      inputRef.current?.focus();
    } catch (err) {
      console.error('Barcode lookup error:', err);
    }
  };

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      if (isDropdownOpen && results.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
      }
    } else if (e.key === 'ArrowUp') {
      if (isDropdownOpen && results.length > 0) {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();

      const { multiplier } = parseBarcodeQuery(query);

      if (isDropdownOpen && results.length > 0 && results[selectedIndex]) {
        handleSelectProduct(results[selectedIndex], true, multiplier);
      } else if (query.trim()) {
        await handleBarcodeSubmit(query);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsDropdownOpen(false);
      setQuery('');
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const { multiplier } = parseBarcodeQuery(query);
    if (isDropdownOpen && results.length > 0 && results[selectedIndex]) {
      handleSelectProduct(results[selectedIndex], true, multiplier);
    } else if (query.trim()) {
      handleBarcodeSubmit(query);
    }
  };

  const hasReturns = items.some((i) => i.is_return || i.quantity < 0);
  const hasSales = items.some((i) => !i.is_return && i.quantity > 0);
  const isExchange = hasReturns && hasSales;

  return (
    <div
      className="flex-1 flex flex-col bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden relative"
      onClick={() => {
        inputRef.current?.focus();
      }}
    >
      {/* Header bar with badges */}
      <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="font-black text-sm text-slate-900">{t('items_in_cart')}</span>
          <span className="bg-blue-100 text-blue-800 text-xs font-black px-2.5 py-0.5 rounded-full border border-blue-200">
            {items.length} {tr('أسطر', 'lines')}
          </span>

          {isExchange && (
            <span className="bg-orange-100 text-orange-900 border border-orange-200 text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1">
              <ArrowLeftRight className="w-3 h-3 text-[#F97316]" />
              {tr('عملية استبدال مادة', 'Item exchange')}
            </span>
          )}
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              clearCart();
              inputRef.current?.focus();
            }}
            className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 px-2.5 py-1.5 rounded-xl transition-colors flex items-center gap-1 border border-transparent hover:border-rose-200"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{t('clear_cart')}</span>
          </button>
        )}
      </div>

      {/* Clean Falcons POS Cart Table with Grid Dividers */}
      <div ref={tableContainerRef} className="flex-1 overflow-y-auto">
        <table className="w-full text-start border-collapse table-fixed">
          {/* Table Headers: [رمز المادة (22%)] | [اسم المادة (38%)] | [الكمية (12%)] | [السعر (14%)] | [الصافي / الإجمالي (14%)] */}
          <thead className="bg-slate-100 text-xs font-bold text-slate-700 uppercase tracking-wider sticky top-0 backdrop-blur-xs border-b border-slate-300 z-10">
            <tr>
              <th className="px-3 py-3 w-[22%] text-center font-black border-e border-slate-200">{tr('رمز المادة', 'Item Code')}</th>
              <th className="px-4 py-3 w-[38%] text-start font-black border-e border-slate-200">{tr('اسم المادة', 'Item Name')}</th>
              <th className="px-3 py-3 w-[12%] text-center font-black border-e border-slate-200">{tr('الكمية', 'Qty')}</th>
              <th className="px-3 py-3 w-[14%] text-center font-black border-e border-slate-200">{tr('السعر', 'Price')}</th>
              <th className="px-4 py-3 w-[14%] text-end font-black">{tr('الصافي / الإجمالي', 'Net Total')}</th>
            </tr>
          </thead>

          <tbody>
            {/* Existing Cart Items (Alternate row shading with full grid cell borders) */}
            {items.map((item, idx) => {
              const isItemReturn = item.is_return || item.quantity < 0;
              const displayCode = item.barcode || item.sku || '-';

              return (
                <tr
                  key={`${item.product_id}-${isItemReturn ? 'ret' : 'sale'}-${idx}`}
                  className={`transition-colors border-b border-slate-200 ${
                    isItemReturn
                      ? 'bg-rose-50/70 hover:bg-rose-50'
                      : idx % 2 === 0
                      ? 'bg-white hover:bg-blue-50/20'
                      : 'bg-slate-50/60 hover:bg-blue-50/20'
                  }`}
                >
                  {/* 1. [رمز المادة] Item Code / Barcode (22%) */}
                  <td className="px-3 py-2 text-center align-middle border-e border-slate-200">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200 tracking-wide inline-block">
                      {displayCode}
                    </span>
                  </td>

                  {/* 2. [اسم المادة] Item Name (38%) */}
                  <td className="px-4 py-2 align-middle border-e border-slate-200">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900 leading-tight">
                        {item.name_ar}
                      </span>
                      {isItemReturn && (
                        <span className="bg-[#EF4444] text-white text-[10px] font-black px-1.5 py-0.5 rounded-md shrink-0">
                          {tr('مرتجع', 'Return')}
                        </span>
                      )}
                    </div>

                    {/* Promotions & Discounts Subline */}
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      {Boolean(item.bundles_applied && item.bundles_applied > 0) && (
                        <span className="bg-amber-50 text-amber-900 border border-amber-300 text-[10px] font-bold px-1.5 py-0.2 rounded inline-flex items-center gap-1 shadow-2xs">
                          <Zap className="w-2.5 h-2.5 text-amber-600 fill-amber-500" />
                          <span>
                            {tr('عرض باقة', 'Bundle offer')}: {item.bundles_applied} × ({item.promo_qty} {tr('بسعر', 'for')} {item.promo_price?.toFixed(2)})
                          </span>
                        </span>
                      )}

                      {Boolean(item.is_promo_active && item.promo_qty && (!item.bundles_applied || item.bundles_applied === 0) && !isItemReturn) && (
                        <span className="text-[10px] text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200 inline-flex items-center gap-1">
                          <Zap className="w-2.5 h-2.5 text-blue-600" />
                          <span>
                            {tr('عرض', 'Offer')}: {item.promo_qty} {tr('بسعر', 'for')} {item.promo_price?.toFixed(2)}{' '}
                            {settings.currency_symbol}
                          </span>
                        </span>
                      )}

                      {item.discount_amount > (item.promo_savings || 0) && (
                        <span className="text-emerald-700 font-bold bg-emerald-50 text-[10px] px-1.5 py-0.2 rounded inline-flex items-center gap-0.5 border border-emerald-200">
                          <Tag className="w-2.5 h-2.5 text-[#059669]" />
                          {tr('خصم', 'Discount')}: -{(item.discount_amount - (item.promo_savings || 0)).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* 3. [الكمية] Quantity (12%) - Clickable with hover effect */}
                  <td
                    className="px-3 py-2 text-center align-middle border-e border-slate-200 cursor-pointer hover:bg-blue-100/70 group transition-colors select-none"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingItem(item);
                      setIsQuantityModalOpen(true);
                    }}
                    title={tr('انقر لتعديل الكمية', 'Click to edit the quantity')}
                  >
                    <div className="flex items-center justify-center">
                      <span className="font-mono font-black text-sm text-blue-700 group-hover:text-blue-900 group-hover:scale-110 transition-transform px-2 py-0.5 rounded-md group-hover:bg-blue-50">
                        {Math.abs(item.quantity)}
                      </span>
                    </div>
                  </td>

                  {/* 4. [السعر] Unit Price (14%) */}
                  <td className="px-3 py-2 text-center align-middle border-e border-slate-200">
                    <span className="text-sm font-bold text-slate-800 font-mono">
                      {item.unit_price.toFixed(2)}
                    </span>
                  </td>

                  {/* 5. [الصافي / الإجمالي] Total (14%) */}
                  <td
                    className={`px-4 py-2 text-end font-black text-sm font-mono align-middle ${
                      isItemReturn ? 'text-[#EF4444]' : 'text-slate-900'
                    }`}
                  >
                    {item.line_total.toFixed(2)} {settings.currency_symbol}
                  </td>
                </tr>
              );
            })}

            {/* Dynamic Active Entry Row - Soft Highlight Background with Grid Borders & Seamless Transparent Input */}
            <tr
              ref={inputRowRef}
              className="bg-blue-50/40 hover:bg-blue-50/60 border-b border-slate-200 transition-colors"
            >
              {/* 1. رمز المادة (22%): Seamless Transparent Input Cell */}
              <td className="px-2 py-2 text-center align-middle relative border-e border-slate-200">
                <form onSubmit={handleFormSubmit} className="relative flex items-center justify-center w-full h-full">
                  <input
                    ref={inputRef}
                    data-barcode-input="true"
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleKeyDown}
                    className="w-full h-8 bg-transparent border-0 outline-none ring-0 focus:ring-0 focus:outline-none focus:border-0 shadow-none text-xs font-mono font-bold text-center text-slate-900 p-0 m-0"
                    autoFocus
                    autoComplete="off"
                  />

                  {/* Autocomplete Dropdown anchored relative to the input cell */}
                  {isDropdownOpen && results.length > 0 && (
                    <div
                      className={`absolute ${
                        items.length > 2 ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                      } start-0 w-80 bg-white rounded-xl shadow-2xl border border-slate-200 z-50 max-h-72 overflow-y-auto divide-y divide-slate-100 text-start animate-in fade-in zoom-in-95 duration-100`}
                    >
                      <div className="px-3 py-1.5 bg-slate-50 text-[11px] font-bold text-slate-500 flex justify-between items-center">
                        <span>
                          {tr('نتائج البحث', 'Search results')} ({results.length})
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {tr('Enter للاختيار • Esc للإلغاء', 'Enter to select • Esc to cancel')}
                        </span>
                      </div>
                      {results.map((product, idx) => (
                        <div
                          key={product.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectProduct(product, true, parsedQuery.multiplier);
                          }}
                          className={`px-3 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                            idx === selectedIndex ? 'bg-blue-50/90 text-blue-900 font-bold' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs text-slate-900 font-bold">{product.name_ar}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {product.primary_barcode || product.sku || tr('بدون باركود', 'No barcode')}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-mono font-bold text-emerald-700">
                              {product.selling_price.toFixed(2)} {settings.currency_symbol}
                            </span>
                            {idx === selectedIndex && (
                              <CornerDownLeft className="w-3.5 h-3.5 text-blue-600" />
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              </td>

              {/* 2. اسم المادة (38%): Clean Empty Cell */}
              <td className="px-4 py-2 align-middle border-e border-slate-200">
                &nbsp;
              </td>

              {/* 3. الكمية (12%): Multiplier indicator if typed, else clean empty */}
              <td className="px-3 py-2 text-center align-middle border-e border-slate-200">
                {parsedQuery.hasMultiplier ? (
                  <span className="font-mono text-xs font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                    ×{parsedQuery.multiplier}
                  </span>
                ) : (
                  <span className="text-slate-300 font-mono text-xs">-</span>
                )}
              </td>

              {/* 4. السعر (14%): Clean Empty Cell */}
              <td className="px-3 py-2 text-center align-middle border-e border-slate-200">
                <span className="font-mono text-xs text-slate-300">-</span>
              </td>

              {/* 5. الصافي / الإجمالي (14%): Clean Empty Cell */}
              <td className="px-4 py-2 text-end align-middle">
                <span className="font-mono text-xs text-slate-300">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Numpad Quantity Editing Modal */}
      <QuantityCalculatorModal
        isOpen={isQuantityModalOpen}
        onClose={() => {
          setIsQuantityModalOpen(false);
          setEditingItem(null);
          setTimeout(() => {
            inputRef.current?.focus();
          }, 50);
        }}
        item={editingItem}
        onConfirm={(newQty) => {
          if (editingItem) {
            updateQuantity(
              editingItem.product_id,
              newQty,
              editingItem.is_return,
              settings.tax_rate,
              settings.tax_enabled
            );
          }
          setIsQuantityModalOpen(false);
          setEditingItem(null);
          setTimeout(() => {
            inputRef.current?.focus();
          }, 50);
        }}
      />

      {/* Out of Stock Center Alert Modal */}
      <OutOfStockModal
        isOpen={outOfStockItem !== null}
        onClose={() => {
          setOutOfStockItem(null);
          setTimeout(() => {
            inputRef.current?.focus();
          }, 50);
        }}
        productName={outOfStockItem?.productName}
        availableStock={outOfStockItem?.availableStock}
        requestedQty={outOfStockItem?.requestedQty}
      />
    </div>
  );
};
