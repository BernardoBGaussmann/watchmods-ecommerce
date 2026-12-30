import { useState, useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, traduzErro } from '../lib/supabase';
import { useAuth } from '../lib/auth';

const inputClass = 'w-full px-4 py-3 rounded-[var(--radius-lg)] border border-border bg-card text-fg focus:ring-2 focus:ring-gold focus:border-transparent transition-colors';
const labelClass = 'block text-sm font-medium text-fg mb-1';
const buttonClass = 'w-full py-3 bg-primary text-primary-foreground font-semibold rounded-[var(--radius-xl)] hover:bg-primary-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]';
const linkClass = 'text-primary hover:underline';

/** Estrutura comum das páginas de autenticação. */
function Shell({ title, subtitle, children }) {
  return (
    <section className="min-h-screen bg-bg py-16 px-6">
      <div className="max-w-md mx-auto">
        <h1 className="text-3xl font-bold text-fg mb-2">{title}</h1>
        {subtitle && <p className="text-muted mb-8">{subtitle}</p>}
        {children}
      </div>
    </section>
  );
}

function Notice({ kind = 'error', children }) {
  const success = kind === 'success';
  return (
    <p
      role={success ? 'status' : 'alert'}
      className={`mb-4 px-4 py-3 rounded-[var(--radius-lg)] text-sm ${success
        ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
        : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'}`}
    >
      {children}
    </p>
  );
}

function Field({ id, label, type = 'text', value, onChange, autoComplete, minLength }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        name={id}
        type={type}
        required
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        minLength={minLength}
        className={inputClass}
      />
    </div>
  );
}

function ConfigWarning() {
  return (
    <Notice>
      Login indisponível: configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_ANON_KEY</code> no <code>.env</code>.
    </Notice>
  );
}

export function Login() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from || '/minha-conta';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) return setError(traduzErro(err.message));
    navigate(from, { replace: true });
  };

  const google = async () => {
    setError(null);
    const callbackUrl = `${window.location.origin}/auth/callback`;
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: callbackUrl,
        queryParams: { next: from },
      },
    });
    if (err) setError(traduzErro(err.message));
  };

  if (loading) return <Shell title="Entrar"><p className="text-muted">Carregando...</p></Shell>;
  if (user) return <Navigate to={from} replace />;
  if (!supabase) return <Shell title="Entrar"><ConfigWarning /></Shell>;

  return (
    <Shell title="Entrar" subtitle="Acesse sua conta para acompanhar seus pedidos.">
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field id="email" label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field id="password" label="Senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Entrando...' : 'Entrar'}</button>
      </form>
      <button type="button" onClick={google} className="w-full mt-3 py-3 inline-flex items-center justify-center gap-2.5 border border-border text-fg font-medium rounded-[var(--radius-xl)] hover:bg-primary/10 transition-colors">
        {/* Logo oficial do Google em quatro cores, legível nos modos claro e escuro */}
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
          <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z" />
          <path fill="#FBBC05" d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z" />
          <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
        </svg>
        Continuar com Google
      </button>
      <p className="mt-6 text-sm text-muted">
        <Link to="/recuperar-senha" className={linkClass}>Esqueci minha senha</Link>
      </p>
      <p className="mt-2 text-sm text-muted">
        Não tem conta? <Link to="/criar-conta" className={linkClass}>Criar conta</Link>
      </p>
      <p className="mt-4 text-sm text-muted">
        Ou <Link to="/checkout" className={linkClass}>continue como visitante</Link>.
      </p>
    </Shell>
  );
}

export function Register() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const { data, error: err } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { nome },
        emailRedirectTo: `${window.location.origin}/entrar`,
      },
    });
    setBusy(false);
    if (err) return setError(traduzErro(err.message));
    // Com confirmação de e-mail ativa, o Supabase devolve usuário sem sessão.
    if (data.session) return navigate('/minha-conta', { replace: true });
    setInfo('Conta criada. Confira seu e-mail para confirmar antes de entrar.');
  };

  if (loading) return <Shell title="Criar conta"><p className="text-muted">Carregando...</p></Shell>;
  if (user) return <Navigate to="/minha-conta" replace />;
  if (!supabase) return <Shell title="Criar conta"><ConfigWarning /></Shell>;

  return (
    <Shell title="Criar conta" subtitle="Compre mais rápido e acompanhe seus pedidos.">
      {error && <Notice>{error}</Notice>}
      {info && <Notice kind="success">{info} <Link to="/entrar" className="underline">Entrar</Link></Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field id="nome" label="Nome" value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name" />
        <Field id="email" label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <Field id="password" label="Senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} />
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Criando...' : 'Criar conta'}</button>
      </form>
      <p className="mt-6 text-sm text-muted">
        Já tem conta? <Link to="/entrar" className={linkClass}>Entrar</Link>
      </p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/redefinir-senha`,
    });
    setBusy(false);
    if (err) return setError(traduzErro(err.message));
    setInfo('Se este e-mail estiver cadastrado, enviaremos um link para redefinir a senha.');
  };

  if (!supabase) return <Shell title="Recuperar senha"><ConfigWarning /></Shell>;

  return (
    <Shell title="Recuperar senha" subtitle="Enviaremos um link para você criar uma nova senha.">
      {error && <Notice>{error}</Notice>}
      {info && <Notice kind="success">{info}</Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field id="email" label="E-mail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Enviando...' : 'Enviar link'}</button>
      </form>
      <p className="mt-6 text-sm text-muted">
        <Link to="/entrar" className={linkClass}>Voltar para o login</Link>
      </p>
    </Shell>
  );
}

export function ResetPassword() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(traduzErro(err.message));
    navigate('/minha-conta', { replace: true });
  };

  if (loading) return <Shell title="Nova senha"><p className="text-muted">Carregando...</p></Shell>;
  if (!supabase) return <Shell title="Nova senha"><ConfigWarning /></Shell>;

  if (!user) {
    return (
      <Shell title="Nova senha" subtitle="O link de redefinição expirou ou já foi usado.">
        <Link to="/recuperar-senha" className={linkClass}>Pedir um novo link</Link>
      </Shell>
    );
  }

  return (
    <Shell title="Nova senha" subtitle="Escolha uma nova senha para sua conta.">
      {error && <Notice>{error}</Notice>}
      <form onSubmit={submit} className="space-y-4">
        <Field id="password" label="Nova senha" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" minLength={6} />
        <button type="submit" disabled={busy} className={buttonClass}>{busy ? 'Salvando...' : 'Salvar nova senha'}</button>
      </form>
    </Shell>
  );
}

export function AuthCallback() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const code = searchParams.get('code');
  const next = searchParams.get('next') || '/minha-conta';
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const handleCallback = async () => {
      // 1. PKCE flow: code in query params
      if (code) {
        try {
          const { error: err } = await supabase.auth.exchangeCodeForSession(code);
          if (err) throw err;
          navigate(next, { replace: true });
          return;
        } catch (err) {
          setError(traduzErro(err.message));
          setLoading(false);
          return;
        }
      }

      // 2. Implicit flow: tokens in hash fragment (#access_token=...)
      // supabase.auth.getSession() parses the hash automatically
      try {
        const { data: { session }, error: err } = await supabase.auth.getSession();
        if (err) throw err;
        if (session) {
          navigate(next, { replace: true });
          return;
        }
      } catch (err) {
        // ignore, fall through to error
      }

      // 3. Neither code nor session found
      setError('Não foi possível completar o login. Tente novamente.');
      setLoading(false);
    };

    handleCallback();
  }, [code, navigate, next]);

  if (loading) {
    return (
      <Shell title="Autenticando...">
        <p className="text-muted text-center">Processando login...</p>
      </Shell>
    );
  }
  if (error) {
    return (
      <Shell title="Erro no login">
        <Notice>{error}</Notice>
        <p className="text-center">
          <Link to="/entrar" className={linkClass}>Tentar novamente</Link>
        </p>
      </Shell>
    );
  }
  return null;
}
