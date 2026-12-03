import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createOrder, fetchOrder } from './api.js';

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
