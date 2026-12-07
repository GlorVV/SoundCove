import { useState } from 'react';
import { errorMessage } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useTitle } from '../hooks.js';
import { ErrorBox } from '../components/Status.jsx';

export default function Account() {
  useTitle('Account');
  const { user, loading, login, logout } = useAuth();
  const [f, setF] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <p role="status">Loading…</p>;

  if (user) {
    return (
      <>
        <h1>Account</h1>
        <div className="table-wrap"><table><tbody>
          <tr><th>Username</th><td>{user.username}</td></tr>
          <tr><th>Email</th><td>{user.email}</td></tr>
          <tr><th>Role</th><td>{user.role}</td></tr>
        </tbody></table></div>
        <p><button type="button" onClick={logout}>Log out</button></p>
      </>
    );
  }

  async function submit(e) {
    e.preventDefault();
    setError(''); setBusy(true);
    try { await login(f.email, f.password); }
    catch (err) { setError(errorMessage(err)); }
    finally { setBusy(false); }
  }

  return (
    <>
      <h1>Log in</h1>
      <form onSubmit={submit} className="form">
        <label className="field">Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
        <label className="field">Password<input type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required maxLength={72} /></label>
        <button type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Log in'}</button>
      </form>
      {error && <ErrorBox message={error} />}
      <p className="hint">admin@admin.com 12345</p>
    </>
  );
}
