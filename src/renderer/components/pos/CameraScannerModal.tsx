import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { Camera, X, AlertCircle, RefreshCw, Zap } from 'lucide-react';
import { useTranslation, trNow } from '../../i18n';

interface CameraScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

export const CameraScannerModal: React.FC<CameraScannerModalProps> = ({
  isOpen,
  onClose,
  onScan,
}) => {
  const { tr } = useTranslation();
  const [error, setError] = useState<string | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);
  const [hasScanned, setHasScanned] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const scannerContainerId = 'pos-camera-scanner-viewfinder';

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsInitializing(true);
    setError(null);
    setHasScanned(false);

    const startScanner = async () => {
      try {
        // Small delay to ensure the container element is in the DOM
        await new Promise((res) => setTimeout(res, 150));
        if (!isMounted) return;

        const scanner = new Html5Qrcode(scannerContainerId, {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        });

        scannerRef.current = scanner;

        const config = {
          fps: 15,
          qrbox: { width: 280, height: 160 },
          aspectRatio: 1.3333,
        };

        await scanner.start(
          { facingMode: 'environment' },
          config,
          (decodedText) => {
            if (!isMounted) return;
            setHasScanned(true);
            // Stop scanning and trigger callback
            scanner
              .stop()
              .catch((e) => console.warn('Scanner stop error', e))
              .finally(() => {
                onScan(decodedText);
              });
          },
          () => {
            // Ignore frame decode misses
          }
        );

        if (isMounted) {
          setIsInitializing(false);
        }
      } catch (err: any) {
        if (isMounted) {
          console.error('[CameraScanner] Start error:', err);
          setError(
            err.message?.includes('NotAllowedError') || err.name === 'NotAllowedError'
              ? trNow('يرجى السماح للتطبيق بالوصول إلى الكاميرا لمسح الباركود.', 'Please allow the app to use the camera to scan barcodes.')
              : trNow(
                  'تعذر تشغيل الكاميرا. يرجى التأكد من توصيل الكاميرا وتوفر الصلاحيات.',
                  'Could not start the camera. Make sure a camera is connected and access is allowed.'
                )
          );
          setIsInitializing(false);
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (scannerRef.current) {
        if (scannerRef.current.isScanning) {
          scannerRef.current.stop().catch(() => {});
        }
        scannerRef.current.clear();
        scannerRef.current = null;
      }
    };
  }, [isOpen]);

  const handleManualClose = () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      scannerRef.current.stop().catch(() => {});
    }
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleManualClose} title={tr('قارئ الباركود عبر الكاميرا', 'Camera Barcode Scanner')} maxWidth="md">
      <div className="flex flex-col gap-4">
        {/* Scanner Viewport */}
        <div className="relative w-full bg-slate-950 rounded-2xl overflow-hidden min-h-[300px] flex items-center justify-center border-2 border-slate-800 shadow-inner">
          {/* html5-qrcode target mount container */}
          <div id={scannerContainerId} className="w-full h-full" />

          {/* Reticle / Laser Line Overlay */}
          {!isInitializing && !error && !hasScanned && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              <div className="relative w-64 h-36 border-2 border-blue-400/70 rounded-xl bg-blue-500/5 shadow-[0_0_15px_rgba(59,130,246,0.3)] flex items-center justify-center">
                {/* Laser animation */}
                <div className="w-full h-0.5 bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)] animate-pulse" />
                <span className="absolute -bottom-6 text-[11px] font-bold text-white bg-slate-900/80 px-2.5 py-0.5 rounded-full backdrop-blur-xs">
                  {tr('ضع الباركود داخل الإطار', 'Place the barcode inside the frame')}
                </span>
              </div>
            </div>
          )}

          {/* Loading Indicator */}
          {isInitializing && !error && (
            <div className="absolute inset-0 bg-slate-950/90 flex flex-col items-center justify-center gap-3 text-slate-300">
              <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
              <span className="text-xs font-semibold">{tr('جاري تهيئة الكاميرا والعدسة...', 'Starting the camera...')}</span>
            </div>
          )}

          {/* Error Message Display */}
          {error && (
            <div className="absolute inset-0 bg-slate-950/95 p-6 flex flex-col items-center justify-center text-center gap-3 text-rose-300">
              <AlertCircle className="w-10 h-10 text-rose-500" />
              <span className="text-xs font-bold leading-relaxed">{error}</span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setError(null);
                  setIsInitializing(true);
                }}
                icon={<RefreshCw className="w-4 h-4" />}
                className="mt-2 text-white border-slate-700 hover:bg-slate-800"
              >
                {tr('إعادة المحاولة', 'Try again')}
              </Button>
            </div>
          )}

          {/* Success Flash */}
          {hasScanned && (
            <div className="absolute inset-0 bg-emerald-600/90 flex flex-col items-center justify-center gap-2 text-white animate-in zoom-in-95 duration-150">
              <Zap className="w-10 h-10 text-amber-300 animate-bounce" />
              <span className="text-sm font-black">{tr('تم قراءة الباركود بنجاح!', 'Barcode scanned!')}</span>
            </div>
          )}
        </div>

        {/* Footer info & Close */}
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <Camera className="w-4 h-4 text-blue-600" />
            <span>{tr('يدعم', 'Supports')} EAN-13, UPC, Code 128, QR</span>
          </div>

          <Button variant="outline" size="sm" onClick={handleManualClose} icon={<X className="w-4 h-4" />}>
            {tr('إلغاء', 'Cancel')}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
