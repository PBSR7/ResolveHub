import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Layers3,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Brand } from '../components/Layout';
import { ErrorMessage } from '../components/Common';
import { useAuth } from '../context/AuthContext';
import { useDocumentTitle } from '../hooks/useApiData';

export default function AuthPage({ mode = 'login' }) {
  const register = mode === 'register';
  useDocumentTitle(register ? 'Create account' : 'Sign in');
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { authenticate } = useAuth();
  const navigate = useNavigate();
  const change = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await authenticate(
        mode,
        register ? values : { email: values.email, password: values.password },
      );
      navigate('/', { replace: true });
    } catch (err) {
      setError(err.errors?.map((i) => i.message).join(' ') || err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <section className="auth-hero">
        <Brand />
        <div className="auth-hero-content">
          <div className="hero-mark">
            <Layers3 size={42} strokeWidth={1.6} />
          </div>
          <h1>
            Track issues.
            <br />
            Find solutions.
          </h1>
          <p>
            A clear, organized workspace to report problems, monitor progress, and resolve support
            requests.
          </p>
          <div className="hero-feature">
            <CheckCircle2 size={20} /> Every request, one place
          </div>
          <div className="hero-feature">
            <TrendingUp size={20} /> Track progress in real time
          </div>
          <div className="hero-feature">
            <ShieldCheck size={20} /> Secure, role-based access
          </div>
        </div>
        <div className="auth-decoration" />
      </section>
      <section className="auth-panel">
        <div className="auth-mobile-brand">
          <Brand />
        </div>
        <div className="auth-form">
          <h2>{register ? 'Create your account' : 'Welcome back'}</h2>
          <p>
            {register
              ? 'Get started with your support workspace.'
              : 'Sign in to manage your support tickets.'}
          </p>
          <ErrorMessage message={error} />
          <form onSubmit={submit}>
            {register && (
              <div className="field">
                <label htmlFor="name">Full name</label>
                <input
                  id="name"
                  name="name"
                  value={values.name}
                  onChange={change}
                  placeholder="Your name"
                  required
                  minLength={2}
                  maxLength={80}
                  autoComplete="name"
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                name="email"
                type="email"
                value={values.email}
                onChange={change}
                placeholder="you@example.com"
                required
                autoComplete="email"
              />
            </div>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="password-field">
                <input
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  value={values.password}
                  onChange={change}
                  placeholder={register ? 'At least 8 characters' : 'Enter password'}
                  required
                  minLength={register ? 8 : undefined}
                  maxLength={72}
                  autoComplete={register ? 'new-password' : 'current-password'}
                />
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => setVisible((v) => !v)}
                  aria-label={visible ? 'Hide password' : 'Show password'}
                >
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <button className="button primary auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="auth-switch">
            {register ? 'Already have an account?' : "Don't have an account?"}{' '}
            <Link to={register ? '/login' : '/register'}>
              {register ? 'Sign in' : 'Create an account'}
            </Link>
          </div>
        </div>
        <div className="auth-foot">ResolveHub · Support made simple</div>
      </section>
    </div>
  );
}
