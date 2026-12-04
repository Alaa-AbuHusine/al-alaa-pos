import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useTranslation } from '../../i18n';
import { usePosCartStore } from '../../stores/posCartStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { useUiStore } from '../../stores/uiStore';
import { Product } from '../../../shared/types/models.types';
import { playScanBeep, playErrorBeep } from '../../utils/beep';
import { Search, Barcode, Plus, X } from 'lucide-react';

interface BarcodeSearchProps {
  inputRef?: React.RefObject<HTMLInputElement>;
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

export const BarcodeSearch: React.FC<BarcodeSearchProps> = ({ inputRef }) => {
  const { t } = useTranslation();
  const { addProductToCart } = usePosCartStore();
  const { settings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Product[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const localRef = useRef<HTMLInputElement>(null);
  const searchInput = inputRef || localRef;

  // 300ms debounce lock against rapid duplicate scan / Enter events
  const lastScanTimeRef = useRef<number>(0);
  const isProcessingRef = useRef<boolean>(false);

  const parsedQuery = parseBarcodeQuery(query);

  // Search debouncing for live dropdown
  useEffect(() => {
    const { term } = parseBarcodeQuery(query);
    if (!term) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        if (window.api?.products) {
          const prods = await window.api.products.search(term, 10);
          setResults(prods);
          setIsOpen(prods.length > 0);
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
      if (now - lastScanTimeRef.current < 300 || isProcessingRef.current) {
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
          showToast(res.message || t('out_of_stock'), 'error');
        } else {
          showToast(
            qty > 1
              ? `تمت إضافة (${qty}×) ${product.name_ar} إلى السلة`
              : `${t('item_added')}: ${product.name_ar}`,
            'success'
          );
        }

        setQuery('');
        setResults([]);
        setIsOpen(false);
        searchInput.current?.focus();
      } finally {
        setTimeout(() => {
          isProcessingRef.current = false;
        }, 150);
      }
    },
    [addProductToCart, settings, showToast, t, searchInput]
  );

  // Direct Barcode Lookup handler on Enter / Submit
  const handleBarcodeSubmit = async (codeToSearch: string) => {
    const { multiplier, term } = parseBarcodeQuery(codeToSearch);
    if (!term) return;

    const now = Date.now();
    if (now - lastScanTimeRef.current < 300 || isProcessingRef.current) {
      return;
    }

    try {
      if (window.api?.products) {
        // 1. Direct barcode match
        let prod = await window.api.products.findByBarcode(term);

        // 2. Fallback to SKU / query exact match
        if (!prod) {
          const searchResults = await window.api.products.search(term, 5);
          if (searchResults.length === 1) {
            prod = searchResults[0];
          } else if (searchResults.length > 1) {
            // If multiple results, show dropdown
            setResults(searchResults);
            setIsOpen(true);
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
      setIsOpen(false);
      searchInput.current?.focus();
    } catch (err) {
      console.error('Barcode lookup error:', err);
    }
  };

  const handleKeyDown = async (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();

      const { multiplier } = parseBarcodeQuery(query);

      if (isOpen && results.length > 0 && results[selectedIndex]) {
        handleSelectProduct(results[selectedIndex], true, multiplier);
      } else if (query.trim()) {
        await handleBarcodeSubmit(query);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const { multiplier } = parseBarcodeQuery(query);
    if (isOpen && results.length > 0 && results[selectedIndex]) {
      handleSelectProduct(results[selectedIndex], true, multiplier);
    } else if (query.trim()) {
      handleBarcodeSubmit(query);
    }
  };

  return (
    <div className="relative w-full">
      <form onSubmit={handleFormSubmit} className="relative flex items-center w-full">
        {/* Right Barcode / Search Icon & Multiplier Badge */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-600 flex items-center gap-2 pointer-events-none">
          <Barcode className="w-5 h-5" />
          {parsedQuery.hasMultiplier ? (
            <span className="bg-amber-500 text-white font-mono font-black text-xs px-2 py-0.5 rounded-lg shadow-2xs animate-pulse">
              ×{parsedQuery.multiplier}
            </span>
          ) : (
            <Search className="w-4 h-4 text-slate-400" />
          )}
        </div>

        {/* Clean Full-Width Input Field */}
        <input
          ref={searchInput}
          data-barcode-input="true"
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="امسح الباركود أو ابحث... (أو اكتب 10* للكميات الكبيرة)"
          className={`w-full h-14 bg-white border-2 ${
            parsedQuery.hasMultiplier ? 'border-amber-500 ring-4 ring-amber-500/10' : 'border-blue-500/40 focus:border-blue-600'
          } rounded-2xl pr-14 ${
            query ? 'pl-12' : 'pl-4'
          } text-base font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:ring-4 focus:ring-blue-500/10 shadow-xs transition-all`}
          autoFocus
          autoComplete="off"
        />

        {/* Clear Button (only when text is present) */}
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              searchInput.current?.focus();
            }}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 p-2 rounded-xl transition-colors"
            title="مسح النص"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {/* Instant Dropdown Search Results */}
      {isOpen && results.length > 0 && (
        <div className="absolute top-full mt-2 w-full bg-white rounded-2xl shadow-2xl border border-slate-200 z-40 max-h-96 overflow-y-auto overflow-hidden animate-in fade-in slide-in-from-top-2 duration-100 divide-y divide-slate-100">
          <div className="px-4 py-2 bg-slate-50 text-xs font-bold text-slate-500 flex justify-between items-center">
            <span>{t('search_results')}</span>
            <div className="flex items-center gap-2">
              {parsedQuery.hasMultiplier && (
                <span className="text-amber-700 bg-amber-100 px-2 py-0.5 rounded-md font-bold text-[11px]">
                  سيتم إضافة: {parsedQuery.multiplier} قطع
                </span>
              )}
              <span>{results.length} منتجات</span>
            </div>
          </div>
          {results.map((product, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <div
                key={product.id}
                onClick={() => handleSelectProduct(product, true, parsedQuery.multiplier)}
                onMouseEnter={() => setSelectedIndex(idx)}
                className={`flex items-center justify-between p-3.5 cursor-pointer transition-colors ${
                  isSelected ? 'bg-blue-50/80 text-blue-950' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                      isSelected ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 leading-tight">
                      {product.name_ar}
                      {parsedQuery.hasMultiplier && (
                        <span className="mr-2 text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded text-xs font-mono font-black">
                          (×{parsedQuery.multiplier})
                        </span>
                      )}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                      <span>SKU: {product.sku}</span>
                      {product.primary_barcode && <span>• باركود: {product.primary_barcode}</span>}
                      {product.category_name_ar && <span>• {product.category_name_ar}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-4 text-left">
                  <div className="text-right">
                    <span className="text-xs text-slate-400 font-medium block">
                      {t('stock_available')}:{' '}
                      <span
                        className={
                          product.stock_quantity <= product.low_stock_threshold
                            ? 'text-amber-600 font-bold'
                            : 'text-slate-700'
                        }
                      >
                        {product.stock_quantity}
                      </span>
                    </span>
                    <span className="text-base font-black text-blue-700">
                      {(product.selling_price * parsedQuery.multiplier).toFixed(2)} {settings.currency_symbol || 'د.أ'}
                      {parsedQuery.hasMultiplier && (
                        <span className="block text-[10px] text-slate-400 font-normal">
                          ({product.selling_price.toFixed(2)} للقطعة)
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
