import React from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, BarChart2, Map as MapIcon, Info, Box } from 'lucide-react';
import clsx from 'clsx';

const Layout: React.FC = () => {
  const location = useLocation();
  
  const navItems = [
    { path: '/', label: 'Overview' },
    { path: '/county/Durham', label: 'Detail' },
    { path: '/compare', label: 'Analysis' },
    { path: '/explore', label: 'Causality' },
    { path: '/about', label: 'About' },
  ];

  return (
    <div className="min-h-screen bg-white text-slate-800 font-sans selection:bg-slate-100">
      {/* Top Navigation Bar */}
      <nav className="w-full py-6 px-8 flex justify-between items-center max-w-7xl mx-auto">
          <div className="flex items-center gap-8">
            <Link to="/" className="text-xl font-bold tracking-tight text-slate-900">
              NC Analytics
            </Link>
            <div className="hidden sm:flex gap-6">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={clsx(
                    "text-sm font-medium transition-colors duration-200",
                    location.pathname === item.path || (item.path !== '/' && location.pathname.startsWith(item.path))
                      ? "text-slate-900"
                      : "text-slate-400 hover:text-slate-600"
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
          <div className="text-xs text-slate-300">2001-2022 Data</div>
      </nav>

      {/* Main Content */}
      <main className="w-full max-w-7xl mx-auto px-6 pb-12">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;

