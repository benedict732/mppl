import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AccessibilityWidget } from '../AccessibilityWidget/AccessibilityWidget';

interface VisitorHeaderProps {
  alwaysSolid?: boolean;
}

const NAV_ITEMS = [
  { label: 'Beranda', to: '/' },
  { label: 'Beasiswa', to: '/beasiswa' },
  { label: 'Ormawa', to: '/ormawa' },
  { label: 'Pengumuman', to: '/kegiatan-agenda' },
  { label: 'Developer', to: '/tentang-kami' },
];

export const VisitorHeader: React.FC<VisitorHeaderProps> = ({ alwaysSolid = false }) => {
  const [isScrolled, setIsScrolled] = useState(alwaysSolid);
  const { pathname } = useLocation();

  useEffect(() => {
    if (alwaysSolid) {
      setIsScrolled(true);
      return;
    }
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [alwaysSolid]);

  const isMenuActive = (to: string): boolean => {
    if (to === '/') return pathname === '/';
    return pathname.startsWith(to);
  };

  const getDesktopLinkClass = (to: string): string => {
    const active = isMenuActive(to);
    if (isScrolled) {
      return active
        ? 'px-4 py-2 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition-all duration-300'
        : 'px-4 py-2 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition-all duration-300';
    }
    return active
      ? 'px-4 py-2 text-amber-300 font-extrabold rounded-xl drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] hover:bg-white/10 transition-all duration-300'
      : 'px-4 py-2 text-white hover:bg-white/15 rounded-xl font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)] transition-all duration-300';
  };

  const getMobileLinkClass = (to: string): string => {
    const active = isMenuActive(to);
    if (isScrolled) {
      return active
        ? 'px-3.5 py-1.5 bg-white text-[#0B1E36] font-bold rounded-xl shadow-sm transition-all duration-300 whitespace-nowrap'
        : 'px-3.5 py-1.5 text-blue-100/85 hover:text-white hover:bg-white/10 rounded-xl font-bold transition-all duration-300 whitespace-nowrap';
    }
    return active
      ? 'px-3.5 py-1.5 text-amber-300 font-extrabold rounded-xl drop-shadow-[0_1px_4px_rgba(0,0,0,0.75)] hover:bg-white/10 transition-all duration-300 whitespace-nowrap'
      : 'px-3.5 py-1.5 text-white hover:bg-white/15 rounded-xl font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)] transition-all duration-300 whitespace-nowrap';
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-50 border-b transition-all duration-300 ${
          isScrolled
            ? 'bg-[#0B1E36]/90 backdrop-blur-xl border-white/15 shadow-[0_8px_32px_rgba(11,30,54,0.35)]'
            : 'bg-linear-to-b from-[#071324]/70 via-[#071324]/35 to-transparent border-white/15'
        }`}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 lg:py-0 flex items-center justify-between gap-3">
          <Link
            to="/"
            className="flex items-center gap-2.5 sm:gap-3 px-2 sm:px-3 py-1.5 rounded-xl border border-transparent hover:border-white/20 hover:bg-white/10 transition min-w-0"
          >
            <img
              src="/logo.jpg"
              alt="Logo Kampus"
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain rounded-lg p-0.5 bg-white shadow-sm shrink-0"
            />
            <div className="min-w-0 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
              <span className="text-[9px] sm:text-[10px] text-amber-300 font-bold uppercase tracking-wider block truncate">
                UNIVERSITAS KATOLIK DE LA SALLE MANADO
              </span>
              <span className="text-xs sm:text-sm font-extrabold text-white tracking-tight block truncate">
                PORTAL KEMAHASISWAAN
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-1.5 text-xs font-semibold shrink-0">
            {NAV_ITEMS.map((item) => (
              <Link key={item.to} to={item.to} className={getDesktopLinkClass(item.to)}>
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Link
              to="/ormawa/login"
              className="px-2.5 sm:px-4 py-2 bg-[#0B1E36]/60 hover:bg-[#0B1E36]/80 backdrop-blur-sm text-white border border-white/25 text-[11px] sm:text-xs font-bold rounded-xl transition whitespace-nowrap"
            >
              Masuk Akun Ormawa
            </Link>
            <Link
              to="/biro/login"
              className="px-2.5 sm:px-4 py-2 bg-amber-400 hover:bg-amber-300 text-[#0B1E36] text-[11px] sm:text-xs font-extrabold rounded-xl shadow-sm transition whitespace-nowrap"
            >
              Masuk Akun Biro
            </Link>
          </div>
        </div>

        <nav className="flex lg:hidden items-center gap-1.5 px-4 sm:px-6 pb-2.5 overflow-x-auto text-xs font-semibold">
          {NAV_ITEMS.map((item) => (
            <Link key={item.to} to={item.to} className={getMobileLinkClass(item.to)}>
              {item.label}
            </Link>
          ))}
        </nav>
      </header>

      <AccessibilityWidget />
    </>
  );
};

export default VisitorHeader;