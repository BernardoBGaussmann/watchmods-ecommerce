import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Sem as envs o app continua funcionando como visitante; o login fica desabilitado.
let client = null;
if (url && key) {
  try {
    client = createClient(url, key);
  } catch (err) {
    console.error('Configuração do Supabase inválida:', err);
  }
}

export const supabase = client;

const ERROS = {
  'Invalid login credentials': 'E-mail ou senha inválidos.',
  'Email not confirmed': 'Confirme seu e-mail antes de entrar.',
  'User already registered': 'Este e-mail já está cadastrado.',
  'Password should be at least': 'A senha precisa ter pelo menos 6 caracteres.',
  'New password should be different': 'A nova senha precisa ser diferente da atual.',
  'Email link is invalid or has expired': 'O link expirou. Peça um novo.',
  'For security purposes': 'Aguarde alguns segundos antes de tentar novamente.',
  'Unable to validate email address': 'E-mail inválido.',
};

/** Traduz os erros mais comuns do Supabase Auth para pt-BR. */
export function traduzErro(message = '') {
  const found = Object.keys(ERROS).find((key) => message.toLowerCase().includes(key.toLowerCase()));
  return found ? ERROS[found] : message || 'Não foi possível concluir. Tente novamente.';
}

/** Retorna o access token da sessão atual (ou null para visitante). */
export async function getAccessToken() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}
