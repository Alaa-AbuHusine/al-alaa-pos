import { useEffect, useRef } from 'react';

interface BarcodeScannerOptions {
  onScan: (barcode: string) => void;
  minBarcodeLength?: number;
  maxKeyIntervalMs?: number;
  enabled?: boolean;
}

/**
 * Hook to capture high-speed HID USB barcode scanner keyboard input when focus is elsewhere on screen.
 * Hardware scanners type characters very quickly (< 30-50ms between keys) ending with Enter.
 */
export function useBarcodeScanner({
  onScan,
  minBarcodeLength = 3,
  maxKeyIntervalMs = 50,
  enabled = true,
}: BarcodeScannerOptions) {
  const bufferRef = useRef<string>('');
  const lastKeyTimeRef = useRef<number>(0);
  const lastScanTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      // If the user/scanner is already focused inside an input (e.g. the POS search box),
      // let the input's own onKeyDown/onSubmit handle it exclusively to prevent duplicate triggers.
      if (isInput) {
        bufferRef.current = '';
        return;
      }

      const currentTime = Date.now();
      const timeDiff = currentTime - lastKeyTimeRef.current;
      lastKeyTimeRef.current = currentTime;

      // Enter key marks end of barcode sequence
      if (e.key === 'Enter') {
        if (bufferRef.current.length >= minBarcodeLength) {
          const barcode = bufferRef.current.trim();
          bufferRef.current = '';

          // 300ms debounce guard against rapid duplicate scans
          if (currentTime - lastScanTimeRef.current < 300) {
            e.preventDefault();
            return;
          }
          lastScanTimeRef.current = currentTime;

          e.preventDefault();
          onScan(barcode);
          return;
        }
        bufferRef.current = '';
        return;
      }

      // If time between keystrokes is too long, reset buffer (was slow manual human typing)
      if (timeDiff > maxKeyIntervalMs && bufferRef.current.length > 0) {
        bufferRef.current = '';
      }

      // Collect single character keys (avoid Shift, Ctrl, Alt, F-keys)
      if (e.key.length === 1 && !e.ctrlKey && !e.altKey && !e.metaKey) {
        bufferRef.current += e.key;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onScan, minBarcodeLength, maxKeyIntervalMs, enabled]);
}
