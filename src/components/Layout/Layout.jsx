import { useState } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { LuMenu, LuX, LuSun, LuMoon, LuChevronLeft } from 'react-icons/lu';
import './Layout.css';

export default function Layout({ children }) {
  const { t } = useTranslation();
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();

  const adminLinks = [
    { to: '/dashboard', emoji: '📊', label: t('common.dashboard') },
    { to: '/billing', emoji: '🧾', label: t('common.billing') },
    { to: '/inventory', emoji: '📦', label: t('common.inventory') },
    { to: '/tokens', emoji: '🎟️', label: t('common.tokens') },
    { to: '/expenses', emoji: '💸', label: t('common.expenses') },
    { to: '/customers', emoji: '👥', label: t('common.customers') },
    { to: '/sales', emoji: '📈', label: t('common.sales_history') },
    { to: '/settings', emoji: '⚙️', label: t('common.settings') },
  ];

  const billingLinks = [
    { to: '/billing', emoji: '🧾', label: t('common.billing') },
    { to: '/inventory', emoji: '📦', label: t('common.inventory') },
    { to: '/tokens', emoji: '🎟️', label: t('common.tokens') },
    { to: '/expenses', emoji: '💸', label: t('common.expenses') },
  ];

  const links = isAdmin() ? adminLinks : billingLinks;

  return (
    <div className={`layout ${collapsed ? 'sidebar-collapsed' : ''}`}>
      {/* Mobile overlay */}
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <Link to="/dashboard" className="brand" onClick={() => setSidebarOpen(false)}>
            <img src="/silambu_logo.png" alt="Silambu" className="brand-logo" />
            {!collapsed && <span className="brand-text">Sri Silambu Karupatti Coffee</span>}
          </Link>
          <button className="collapse-btn desktop-only" onClick={() => setCollapsed(!collapsed)} title={collapsed ? 'Expand' : 'Collapse'}>
            <LuChevronLeft className={collapsed ? 'rotated' : ''} />
          </button>
          <button className="close-btn mobile-only" onClick={() => setSidebarOpen(false)}>
            <LuX />
          </button>
        </div>

        <nav className="sidebar-nav">
          {links.map(link => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setSidebarOpen(false)}
              title={link.label}
            >
              <span className="nav-emoji" aria-hidden="true">{link.emoji}</span>
              {!collapsed && <span className="nav-label">{link.label}</span>}
              {!collapsed && <span className="nav-dot" aria-hidden="true" />}
            </NavLink>
          ))}
        </nav>

      </aside>

      {/* Main content */}
      <div className="main-wrapper">
        <header className="topbar">
          <button className="menu-btn mobile-only" onClick={() => setSidebarOpen(true)}>
            <LuMenu />
          </button>
          <div className="topbar-spacer" />
          <div className="topbar-right">
            <button className="theme-toggle" onClick={toggleTheme} title="Toggle theme">
              {theme === 'light' ? <LuMoon /> : <LuSun />}
            </button>
          </div>
        </header>
        <main className="main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
