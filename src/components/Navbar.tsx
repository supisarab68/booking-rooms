import React, { useState } from 'react';
import { 
  Building2, 
  CalendarDays, 
  LayoutGrid, 
  BookmarkCheck, 
  Menu, 
  X, 
  ChevronRight,
  Sparkles,
  PlusCircle
} from 'lucide-react';
import { NavItemKey } from '../types';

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
  badgeText?: string;
  myBookingsCount?: number;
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
  {
    key: 'my-bookings',
    label: 'My Bookings',
    href: '#my-bookings',
    icon: BookmarkCheck,
    badge: 2,
    description: 'Manage your active reservations',
  },
];

export const Navbar: React.FC<NavbarProps> = ({
  currentTab = 'rooms',
  onTabChange,
  brandName = 'RoomReserve',
  badgeText = 'Workplace',
  myBookingsCount = 2,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleNavClick = (key: NavItemKey, e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    if (onTabChange) {
      onTabChange(key);
    }
    setIsMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-gray-200/80 bg-white/85 backdrop-blur-md transition-all duration-200">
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
                <div className="flex items-center gap-2">
                  <span className="font-bold text-lg text-gray-900 tracking-tight">
                    {brandName}
                  </span>
                  {badgeText && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium tracking-wide uppercase rounded-full bg-orange-50 text-orange-700 border border-orange-200/70">
                      <Sparkles className="w-2.5 h-2.5 text-orange-500" />
                      {badgeText}
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-gray-500 font-medium -mt-0.5">
                  Conference Room Management
                </span>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-1" aria-label="Main Navigation">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = currentTab === item.key;
                const badgeValue = item.key === 'my-bookings' ? myBookingsCount : item.badge;

                return (
                  <a
                    key={item.key}
                    href={item.href}
                    onClick={(e) => handleNavClick(item.key, e)}
                    className={`relative inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold transition-all duration-150 group ${
                      isActive
                        ? 'text-orange-600 bg-orange-50/90 shadow-xs'
                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100/80'
                    }`}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon
                      className={`w-4 h-4 transition-colors ${
                        isActive 
                          ? 'text-orange-600' 
                          : 'text-gray-400 group-hover:text-gray-700'
                      }`}
                    />
                    <span>{item.label}</span>

                    {/* Optional Badge Indicator */}
                    {badgeValue !== undefined && Number(badgeValue) > 0 && (
                      <span
                        className={`ml-0.5 inline-flex items-center justify-center px-1.5 py-0.5 text-xs font-bold rounded-full ${
                          isActive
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
          </div>

          {/* Right Side / Quick Status & Book Room CTA */}
          <div className="hidden md:flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-gray-600 bg-gray-100/90 px-3 py-1.5 rounded-full border border-gray-200/80">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="font-medium text-gray-700">8 Rooms Free Now</span>
            </div>

            {/* Prominent Orange Book Room Button */}
            <button
              type="button"
              onClick={() => handleNavClick('book-room')}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm ${
                currentTab === 'book-room'
                  ? 'bg-orange-700 text-white ring-2 ring-orange-400/40 shadow-orange-600/25'
                  : 'bg-orange-600 hover:bg-orange-700 text-white shadow-orange-600/20 active:scale-95'
              }`}
            >
              <PlusCircle className="w-4 h-4" />
              <span>Book a Room</span>
            </button>
          </div>

          {/* Mobile Menu Toggle Button */}
          <div className="flex items-center md:hidden gap-2">
            <button
              type="button"
              onClick={() => handleNavClick('book-room')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-orange-600 text-white"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Book</span>
            </button>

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
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = currentTab === item.key;
              const badgeValue = item.key === 'my-bookings' ? myBookingsCount : item.badge;

              return (
                <a
                  key={item.key}
                  href={item.href}
                  onClick={(e) => handleNavClick(item.key, e)}
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-orange-50 text-orange-700 font-semibold'
                      : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                  }`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-lg ${
                        isActive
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
            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleNavClick('book-room')}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-bold bg-orange-600 text-white shadow-sm hover:bg-orange-700 transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Book a Conference Room</span>
              </button>
            </div>

            <div className="pt-3 mt-2 border-t border-gray-100 flex items-center justify-between px-2 text-xs text-gray-500">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Live Status: 8 Rooms Available
              </span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Navbar;
