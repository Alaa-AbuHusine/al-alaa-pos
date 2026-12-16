import React, { useState, useRef, useEffect } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useTranslation, localizeMessage } from '../i18n';
import { Button } from '../components/common/Button';
import { Input } from '../components/common/Input';
import {
  Sparkles,
  ShieldCheck,
  TrendingUp,
  Delete,
  Globe,
} from 'lucide-react';
import retailTeamImg from '../assets/retail_team.jpg';
import storeLogo from '../assets/logo.png';

export const LoginPage: React.FC = () => {
  const { login } = useAuthStore();
  const { t, tr, language, setLanguage } = useTranslation();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [activeField, setActiveField] = useState<'username' | 'password'>('username');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const usernameInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  // Lock html and body overflow to eliminate all scrollbars
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
    };
  }, []);

  const handleNumpadDigit = (digit: string) => {
    if (activeField === 'username') {
      setUsername((prev) => prev + digit);
      usernameInputRef.current?.focus();
    } else {
      setPassword((prev) => prev + digit);
      passwordInputRef.current?.focus();
    }
  };

  const handleNumpadBackspace = () => {
    if (activeField === 'username') {
      setUsername((prev) => (prev.length > 0 ? prev.slice(0, -1) : ''));
      usernameInputRef.current?.focus();
    } else {
      setPassword((prev) => (prev.length > 0 ? prev.slice(0, -1) : ''));
      passwordInputRef.current?.focus();
    }
  };

  const handleNumpadClear = () => {
    if (activeField === 'username') {
      setUsername('');
      usernameInputRef.current?.focus();
    } else {
      setPassword('');
      passwordInputRef.current?.focus();
    }
  };

  const handleSwitchToPassword = () => {
    setActiveField('password');
    passwordInputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError(t('fill_required_fields'));
      return;
    }

    setError(null);
    setLoading(true);

    const res = await login({ username: username.trim(), password });
    if (!res.success) {
      setError(
        res.error ||
          tr(
            'فشل تسجيل الدخول. يرجى التأكد من الرقم الوظيفي وكلمة المرور',
            'Login failed. Please check your employee ID and password'
          )
      );
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 h-screen w-screen overflow-hidden flex flex-col items-center justify-center bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0F172A] p-4 select-none m-0">
      {/* Static Ambient Subtle Glow Blobs */}
      <div className="absolute -top-32 -right-32 w-[550px] h-[550px] bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-32 -left-32 w-[600px] h-[600px] bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/4 left-1/3 w-[350px] h-[350px] bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.03)_1px,transparent_1px)] [background-size:24px_24px] pointer-events-none" />

      {/* Modern Split-Panel White Card Container (Enlarged & Ergonomic) */}
      <div className="w-full max-w-5xl lg:max-w-6xl max-h-[92vh] bg-white rounded-3xl shadow-2xl shadow-black/60 border border-slate-700/30 overflow-hidden grid grid-cols-1 md:grid-cols-12 z-10 my-auto">
        {/* Left Side: Branding & Login Form with Large Touch Numpad (7 columns on desktop) */}
        <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between bg-white overflow-hidden">
          <div>
            {/* Header Branding with Clean Compact Logo */}
            <div className="flex items-center gap-3.5 mb-3.5">
              <img
                src={storeLogo}
                alt="متجر العلاء - Al-Alaa Store"
                className="h-12 sm:h-14 max-h-16 w-auto object-contain shrink-0 drop-shadow-xs"
              />
              <div className="flex flex-col justify-center">
                <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight">
                  {t('app_name')}
                </h1>
                <p className="text-xs sm:text-[13px] font-semibold text-slate-500 mt-0.5">{t('app_subtitle')}</p>
              </div>

              {/* Language switch, so the screen can be changed before logging in */}
              <button
                type="button"
                onClick={() => setLanguage(language === 'ar' ? 'en' : 'ar')}
                className="ms-auto self-start flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                title={tr('تغيير اللغة', 'Change language')}
              >
                <Globe className="w-4 h-4 text-blue-600" />
                <span>{language === 'ar' ? 'English' : 'العربية'}</span>
              </button>
            </div>

            {/* Error Notification */}
            {error && (
              <div className="mb-3 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-sm font-bold rounded-2xl text-center">
                {localizeMessage(error)}
              </div>
            )}

            {/* Login Form with In-Field Placeholders & Touch Numpad */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 sm:gap-3">
              {/* Vertical Stack: 1. Employee ID (Clean Centered In-Field Placeholder) */}
              <div
                onClick={() => {
                  setActiveField('username');
                  usernameInputRef.current?.focus();
                }}
                className="w-full cursor-pointer"
              >
                <Input
                  ref={usernameInputRef}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onFocus={() => setActiveField('username')}
                  placeholder={language === 'ar' ? 'الرقم الوظيفي' : 'Employee ID'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className={`w-full h-11 sm:h-12 text-base sm:text-lg font-mono font-bold tracking-wider rounded-xl px-4 text-center placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal ${
                    activeField === 'username'
                      ? 'border-[#1D4ED8] bg-blue-50/40 ring-3 ring-[#1D4ED8]/15 shadow-2xs'
                      : 'border-slate-300 bg-slate-50/60'
                  }`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSwitchToPassword();
                    }
                  }}
                  required
                  autoFocus
                />
              </div>

              {/* Vertical Stack: 2. Password (Clean Centered In-Field Placeholder) */}
              <div
                onClick={() => {
                  setActiveField('password');
                  passwordInputRef.current?.focus();
                }}
                className="w-full cursor-pointer"
              >
                <Input
                  ref={passwordInputRef}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setActiveField('password')}
                  placeholder={language === 'ar' ? 'كلمة المرور' : 'Password'}
                  className={`w-full h-11 sm:h-12 text-base sm:text-lg tracking-widest rounded-xl px-4 text-center placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal ${
                    activeField === 'password'
                      ? 'border-[#1D4ED8] bg-blue-50/40 ring-3 ring-[#1D4ED8]/15 shadow-2xs'
                      : 'border-slate-300 bg-slate-50/60'
                  }`}
                  required
                />
              </div>

              {/* Sleek On-Screen Touch Numeric Keypad (Underneath Inputs, LTR) */}
              <div className="w-full bg-slate-50/90 p-2.5 sm:p-3 rounded-2xl border border-slate-200 shadow-2xs">
                <div dir="ltr" className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
                    <button
                      key={digit}
                      type="button"
                      onClick={() => handleNumpadDigit(digit)}
                      className="h-10 sm:h-11 bg-white hover:bg-slate-100 active:bg-blue-50 active:border-blue-400 border border-slate-300 rounded-xl text-lg sm:text-xl font-black font-mono text-slate-900 shadow-2xs flex items-center justify-center cursor-pointer transition-all active:scale-95"
                    >
                      {digit}
                    </button>
                  ))}

                  {/* Clear Button */}
                  <button
                    type="button"
                    onClick={handleNumpadClear}
                    className="h-10 sm:h-11 bg-rose-50 hover:bg-rose-100 active:bg-rose-200 border border-rose-200 rounded-xl text-xs sm:text-sm font-black text-rose-700 shadow-2xs flex items-center justify-center cursor-pointer transition-all active:scale-95"
                  >
                    {tr('مسح', 'Clear')} (C)
                  </button>

                  {/* Zero */}
                  <button
                    type="button"
                    onClick={() => handleNumpadDigit('0')}
                    className="h-10 sm:h-11 bg-white hover:bg-slate-100 active:bg-blue-50 active:border-blue-400 border border-slate-300 rounded-xl text-lg sm:text-xl font-black font-mono text-slate-900 shadow-2xs flex items-center justify-center cursor-pointer transition-all active:scale-95"
                  >
                    0
                  </button>

                  {/* Backspace */}
                  <button
                    type="button"
                    onClick={handleNumpadBackspace}
                    className="h-10 sm:h-11 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 border border-slate-300 rounded-xl text-slate-700 shadow-2xs flex items-center justify-center cursor-pointer transition-all active:scale-95"
                    title={tr('تراجع', 'Backspace')}
                  >
                    <Delete className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                </div>
              </div>

              {/* Balanced Submit Button */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={loading}
                className="w-full h-11 sm:h-12 font-black text-base sm:text-lg py-2.5 rounded-xl shadow-md hover:shadow-lg hover:bg-[#1E40AF] bg-[#1D4ED8] text-white cursor-pointer transition-all active:scale-[0.98]"
              >
                {t('login_btn')}
              </Button>
            </form>
          </div>
        </div>

        {/* Right Side: Retail Team Illustration & Floating Feature Badges (5 columns on desktop) */}
        <div className="md:col-span-5 relative bg-slate-950 flex flex-col justify-between p-8 sm:p-10 overflow-hidden">
          {/* Background Illustration Image */}
          <img
            src={retailTeamImg}
            alt="Retail Team"
            className="absolute inset-0 w-full h-full object-cover object-center opacity-90 select-none pointer-events-none"
          />

          {/* High-Contrast Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/40 to-slate-900/20 pointer-events-none" />

          {/* Top Floating Feature Badges (Gentle Continuous Vertical Bobbing) */}
          <div className="relative z-10 flex flex-wrap gap-2.5">
            <div className="backdrop-blur-md bg-white/20 border border-white/30 text-white text-xs font-bold px-3.5 py-2 rounded-2xl shadow-md flex items-center gap-2 animate-badge-float-1">
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>{tr('سرعة ودقة فائقة', 'Fast and accurate')}</span>
            </div>
            <div className="backdrop-blur-md bg-white/20 border border-white/30 text-white text-xs font-bold px-3.5 py-2 rounded-2xl shadow-md flex items-center gap-2 animate-badge-float-2">
              <ShieldCheck className="w-4 h-4 text-emerald-300" />
              <span>{tr('أمان وموثوقية', 'Secure and reliable')}</span>
            </div>
          </div>

          {/* Bottom Floating Feature Badge & Header */}
          <div className="relative z-10 flex flex-col gap-2.5 mt-auto pt-16">
            <div className="inline-flex items-center gap-2 bg-blue-600/90 text-white px-3.5 py-1.5 rounded-xl text-xs font-black w-fit shadow-md border border-blue-400/30 animate-badge-float-3">
              <TrendingUp className="w-4 h-4 text-amber-300" />
              <span>{language === 'ar' ? 'حلول إدارة متكاملة' : 'Integrated Management'}</span>
            </div>

            <h3 className="text-3xl sm:text-4xl font-black text-white leading-tight drop-shadow-md">
              {language === 'ar' ? 'شريكك في النجاح' : 'Your Partner in Success'}
            </h3>

            <p className="text-sm text-slate-200 font-medium leading-relaxed drop-shadow-sm">
              {language === 'ar'
                ? 'تجربة بيع سريعة، تنظيم دقيق للمخزون، وتقارير فورية تدعم نمو متجرك كل يوم.'
                : 'Fast checkout experience, accurate inventory tracking, and instant sales analytics to grow your store.'}
            </p>
          </div>
        </div>
      </div>

      {/* Login Screen Minimalist Copyright */}
      <footer className="absolute bottom-1.5 left-0 right-0 text-center text-xs text-slate-400 font-normal select-none pointer-events-none">
        <span>© 2026 Al-Ala'a POS System. All rights reserved. | Developed by Ala'a Hakim</span>
      </footer>
    </div>
  );
};
