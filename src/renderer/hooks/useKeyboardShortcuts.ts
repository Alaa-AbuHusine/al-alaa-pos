import { useEffect } from 'react';

interface ShortcutMap {
  onSearch?: () => void;
  onNewSale?: () => void;
  onReturnItem?: () => void;
  onToggleReturnMode?: () => void;
  onPayment?: () => void;
  onDiscount?: () => void;
  onDeleteLast?: () => void;
  onHoldSale?: () => void;
  onRecallSale?: () => void;
  onExchange?: () => void;
  onCloseModal?: () => void;
}

export function useKeyboardShortcuts(shortcuts: ShortcutMap, enabled = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;

      switch (e.key) {
        case 'F1':
          e.preventDefault();
          shortcuts.onSearch?.();
          break;
        case 'F2':
          e.preventDefault();
          shortcuts.onNewSale?.();
          break;
        case 'F3':
          e.preventDefault();
          if (shortcuts.onReturnItem) {
            shortcuts.onReturnItem();
          } else {
            shortcuts.onToggleReturnMode?.();
          }
          break;
        case 'F4':
          e.preventDefault();
          shortcuts.onPayment?.();
          break;
        case 'F6':
          e.preventDefault();
          shortcuts.onDiscount?.();
          break;
        case 'F7':
          e.preventDefault();
          shortcuts.onDeleteLast?.();
          break;
        case 'F8':
          e.preventDefault();
          shortcuts.onHoldSale?.();
          break;
        case 'F9':
          e.preventDefault();
          shortcuts.onRecallSale?.();
          break;
        case 'F10':
          e.preventDefault();
          shortcuts.onExchange?.();
          break;
        case 'Escape':
          shortcuts.onCloseModal?.();
          break;
      }

      // Alt+D hotkey for Delete Last Item
      if (e.altKey && (e.key === 'd' || e.key === 'D' || e.key === 'ي')) {
        e.preventDefault();
        shortcuts.onDeleteLast?.();
      }

      // Alt+R hotkey for Return Mode
      if (e.altKey && (e.key === 'r' || e.key === 'R' || e.key === 'ق')) {
        e.preventDefault();
        shortcuts.onToggleReturnMode?.();
      }

      // Alt+E hotkey for Exchange
      if (e.altKey && (e.key === 'e' || e.key === 'E' || e.key === 'ث')) {
        e.preventDefault();
        shortcuts.onExchange?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [shortcuts, enabled]);
}
