import { createContext, useContext } from 'react';

export const AuthContext = createContext(null);

/** Acesso à sessão do Supabase em qualquer componente. */
export function useAuth() {
  return useContext(AuthContext);
}
