import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  Plus,
  LogOut,
  Menu,
  X,
  LifeBuoy,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { initials } from '../utils/tickets';
import { Loading } from './Common';

export function Brand() {
  return (
    <div className="brand">
      <span className="brand-icon">
        <LifeBuoy size={25} strokeWidth={2.5} />
      </span>
      <span>
        Resolve<span className="brand-accent">Hub</span>
        <small>Support workspace</small>
      </span>
    </div>
  );
}
export default function Layout() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const link = ({ isActive }) => `nav-link ${isActive ? 'active' : ''}`;
  const ticketsLabel = user.role === 'admin' ? 'All tickets' : 'My tickets';
  const path = location.pathname;
  const crumbs =
    path === '/'
      ? [['Overview']]
      : path === '/tickets'
        ? [[ticketsLabel]]
        : path === '/tickets/new'
          ? [[ticketsLabel, '/tickets'], ['New ticket']]
          : path.startsWith('/tickets/')
            ? [[ticketsLabel, '/tickets'], ['Ticket details']]
            : [['Not found']];
  // Close the mobile drawer on navigation and with the Escape key.
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  return (
    <div className="app-layout">
      {open && (
        <button
          className="mobile-overlay"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        />
      )}
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <Brand />
        <button
          className="close-sidebar icon-button"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        >
          <X />
        </button>
        <button
          className="button primary sidebar-create"
          onClick={() => {
            setOpen(false);
            navigate('/tickets/new');
          }}
        >
          <Plus size={19} /> New ticket
        </button>
        <div className="nav-label">WORKSPACE</div>
        <nav>
          <NavLink to="/" end className={link} onClick={() => setOpen(false)}>
            <LayoutDashboard size={19} /> Overview
          </NavLink>
          <NavLink to="/tickets" className={link} onClick={() => setOpen(false)}>
            <Ticket size={19} /> {ticketsLabel}
          </NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="workspace-role">
            <ShieldCheck size={19} />
            <div>
              {user.role === 'admin' ? 'Admin workspace' : 'Personal workspace'}
              <small>{user.role === 'admin' ? 'Manage all tickets' : 'Track your requests'}</small>
            </div>
          </div>
          <button className="logout-button" onClick={logout}>
            <LogOut size={19} /> Sign out
          </button>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-button"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
            >
              <Menu />
            </button>
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Workspace</Link>
              {crumbs.map(([label, to]) => (
                <span key={label}>
                  <span className="crumb-sep">/</span>
                  {to ? <Link to={to}>{label}</Link> : <span aria-current="page">{label}</span>}
                </span>
              ))}
            </nav>
          </div>
          <div className="user-profile">
            <span className="avatar">{initials(user.name)}</span>
            <div>
              <strong>{user.name}</strong>
              <small>{user.role === 'admin' ? 'Administrator' : 'Member'}</small>
            </div>
          </div>
        </header>
        <main className="content" key={path}>
          <Suspense fallback={<Loading label="Loading…" />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="footer">ResolveHub · Issue management workspace</footer>
      </div>
    </div>
  );
}
