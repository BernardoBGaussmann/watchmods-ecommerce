import { useState } from 'react';
import { adminMfaSetupStart, adminMfaSetupConfirm, adminMfaVerify, setMfaToken } from '../../api.js';
import { BTN_GHOST, BTN_PRIMARY, INPUT } from './ui';

export default function AdminMfaGate({ mode, onDone }) {
  const [step, setStep] = useState(mode === 'setup' ? 'start' : 'verify');
  const [setup, setSetup] = useState(null);
  const [code, setCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  async function startSetup() {
    setLoading(true); setError(null);
    try { setSetup(await adminMfaSetupStart()); setStep('confirm'); }
    catch (e) { setError(e.message); } finally { setLoading(false); }
  }

  async function confirmSetup(e) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      const res = await adminMfaSetupConfirm(code.trim());
      setMfaToken(res.mfaToken);
      setRecoveryCodes(res.recoveryCodes || []);
      setStep('recovery');
    } catch (e2) { setError(e2.message); } finally { setLoading(false); }
  }

  async function verify(e) {
    e.preventDefault();
    setLoading(true); setError(null);
    try {
      const res = await adminMfaVerify(code.trim());
      setMfaToken(res.mfaToken);
      onDone();
    } catch (e2) { setError(e2.message); } finally { setLoading(false); }
  }

  return (
    <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6 py-10">
      <div className="w-full max-w-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl p-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Verificação em 2 etapas</h1>

        {step === 'start' && (
          <>
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">Ative o MFA para proteger o painel admin. Você vai usar um app autenticador (Google Authenticator, Authy, etc.).</p>
            {error && <p role="alert" className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>}
            <button type="button" onClick={startSetup} disabled={loading} className={BTN_PRIMARY}>{loading ? 'Gerando...' : 'Configurar MFA'}</button>
          </>
        )}

        {step === 'confirm' && setup && (
          <form onSubmit={confirmSetup} className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">Adicione esta chave no seu app autenticador e digite o código de 6 dígitos.</p>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-900 p-3 text-sm">
              <p className="text-gray-500 dark:text-gray-400">Chave (se não usar QR/link):</p>
              <p className="font-mono break-all text-gray-900 dark:text-white">{setup.secret}</p>
              <p className="mt-2 text-gray-500 dark:text-gray-400">Link otpauth:</p>
              <p className="font-mono break-all text-xs text-gray-700 dark:text-gray-300">{setup.otpauthUrl}</p>
            </div>
            <div>
              <label htmlFor="mfa-code" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Código de 6 dígitos</label>
              <input id="mfa-code" value={code} onChange={(e) => setCode(e.target.value)} className={INPUT} inputMode="numeric" autoComplete="one-time-code" required />
            </div>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <button type="submit" disabled={loading} className={BTN_PRIMARY}>{loading ? 'Confirmando...' : 'Ativar MFA'}</button>
          </form>
        )}

        {step === 'recovery' && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">MFA ativado. Guarde estes códigos de recuperação em local seguro. Cada um só pode ser usado uma vez.</p>
            <div className="rounded-lg bg-gray-50 dark:bg-gray-900 p-3 font-mono text-sm text-gray-900 dark:text-white grid grid-cols-2 gap-2">
              {(recoveryCodes || []).map((c) => <span key={c}>{c}</span>)}
            </div>
            <button type="button" onClick={onDone} className={BTN_PRIMARY}>Concluir</button>
          </div>
        )}

        {step === 'verify' && (
          <form onSubmit={verify} className="space-y-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">Digite o código do seu app autenticador ou um código de recuperação.</p>
            <div>
              <label htmlFor="mfa-code" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">Código</label>
              <input id="mfa-code" value={code} onChange={(e) => setCode(e.target.value)} className={INPUT} autoComplete="one-time-code" required />
            </div>
            {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <button type="submit" disabled={loading} className={BTN_PRIMARY}>{loading ? 'Verificando...' : 'Entrar no painel'}</button>
          </form>
        )}
      </div>
    </section>
  );
}
