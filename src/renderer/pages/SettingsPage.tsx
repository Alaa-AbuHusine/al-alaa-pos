import React, { useState, useEffect } from 'react';
import { useTranslation, Language } from '../i18n';
import { formatTime12h, toLocalDateString } from '../../shared/utils/dateTime';
import { useSettingsStore } from '../stores/settingsStore';
import { useUiStore } from '../stores/uiStore';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { SystemSettings } from '../../shared/types/models.types';
import { PrinterDevice } from '../../shared/types/printer.types';
import {
  Store,
  Percent,
  Database,
  Printer,
  Check,
  Download,
  Trash2,
  AlertTriangle,
  Globe,
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { t, tr, language, setLanguage } = useTranslation();
  const { settings, updateSettings, fetchSettings } = useSettingsStore();
  const { showToast } = useUiStore();

  const [formState, setFormState] = useState<SystemSettings>(settings);
  const [printers, setPrinters] = useState<PrinterDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [backupLoading, setBackupLoading] = useState(false);
  const [clearSalesLoading, setClearSalesLoading] = useState(false);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);

  useEffect(() => {
    setFormState(settings);
  }, [settings]);

  useEffect(() => {
    const loadPrinters = async () => {
      try {
        if (window.api?.printer) {
          const list = await window.api.printer.getPrinters();
          setPrinters(list);
        }
      } catch (err) {
        console.error('Failed to get printers', err);
      }
    };
    loadPrinters();
  }, []);

  const handleChange = (field: keyof SystemSettings, value: any) => {
    setFormState((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await updateSettings(formState);
      if (res.success) {
        showToast(t('settings_saved_success'), 'success');
      } else {
        showToast(res.error || t('error_occurred'), 'error');
      }
    } catch (err: any) {
      showToast(err?.message || t('error_occurred'), 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = (newLang: Language) => {
    setLanguage(newLang);
    showToast(newLang === 'ar' ? 'تم تحويل الواجهة إلى اللغة العربية' : 'Language switched to English', 'success');
  };

  const handleCreateBackup = async () => {
    setBackupLoading(true);
    try {
      if (window.api?.backup) {
        const res = await window.api.backup.createBackup();
        if (res.success) {
          showToast(
            language === 'ar'
              ? `تم إنشاء النسخة الاحتياطية بنجاح: ${res.filePath || ''}`
              : `Backup created successfully: ${res.filePath || ''}`,
            'success'
          );
        } else {
          showToast(res.error || t('error_occurred'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err?.message || t('error_occurred'), 'error');
    } finally {
      setBackupLoading(false);
    }
  };

  const handleClearSalesData = async () => {
    setClearSalesLoading(true);
    try {
      if (window.api?.sales) {
        const res = await window.api.sales.clearSalesData();
        if (res.success) {
          showToast(
            language === 'ar' ? 'تم تصفير العمليات والمبيعات بنجاح' : 'Sales transactions reset successfully',
            'success'
          );
          setIsConfirmClearOpen(false);
        } else {
          showToast(res.error || tr('فشل تصفير العمليات', 'Failed to reset transactions'), 'error');
        }
      }
    } catch (err: any) {
      showToast(err?.message || tr('فشل تصفير العمليات', 'Failed to reset transactions'), 'error');
    } finally {
      setClearSalesLoading(false);
    }
  };

  const handleTestPrint = async () => {
    try {
      if (window.api?.printer) {
        const now = new Date();
        await window.api.printer.printReceipt({
          storeName: formState.store_name,
          storeAddress: formState.store_address,
          storePhone: formState.store_phone,
          invoiceNumber: '000000',
          date: toLocalDateString(now),
          time: formatTime12h(now),
          cashierName: 'تجربة الطباعة',
          items: [
            {
              name: 'مادة تجريبية للطباعة',
              quantity: 1,
              unitPrice: 1.0,
              discount: 0,
              total: 1.0,
            },
          ],
          subtotal: 1.0,
          discountTotal: 0,
          taxTotal: 0,
          grandTotal: 1.0,
          paymentMethod: language === 'ar' ? 'نقداً' : 'Cash',
          paidAmount: 1.0,
          changeAmount: 0,
          currencySymbol: formState.currency_symbol || 'د.أ',
          footerMessageAr: formState.receipt_footer_ar,
          footerMessageEn: formState.receipt_footer_en,
          receiptWidth: formState.receipt_width,
        });
        showToast(language === 'ar' ? 'تم إرسال أمر الطباعة التجريبية' : 'Test print sent', 'info');
      }
    } catch (err: any) {
      showToast(err?.message || tr('تعذر الطباعة', 'Printing failed'), 'error');
    }
  };

  return (
    <div className="h-full w-full p-6 flex flex-col gap-6 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">{t('settings_title')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {language === 'ar'
              ? 'تخصيص لغة النظام، بيانات المتجر، الضرائب، الطابعات والنسخ الاحتياطي'
              : 'Configure system language, store details, taxes, printers, and backups'}
          </p>
        </div>

        <Button
          type="button"
          variant="primary"
          onClick={handleSave}
          loading={loading}
          icon={<Check className="w-5 h-5" />}
          className="font-bold shadow-md bg-[#1D4ED8] hover:bg-[#1E40AF]"
        >
          {t('save_settings_btn')}
        </Button>
      </div>

      {/* Main Settings Form Scrollable with pb-20 padding */}
      <div className="flex-1 overflow-y-auto pr-1">
        <form onSubmit={handleSave} className="grid grid-cols-2 gap-6 pb-20">
          {/* 1. Language Selection Card */}
          <div className="col-span-2 bg-white rounded-2xl border border-slate-300 shadow-sm p-5 flex flex-col gap-3">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Globe className="w-4 h-4 text-[#1D4ED8]" />
              <span>{t('system_language')}</span>
            </h3>

            <p className="text-xs text-slate-500">
              {t('select_language_desc')}
            </p>

            <div className="grid grid-cols-2 gap-4 max-w-lg mt-1">
              <button
                type="button"
                onClick={() => handleLanguageChange('ar')}
                className={`p-3.5 rounded-xl border font-bold text-sm flex items-center justify-between transition-all ${
                  language === 'ar'
                    ? 'bg-blue-50 border-blue-600 text-blue-900 shadow-xs'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{t('language_arabic')}</span>
                {language === 'ar' && <Check className="w-4 h-4 text-blue-600" />}
              </button>

              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`p-3.5 rounded-xl border font-bold text-sm flex items-center justify-between transition-all ${
                  language === 'en'
                    ? 'bg-blue-50 border-blue-600 text-blue-900 shadow-xs'
                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span>{t('language_english')}</span>
                {language === 'en' && <Check className="w-4 h-4 text-blue-600" />}
              </button>
            </div>
          </div>

          {/* 2. Store Details Card */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-5 flex flex-col gap-4">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Store className="w-4 h-4 text-[#1D4ED8]" />
              <span>{t('store_info')}</span>
            </h3>

            <Input
              label={t('store_name')}
              value={formState.store_name}
              onChange={(e) => handleChange('store_name', e.target.value)}
              required
            />

            <Input
              label={t('store_address')}
              value={formState.store_address}
              onChange={(e) => handleChange('store_address', e.target.value)}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                label={t('store_phone')}
                value={formState.store_phone}
                onChange={(e) => handleChange('store_phone', e.target.value)}
              />

              <Input
                label={t('currency_symbol')}
                value={formState.currency_symbol}
                onChange={(e) => handleChange('currency_symbol', e.target.value)}
              />
            </div>
          </div>

          {/* 3. Tax & Inventory Rules Card */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-5 flex flex-col gap-4">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Percent className="w-4 h-4 text-[#059669]" />
              <span>{t('tax_settings')}</span>
            </h3>

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <div className="font-bold text-xs text-slate-800">{t('tax_enabled')}</div>
                <div className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'تطبيق ضريبة المبيعات على الفواتير' : 'Apply sales tax to invoices'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={formState.tax_enabled}
                onChange={(e) => handleChange('tax_enabled', e.target.checked)}
                className="w-5 h-5 text-[#1D4ED8] rounded focus:ring-[#1D4ED8]"
              />
            </div>

            <Input
              label={t('tax_rate')}
              type="number"
              value={formState.tax_rate}
              onChange={(e) => handleChange('tax_rate', parseFloat(e.target.value) || 0)}
              disabled={!formState.tax_enabled}
            />

            <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200">
              <div>
                <div className="font-bold text-xs text-slate-800">{t('allow_negative_stock')}</div>
                <div className="text-[11px] text-slate-500">
                  {language === 'ar' ? 'السماح بإتمام البيع حتى لو كان المخزون غير كافٍ' : 'Allow sale even when stock is zero'}
                </div>
              </div>
              <input
                type="checkbox"
                checked={formState.allow_negative_stock}
                onChange={(e) => handleChange('allow_negative_stock', e.target.checked)}
                className="w-5 h-5 text-[#1D4ED8] rounded focus:ring-[#1D4ED8]"
              />
            </div>
          </div>

          {/* 4. Thermal Printer Settings Card */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2">
                <Printer className="w-4 h-4 text-[#F97316]" />
                <span>{t('printer_settings')}</span>
              </h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleTestPrint}
                className="text-xs"
              >
                {language === 'ar' ? 'طباعة تجريبية' : 'Test Print'}
              </Button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700">{language === 'ar' ? 'اسم الطابعة' : 'Printer Name'}</label>
              <select
                value={formState.printer_name}
                onChange={(e) => handleChange('printer_name', e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="">{language === 'ar' ? 'الطابعة الافتراضية للنظام' : 'System Default Printer'}</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName || p.name} {p.isDefault ? `(${language === 'ar' ? 'الافتراضية' : 'Default'})` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-bold text-slate-700">{t('receipt_width')}</label>
              <select
                value={formState.receipt_width}
                onChange={(e) => handleChange('receipt_width', e.target.value as '58mm' | '80mm')}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]"
              >
                <option value="58mm">58mm ({language === 'ar' ? 'الافتراضي / طابعات البلوتوث والمحمولة' : 'Default / Portable & Bluetooth'})</option>
                <option value="80mm">80mm ({language === 'ar' ? 'طابعات الفواتير الكبيرة' : 'Desktop 80mm Printers'})</option>
              </select>
            </div>

            <Input
              label={`${t('receipt_footer')} (${tr('العربية', 'Arabic')})`}
              value={formState.receipt_footer_ar}
              onChange={(e) => handleChange('receipt_footer_ar', e.target.value)}
            />

            <Input
              label={t('receipt_footer') + ' (English)'}
              value={formState.receipt_footer_en}
              onChange={(e) => handleChange('receipt_footer_en', e.target.value)}
            />
          </div>

          {/* 5. Backup & Maintenance Card */}
          <div className="bg-white rounded-2xl border border-slate-300 shadow-sm p-5 flex flex-col gap-4">
            <h3 className="font-bold text-sm text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-3">
              <Database className="w-4 h-4 text-indigo-600" />
              <span>{t('backup_settings')}</span>
            </h3>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col gap-2">
              <span className="text-xs font-bold text-slate-700">
                {language === 'ar' ? 'إنشاء نسخة احتياطية فورية' : 'Create Instant Backup'}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCreateBackup}
                loading={backupLoading}
                icon={<Download className="w-4 h-4" />}
                className="w-fit mt-1"
              >
                {t('create_backup_btn')}
              </Button>
            </div>

            {/* Clear Demo Sales Option */}
            <div className="p-4 bg-rose-50/60 rounded-xl border border-rose-200 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>{t('demo_reset_title')}</span>
              </div>
              <p className="text-xs text-rose-800">
                {t('demo_reset_desc')}
              </p>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setIsConfirmClearOpen(true)}
                icon={<Trash2 className="w-4 h-4" />}
                className="w-fit mt-1 font-bold"
              >
                {t('demo_reset_btn')}
              </Button>
            </div>
          </div>

          {/* Minimalist Text-Only Copyright */}
          <div className="col-span-2 text-center text-xs text-slate-400 font-normal py-4 select-none">
            © 2026 Al-Ala'a POS System. All rights reserved. | Developed by Ala'a Hakim
          </div>
        </form>
      </div>

      {/* Confirmation Dialog for Demo Reset */}
      <ConfirmDialog
        isOpen={isConfirmClearOpen}
        onClose={() => setIsConfirmClearOpen(false)}
        onConfirm={handleClearSalesData}
        title={t('demo_reset_title')}
        description={
          language === 'ar'
            ? 'هل أنت متأكد من مسح جميع الفواتير والمبيعات السابقة للبدء بتشغيل النظام الفعلي؟ سيتم الحفاظ على المنتجات والمستخدمين والمخزون.'
            : 'Are you sure you want to purge all demo sales and reset invoice numbers? Products, inventory, and users will be safely preserved.'
        }
        confirmText={language === 'ar' ? 'نعم، قم بتصفير العمليات' : 'Yes, Reset Transactions'}
        cancelText={t('cancel_btn')}
        variant="danger"
        loading={clearSalesLoading}
      />
    </div>
  );
};
