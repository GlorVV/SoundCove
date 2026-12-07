import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import Logo from './Logo.jsx';

/** Content on the left, menu on the right. */
export default function Layout() {
  const { user } = useAuth();
  return (
    <div className="shell">
      <main id="main" className="main"><Outlet /></main>
      <aside className="menu">
        <Logo size={92} />
        <div className="brand">Sound Cove</div>
        <nav aria-label="Main menu">
          <NavLink to="/" end>Tracks</NavLink>
          <NavLink to="/library">Library</NavLink>
          <NavLink to="/community">Community</NavLink>
          <NavLink to="/upload">Upload</NavLink>
          <NavLink to="/account">{user ? user.username : 'Log in'}</NavLink>
        </nav>
      </aside>
    </div>
  );
}
