import React, { useState, useEffect } from 'react';
import {
  Building2,
  CalendarDays,
  LayoutGrid,
  BookmarkCheck,
  Menu,
  X,
  ChevronRight,
  PlusCircle,
  Shield,
  ShieldCheck,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Code2,
  Sparkles
} from 'lucide-react';
import { NavItemKey, AdminRole } from '../types';

export interface NavItem {
  key: NavItemKey;
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string | number;
  description?: string;
}

export interface NavbarProps {
  currentTab?: NavItemKey;
  onTabChange?: (key: NavItemKey) => void;
  brandName?: string;
  onAdminClick?: () => void;
  isAdminAuthenticated?: boolean;
  adminRole?: AdminRole;
  onAdminLogin?: (role: AdminRole) => void;
  onAdminLogout?: () => void;
  roomCount?: number;
}

export const NAV_ITEMS: NavItem[] = [
  {
    key: 'rooms',
    label: 'Rooms',
    href: '#rooms',
    icon: LayoutGrid,
    description: 'Explore and reserve available spaces',
  },
  {
    key: 'schedule',
    label: 'Schedule',
    href: '#schedule',
    icon: CalendarDays,
    description: 'View daily and weekly conference timeline',
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab = 'rooms',
  onTabChange,
  brandName = 'RoomReserve',
  onAdminClick,
  isAdminAuthenticated = false,
  adminRole = 'manager',
  onAdminLogin,
  onAdminLogout,
  roomCount = 0,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showAdminAuthModal, setShowAdminAuthModal] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState(false);
  const [authSuccess, setAuthSuccess] = useState(false);

  // Close modal on Escape key & Lock background scroll
  useEffect(() => {
    if (!showAdminAuthModal) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAdminAuthModal(false);
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showAdminAuthModal]);

  const handleNavClick = (key: NavItemKey, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (onTabChange) {
      onTabChange(key);
    }
    setIsMobileMenuOpen(false);
  };

  const handleAdminClick = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setIsMobileMenuOpen(false);

    // Always require password authentication when clicking the Admin button!
    setPasswordInput('');
    setShowPassword(false);
    setAuthError(false);
    setAuthSuccess(false);
    setShowAdminAuthModal(true);
  };

  const handleExitAdmin = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setIsMobileMenuOpen(false);
    if (onAdminLogout) {
      onAdminLogout();
    } else {
      handleNavClick('rooms');
    }
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = passwordInput.trim();
    const devPasswords = ['dev1234', 'dev', 'developer', 'superadmin'];
    const managerPasswords = ['admin1234', 'admin', '1234', 'manager'];

    let determinedRole: AdminRole | null = null;
    if (devPasswords.includes(trimmed)) {
      determinedRole = 'developer';
    } else if (managerPasswords.includes(trimmed)) {
      determinedRole = 'manager';
    }

    if (determinedRole) {
      const selectedRole = determinedRole;
      setAuthError(false);
      setAuthSuccess(true);
      setTimeout(() => {
        setShowAdminAuthModal(false);
        setAuthSuccess(false);
        if (onAdminLogin) {
          onAdminLogin(selectedRole);
        }
        if (onAdminClick) {
          onAdminClick();
        } else if (onTabChange) {
          onTabChange('admin');
        }
      }, 300);
    } else {
      setAuthError(true);
    }
  };

  const isAdminActive = currentTab === 'admin';

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-gray-200/80 bg-white/85 backdrop-blur-md transition-all duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">

            {/* Brand Logo & Name */}
            <div className="flex items-center gap-8">
              <a
                href="#"
                onClick={(e) => handleNavClick('rooms', e)}
                className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 rounded-lg p-1"
                aria-label={`${brandName} Home`}
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-orange-600 via-orange-500 to-amber-400 flex items-center justify-center text-white shadow-md shadow-orange-500/25 group-hover:scale-105 group-hover:shadow-orange-500/35 transition-all duration-200">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-lg text-gray-900 tracking-tight">
                    {brandName}
                  </span>
                  <span className="text-[11px] text-gray-500 font-medium -mt-0.5">
                    Conference Room Management
                  </span>
                </div>
              </a>

              {/* Desktop Navigation Links - Hidden when in Admin Portal */}
              {!isAdminActive ? (
                <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentTab === item.key;
                    const badgeValue = item.badge;

                    return (
                      <a
                        key={item.key}
                        href={item.href}
                        onClick={(e) => handleNavClick(item.key, e)}
                        className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-all duration-150 group ${isActive
                            ? 'text-orange-600 bg-orange-50/90 shadow-xs'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/80'
                          }`}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <Icon
                          className={`w-4 h-4 transition-colors ${isActive
                              ? 'text-orange-600'
                              : 'text-gray-400 group-hover:text-gray-700'
                            }`}
                        />
                        <span>{item.label}</span>

                        {/* Optional Badge Indicator */}
                        {badgeValue !== undefined && Number(badgeValue) > 0 && (
                          <span
                            className={`ml-0.5 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold rounded-full ${isActive
                                ? 'bg-orange-600 text-white'
                                : 'bg-gray-200 text-gray-700 group-hover:bg-gray-300'
                              }`}
                          >
                            {badgeValue}
                          </span>
                        )}

                        {/* Active highlight pill animation indicator */}
                        {isActive && (
                          <span className="absolute bottom-0 left-3.5 right-3.5 h-0.5 bg-orange-600 rounded-full" />
                        )}
                      </a>
                    );
                  })}
                </nav>
              ) : (
                <div className="hidden md:flex items-center gap-2">
                  {adminRole === 'developer' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold border border-blue-200 shadow-2xs">
                      <Code2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>Developer Mode</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold border border-emerald-200 shadow-2xs">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Facility Admin</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Exit Admin Button */}
            <div className="hidden md:flex items-center gap-3">
              {isAdminActive ? (
                <button
                  type="button"
                  onClick={handleExitAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-red-700 hover:text-red-900 bg-red-50 hover:bg-red-100 border border-red-200 transition-all active:scale-95 shadow-2xs cursor-pointer"
                  title="ออกจากโหมดผู้ดูแลระบบ กลับสู่หน้ารายการห้อง"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Exit</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleAdminClick}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-gray-700 hover:text-orange-600 bg-gray-100/90 hover:bg-orange-50 border border-gray-200 hover:border-orange-200 transition-all active:scale-95 shadow-2xs group cursor-pointer"
                  title="Admin Portal (ต้องใส่รหัสผ่าน)"
                >
                  <Lock className="w-3.5 h-3.5 text-gray-500 group-hover:text-orange-600 transition-colors" />
                  <span>Admin</span>
                </button>
              )}
            </div>

            {/* Mobile Menu Toggle Button */}
            <div className="flex items-center md:hidden gap-2">


              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                className="inline-flex items-center justify-center p-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-orange-500 transition-colors"
                aria-expanded={isMobileMenuOpen}
                aria-label="Toggle navigation menu"
              >
                {isMobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>

          </div>
        </div>

        {/* Mobile Navigation Dropdown Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-t border-gray-200/80 bg-white/95 backdrop-blur-lg animate-in slide-in-from-top-2 duration-200">
            <div className="px-4 pt-3 pb-4 space-y-1.5">
              {!isAdminActive ? (
                <>
                  {NAV_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const isActive = currentTab === item.key;
                    const badgeValue = item.badge;

                    return (
                      <a
                        key={item.key}
                        href={item.href}
                        onClick={(e) => handleNavClick(item.key, e)}
                        className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${isActive
                            ? 'bg-orange-50 text-orange-700 font-semibold'
                            : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className={`p-2 rounded-lg ${isActive
                                ? 'bg-orange-600 text-white'
                                : 'bg-gray-100 text-gray-600'
                              }`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col text-left">
                            <span className="font-semibold text-gray-900 leading-tight">
                              {item.label}
                            </span>
                            {item.description && (
                              <span className="text-xs text-gray-500 leading-tight mt-0.5">
                                {item.description}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {badgeValue !== undefined && Number(badgeValue) > 0 && (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold rounded-full bg-orange-100 text-orange-800">
                              {badgeValue}
                            </span>
                          )}
                          <ChevronRight className="w-4 h-4 text-gray-400" />
                        </div>
                      </a>
                    );
                  })}

                  {/* Mobile Book a Room button */}
                  <div className="pt-2 space-y-2">

                    {/* Mobile Admin Button */}
                    <button
                      type="button"
                      onClick={handleAdminClick}
                      className="w-full flex items-center justify-center gap-2 py-2 px-4 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-200 transition-colors cursor-pointer"
                    >
                      <Shield className="w-3.5 h-3.5 text-gray-600" />
                      <span>Admin Portal (ผู้ดูแลระบบ)</span>
                    </button>
                  </div>
                </>
              ) : (
                <div className="py-2 space-y-2.5">
                  <div className={`p-3 rounded-xl border text-xs font-bold flex items-center gap-2 ${adminRole === 'developer'
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}>
                    {adminRole === 'developer' ? (
                      <>
                        <Code2 className="w-4 h-4 text-blue-600" />
                        <span>Developer Console Mode</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        <span>Facility Admin Mode</span>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleExitAdmin}
                    className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>ออกจากระบบผู้ดูแล (Exit Admin)</span>
                  </button>
                </div>
              )}

              <div className="pt-3 mt-2 border-t border-gray-100 flex items-center justify-between px-2 text-xs text-gray-500">
                <span className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Live Status: {roomCount} ห้องในฐานข้อมูล
                </span>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Admin Password Authentication Modal - Mounted outside <header> */}
      {showAdminAuthModal && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-200"
          onClick={() => setShowAdminAuthModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-auth-modal-title"
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-gray-100 animate-in zoom-in-95 duration-200 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-orange-600 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/25">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 id="admin-auth-modal-title" className="font-bold text-gray-900 text-base">
                    เข้าสู่ระบบผู้ดูแล (Admin Access)
                  </h3>
                  <p className="text-xs text-gray-500">
                    ยืนยันตัวตนก่อนเข้าสู่หน้า Admin Console
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminAuthModal(false)}
                className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors cursor-pointer"
                aria-label="Close Modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Password Form */}
            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  รหัสผ่านผู้ดูแลระบบ (Admin Password)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    autoFocus
                    required
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value);
                      if (authError) setAuthError(false);
                    }}
                    placeholder="กรอกรหัสผ่านผู้ดูแลระบบ..."
                    className={`w-full pl-10 pr-10 py-2.5 text-xs rounded-xl border transition-all focus:outline-none focus:ring-2 ${authError
                        ? 'border-rose-400 focus:ring-rose-500 bg-rose-50/30'
                        : 'border-gray-200 focus:ring-orange-500 focus:border-orange-500 bg-gray-50/50 focus:bg-white'
                      }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Error feedback */}
                {authError && (
                  <div className="flex items-center gap-1.5 mt-2 text-rose-600 text-xs font-medium animate-in fade-in">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>รหัสผ่านไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง</span>
                  </div>
                )}

                {/* Success feedback */}
                {authSuccess && (
                  <div className="flex items-center gap-1.5 mt-2 text-emerald-600 text-xs font-bold animate-in fade-in">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>รหัสผ่านถูกต้อง กำลังเปิดหน้าผู้ดูแลระบบ...</span>
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowAdminAuthModal(false)}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-100 font-semibold text-xs transition-colors cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={authSuccess || !passwordInput}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-xs shadow-sm shadow-orange-600/25 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>เข้าสู่ระบบ</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
