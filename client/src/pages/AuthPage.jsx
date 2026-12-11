import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api, { errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function AuthPage({ mode }) {
  const isRegister = mode === 'register';
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (token) return <Navigate to="/" replace />;

  const update = (event) => {
    setForm({ ...form, [event.target.name]: event.target.value });
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (isRegister && form.name.trim().length < 2) {
      setError('Name must be at least 2 characters.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      setError('Enter a valid email address.');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      if (isRegister) {
        await api.post('/api/auth/register', {
          name: form.name.trim(),
          email: form.email,
          password: form.password,
        });
      }
      const { data } = await api.post('/api/auth/login', {
        email: form.email,
        password: form.password,
      });
      login(data);
      navigate('/', { replace: true });
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <Link className="brand auth-brand" to="/">Uptime Monitor<span>.</span></Link>
      <section className="auth-card">
        <div className="eyebrow">UPTIME MONITOR</div>
        <h1>{isRegister ? 'Create your account' : 'Welcome back'}</h1>
        <p className="muted">{isRegister ? 'Start keeping an eye on your sites.' : 'Sign in to see how your monitors are doing.'}</p>
        <form className="stack-form" onSubmit={submit} noValidate>
          {isRegister && (
            <label>
              Name
              <input name="name" value={form.name} onChange={update} autoComplete="name" required minLength={2} maxLength={50} />
            </label>
          )}
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={update} autoComplete="email" required />
          </label>
          <label>
            Password
            <input name="password" type="password" value={form.password} onChange={update} autoComplete={isRegister ? 'new-password' : 'current-password'} required minLength={8} />
          </label>
          {error && <div className="notice notice-error" role="alert">{error}</div>}
          <button className="button button-primary button-wide" disabled={loading}>
            {loading ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
        <p className="auth-switch">
         {isRegister ? 'Already have an account?' : 'New to Uptime Monitor?'}{' '}
          <Link to={isRegister ? '/login' : '/register'}>{isRegister ? 'Sign in' : 'Create an account'}</Link>
        </p>
      </section>
    </main>
  );
}
