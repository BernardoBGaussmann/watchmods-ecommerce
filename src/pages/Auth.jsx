import { useState, useEffect } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase, traduzErro } from '../lib/supabase';
import { useAuth } from '../lib/auth';

const inputClass = 'w-full px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors';
const labelClass = 'block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1';
const buttonClass = 'w-full py-3 bg-purple-600 text-white font-semibold rounded-xl hover:bg-purple-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors';
const linkClass = 'text-purple-600 dark:text-purple-400 hover:underline';

/** Estrutura comum das páginas de autenticação. */
function Shell({ title, subtitle, children }) {
  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <div className="max-w-md mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">{title}</h1>
        {subtitle && <p className="text-gray-600 dark:text-gray-400 mb-8">{subtitle}</p>}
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
      className={`mb-4 px-4 py-3 rounded-lg text-sm ${success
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

  if (loading) return <Shell title="Entrar"><p className="text-gray-600 dark:text-gray-400">Carregando...</p></Shell>;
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
      <button type="button" onClick={google} className="w-full mt-3 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 font-medium rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
        Continuar com Google
      </button>
      <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">
        <Link to="/recuperar-senha" className={linkClass}>Esqueci minha senha</Link>
      </p>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
        Não tem conta? <Link to="/criar-conta" className={linkClass}>Criar conta</Link>
      </p>
      <p className="mt-4 text-sm text-gray-500 dark:text-gray-400">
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

  if (loading) return <Shell title="Criar conta"><p className="text-gray-600 dark:text-gray-400">Carregando...</p></Shell>;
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
      <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">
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
      <p className="mt-6 text-sm text-gray-600 dark:text-gray-400">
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

  if (loading) return <Shell title="Nova senha"><p className="text-gray-600 dark:text-gray-400">Carregando...</p></Shell>;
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
        <p className="text-gray-600 dark:text-gray-400 text-center">Processando login...</p>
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
