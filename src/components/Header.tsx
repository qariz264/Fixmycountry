import React, { useState } from 'react';
import { 
  ShieldAlert, 
  MapPin, 
  PlusCircle, 
  FileText, 
  Building2, 
  BarChart3, 
  UserCheck, 
  Languages, 
  Search, 
  Menu, 
  X,
  Sparkles,
  Map as MapIcon,
  User,
  LogOut,
  Award,
  Heart
} from 'lucide-react';
import { UserProfile } from '../types';
import { TAB_TO_PATH } from '../data/seoRoutes';

interface HeaderProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openReportModal: () => void;
  language: 'en' | 'sw';
  setLanguage: (lang: 'en' | 'sw') => void;
  user?: UserProfile;
  openAuthModal: () => void;
  openAiAssistant?: () => void;
  openSupportModal?: () => void;
  isDarkMode?: boolean;
  toggleDarkMode?: () => void;
  isAdminOverride?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  openReportModal,
  language,
  setLanguage,
  user,
  openAuthModal,
  openAiAssistant,
  openSupportModal,
  isAdminOverride = false
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isLoggedIn = Boolean(user);
  const userName = user?.name || (language === 'sw' ? 'Ingia' : 'Sign In');

  const isAdmin = isAdminOverride || user?.email?.toLowerCase() === 'stephenkariuki955@gmail.com';

  const navItems = [
    { id: 'landing', label: language === 'sw' ? 'Nyumbani' : 'Home' },
    { id: 'feed', label: language === 'sw' ? 'Ripoti za Umma' : 'Public Feed' },
    { id: 'anonymous', label: language === 'sw' ? '🔒 Ripoti za Siri' : '🔒 Whistleblower' },
    { id: 'map', label: language === 'sw' ? 'Ramani' : 'Interactive Map' },
    { id: 'directory', label: language === 'sw' ? 'Mamlaka' : 'Authority Directory' },
    { id: 'analytics', label: language === 'sw' ? 'Takwimu' : 'Analytics' },
    { id: 'about', label: language === 'sw' ? 'Kuhusu Sisi' : 'About Us' },
    ...(isAdmin ? [{ id: 'admin', label: language === 'sw' ? 'Usimamizi' : 'Admin Panel' }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80 transition-colors shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          
          {/* Logo & Brand */}
          <a
            href={TAB_TO_PATH.landing}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                setActiveTab('landing');
              }
            }}
            className="flex items-center space-x-3 cursor-pointer shrink-0"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-700 to-teal-500 text-white flex items-center justify-center shadow-md shadow-teal-700/20">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center space-x-1.5">
                <span className="font-bold text-xl tracking-tight text-slate-900">
                  FixMy<span className="text-teal-600">Country</span>
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-medium -mt-0.5 hidden sm:block">
                {language === 'sw' ? 'Jukwaa la Raia la Kuripoti na Kuboresha Miundombinu' : 'Civic Infrastructure Reporting & Resolution'}
              </p>
            </div>
          </a>

          {/* Desktop Navigation Links */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center space-x-1">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={TAB_TO_PATH[item.id] || '/'}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                    e.preventDefault();
                    setActiveTab(item.id);
                  }
                }}
                className={`h-9 px-2.5 flex items-center justify-center rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                  activeTab === item.id
                    ? 'bg-teal-50 text-teal-800 border border-teal-200/60'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Action Buttons & Profile Controls (Perfectly Aligned at h-9) */}
          <div className="hidden md:flex items-center space-x-2.5">
            
            {/* AI Assistant Quick Trigger */}
            <button
              onClick={openAiAssistant}
              className="h-9 w-9 flex items-center justify-center rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-colors border border-slate-200 shrink-0"
              title="Fixy AI Civic Assistant"
            >
              <Sparkles className="w-4 h-4 text-amber-500 animate-pulse" />
            </button>

            {/* Language Switcher */}
            <button
              onClick={() => setLanguage(language === 'en' ? 'sw' : 'en')}
              className="h-9 px-3 flex items-center justify-center space-x-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 transition-colors bg-slate-50 shrink-0"
            >
              <Languages className="w-3.5 h-3.5 text-teal-600" />
              <span>{language === 'en' ? 'SW' : 'EN'}</span>
            </button>

            {/* User Profile / Login */}
            <button
              onClick={openAuthModal}
              className="h-9 px-3 flex items-center justify-center space-x-2 rounded-xl bg-slate-100 text-slate-800 hover:bg-slate-200 transition-colors text-xs font-bold border border-slate-200 shrink-0"
            >
              <div className="w-5 h-5 rounded-md bg-teal-700 text-white flex items-center justify-center text-[10px] font-extrabold">
                {isLoggedIn ? user?.name.charAt(0) : <User className="w-3 h-3" />}
              </div>
              <span className="max-w-[110px] truncate">
                {isLoggedIn ? user?.name : (language === 'sw' ? 'Ingia' : 'Sign In')}
              </span>
            </button>

            {/* Support Us Button */}
            {openSupportModal && (
              <button
                onClick={openSupportModal}
                className="h-9 px-3 flex items-center justify-center space-x-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 border border-amber-300 transition-colors text-xs font-bold shrink-0"
                title="Support system maintenance"
              >
                <Heart className="w-3.5 h-3.5 text-amber-600 fill-amber-500/20" />
                <span>{language === 'sw' ? 'Tusaidie' : 'Support Us'}</span>
              </button>
            )}

            {/* Report Issue Main CTA */}
            <button
              onClick={openReportModal}
              className="h-9 px-4 flex items-center justify-center space-x-1.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-md shadow-teal-700/20 transition-all hover:scale-[1.02] active:scale-[0.98] shrink-0"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{language === 'sw' ? 'Ripoti Tatizo' : 'Report Issue'}</span>
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="flex md:hidden items-center space-x-2">
            {openSupportModal && (
              <button
                onClick={openSupportModal}
                className="p-2 rounded-lg bg-amber-500/10 text-amber-800 font-bold text-xs flex items-center space-x-1 border border-amber-300"
              >
                <Heart className="w-3.5 h-3.5 fill-amber-500/30 text-amber-600" />
                <span>{language === 'sw' ? 'Tusaidie' : 'Support'}</span>
              </button>
            )}
            <button
              onClick={openReportModal}
              className="p-2 rounded-lg bg-teal-700 text-white font-bold text-xs flex items-center space-x-1"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{language === 'sw' ? 'Ripoti' : 'Report'}</span>
            </button>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-2">
          {navItems.map((item) => (
            <a
              key={item.id}
              href={TAB_TO_PATH[item.id] || '/'}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }
              }}
              className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
                activeTab === item.id
                  ? 'bg-teal-50 text-teal-800 font-bold border border-teal-200/60'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </a>
          ))}
          <a
            href={TAB_TO_PATH.terms}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                setActiveTab('terms');
                setMobileMenuOpen(false);
              }
            }}
            className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold ${
              activeTab === 'terms'
                ? 'bg-teal-50 text-teal-800 font-bold border border-teal-200/60'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            {language === 'sw' ? 'Masharti na Vigezo' : 'Terms & Conditions'}
          </a>
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={() => setLanguage(language === 'en' ? 'sw' : 'en')}
              className="flex items-center space-x-2 text-xs font-bold text-slate-700"
            >
              <Languages className="w-4 h-4 text-teal-600" />
              <span>Language: {language === 'en' ? 'English (Switch to SW)' : 'Kiswahili (Switch to EN)'}</span>
            </button>
            <button
              onClick={() => {
                openAuthModal();
                setMobileMenuOpen(false);
              }}
              className="text-xs font-bold text-teal-700"
            >
              {isLoggedIn ? `Profile (${user?.name})` : (language === 'sw' ? 'Ingia / Sajili' : 'Sign In / Register')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
