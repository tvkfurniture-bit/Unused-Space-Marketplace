import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, publicConfig, isAdminOrOps, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    setMobileOpen(false);
    navigate('/');
  };

  const closeMenu = () => setMobileOpen(false);

  const socialItems = [
    { key: 'linkedin', label: 'LinkedIn', url: publicConfig.socialLinks.linkedin, short: 'in' },
    { key: 'x', label: 'X', url: publicConfig.socialLinks.x, short: 'X' },
    { key: 'instagram', label: 'Instagram', url: publicConfig.socialLinks.instagram, short: 'IG' },
    { key: 'facebook', label: 'Facebook', url: publicConfig.socialLinks.facebook, short: 'FB' }
  ].filter((s) => Boolean(s.url));

  return (
    <div className="app-shell">
      {publicConfig.maintenanceMode && (
        <div className="maintenance-banner">
          Scheduled maintenance active: new booking submissions are temporarily paused.
        </div>
      )}

      <header className="nav-header">
        <div className="container nav-inner">
          <Link to="/" className="brand-logo" onClick={closeMenu}>
            <span className="brand-mark" aria-hidden="true">
              <Building2 size={18} />
            </span>
            <span>{publicConfig.appName}</span>
          </Link>

          <nav className="nav-links" aria-label="Primary navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            <NavLink to="/spaces" className="nav-link">
              Browse Spaces
            </NavLink>
            <NavLink to="/how-it-works" className="nav-link">
              How It Works
            </NavLink>
            <NavLink to="/pricing" className="nav-link">
              Pricing
            </NavLink>
            <NavLink to="/list-space" className="nav-link">
              List Your Space
            </NavLink>
            <NavLink to="/support" className="nav-link">
              Support
            </NavLink>
          </nav>

          <div className="nav-actions">
            {user ? (
              <>
                <Link to="/dashboard" className="btn btn-outline btn-sm">
                  <LayoutDashboard size={15} />
                  Dashboard
                </Link>
                {isAdminOrOps && (
                  <Link to="/admin" className="btn btn-secondary btn-sm">
                    <ShieldCheck size={15} />
                    Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  className="btn btn-outline btn-sm"
                  title="Sign out"
                >
                  <LogOut size={15} />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-outline btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Get Started
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
          >
            {mobileOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>

        <div className={`mobile-drawer ${mobileOpen ? 'open' : ''}`}>
          <NavLink to="/" end className="nav-link" onClick={closeMenu}>
            Home
          </NavLink>
          <NavLink to="/spaces" className="nav-link" onClick={closeMenu}>
            Browse Spaces
          </NavLink>
          <NavLink to="/how-it-works" className="nav-link" onClick={closeMenu}>
            How It Works
          </NavLink>
          <NavLink to="/pricing" className="nav-link" onClick={closeMenu}>
            Pricing &amp; Commission
          </NavLink>
          <NavLink to="/list-space" className="nav-link" onClick={closeMenu}>
            List Your Space
          </NavLink>
          <NavLink to="/support" className="nav-link" onClick={closeMenu}>
            FAQs &amp; Support
          </NavLink>

          <hr style={{ border: 0, borderTop: '1px solid var(--border)', width: '100%' }} />

          {user ? (
            <>
              <Link to="/dashboard" className="btn btn-primary btn-block" onClick={closeMenu}>
                My Dashboard ({user.fullName.split(' ')[0]})
              </Link>
              {isAdminOrOps && (
                <Link to="/admin" className="btn btn-secondary btn-block" onClick={closeMenu}>
                  Admin Command Centre
                </Link>
              )}
              <button type="button" onClick={handleLogout} className="btn btn-outline btn-block">
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline btn-block" onClick={closeMenu}>
                Sign In
              </Link>
              <Link to="/register" className="btn btn-primary btn-block" onClick={closeMenu}>
                Create Account
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="app-main">{children}</main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand-logo" style={{ color: '#ffffff', marginBottom: 10 }}>
                <span className="brand-mark" aria-hidden="true">
                  <Building2 size={18} />
                </span>
                <span>{publicConfig.appName}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', color: '#94a3b8', maxWidth: 340 }}>
                Connecting property owners of idle godowns, garages, shop storage areas, and
                warehouses with verified renters seeking flexible storage.
              </p>
              {socialItems.length > 0 && (
                <div className="social-row">
                  {socialItems.map((s) => (
                    <a
                      key={s.key}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="social-icon-btn"
                      aria-label={s.label}
                      title={s.label}
                    >
                      <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>{s.short}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            <div>
              <h4 className="footer-heading">Marketplace</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/spaces">Browse Spaces</Link>
                </li>
                <li>
                  <Link to="/how-it-works">How It Works</Link>
                </li>
                <li>
                  <Link to="/pricing">Pricing &amp; Commission</Link>
                </li>
                <li>
                  <Link to="/list-space">List Your Space</Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="footer-heading">Company &amp; Help</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/about">About Us</Link>
                </li>
                <li>
                  <Link to="/support">FAQs &amp; Support</Link>
                </li>
                <li>
                  <Link to="/register">Register</Link>
                </li>
                <li>
                  <Link to="/login">Customer Sign In</Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="footer-heading">Legal &amp; Admin</h4>
              <ul className="footer-links">
                <li>
                  <Link to="/terms">Terms &amp; Conditions</Link>
                </li>
                <li>
                  <Link to="/privacy">Privacy Policy</Link>
                </li>
                <li>
                  <Link to="/admin/login">Admin Portal</Link>
                </li>
                {publicConfig.supportEmail && (
                  <li>
                    <a href={`mailto:${publicConfig.supportEmail}`}>
                      {publicConfig.supportEmail}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>
              &copy; {new Date().getUTCFullYear()} {publicConfig.appName}. Commission-based storage
              marketplace.
            </span>
            <span>{publicConfig.taxNote}</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
