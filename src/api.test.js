import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrder, fetchOrder, adminCancelOrder, adminDeleteWatch, adminListOrders, adminPayOrder, getAdminDashboard, adminMfaVerify, getMfaToken } from './api.js';
import { getAccessToken } from './lib/supabase';

vi.mock('./lib/supabase', () => ({ getAccessToken: vi.fn(async () => null) }));

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ pedidoId: 'PED-1' }),
  })));
});

afterEach(() => vi.unstubAllGlobals());

describe('api do pedido', () => {
  it('createOrder envia a chave de idempotência', async () => {
    await createOrder({ itens: [] }, 'uuid-teste');
    const [, init] = fetch.mock.calls[0];
    expect(init.headers['Idempotency-Key']).toBe('uuid-teste');
  });

  it('fetchOrder usa token de acesso e não envia e-mail na URL', async () => {
    await fetchOrder('PED-1', { token: 'segredo' });
    const [url, init] = fetch.mock.calls[0];
    expect(url).not.toContain('email=');
    expect(init.headers['X-Order-Access-Token']).toBe('segredo');
    expect(init.headers.Authorization).toBeUndefined();
  });
});

describe('api do admin', () => {
  it('adminListOrders usa o prefixo /api/admin com filtros', async () => {
    getAccessToken.mockResolvedValueOnce('jwt-admin');
    await adminListOrders({ status: 'pago', q: 'PED', page: 2, limit: 10 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/api/admin/pedidos?');
    expect(url).toContain('status=pago');
    expect(url).toContain('q=PED');
    expect(url).toContain('page=2');
    expect(url).toContain('limit=10');
    expect(init.headers.Authorization).toBe('Bearer jwt-admin');
  });

  it('adminCancelOrder envia motivo e devolverEstoque no POST', async () => {
    await adminCancelOrder('PED-1', { motivo: 'teste', devolverEstoque: true });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/api/admin/pedidos/PED-1/cancelar');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ motivo: 'teste', devolverEstoque: true });
  });

  it('getAdminDashboard chama /api/admin/dashboard', async () => {
    await getAdminDashboard();
    expect(fetch.mock.calls[0][0]).toContain('/api/admin/dashboard');
  });

  it('adminDeleteWatch chama DELETE em /api/admin/relogios/:id', async () => {
    await adminDeleteWatch('w1');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/api/admin/relogios/w1');
    expect(init.method).toBe('DELETE');
    expect(init.body).toBeUndefined();
  });

  it('adminPayOrder envia POST sem body JSON vazio', async () => {
    await adminPayOrder('PED-1');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/api/admin/pedidos/PED-1/pagar');
    expect(init.method).toBe('POST');
    expect(init.body).toBeUndefined();
    expect(init.headers['Content-Type']).toBeUndefined();
  });
});

describe('api do admin: mfa', () => {
  it('getMfaToken não quebra sem localStorage', () => {
    expect(getMfaToken()).toBe('');
  });

  it('envia X-Admin-MFA quando há token temporário', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'temp-123', setItem: vi.fn(), removeItem: vi.fn() });
    await adminPayOrder('PED-1');
    expect(fetch.mock.calls[0][1].headers['X-Admin-MFA']).toBe('temp-123');
  });

  it('adminMfaVerify envia o código sem exigir MFA prévio', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'temp-123', setItem: vi.fn(), removeItem: vi.fn() });
    await adminMfaVerify('123456');
    const [url, init] = fetch.mock.calls[0];
    expect(url).toContain('/api/admin/mfa/verify');
    expect(init.headers['X-Admin-MFA']).toBeUndefined();
    expect(JSON.parse(init.body)).toEqual({ code: '123456' });
  });
});
