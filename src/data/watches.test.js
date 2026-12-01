import { describe, it, expect } from 'vitest';
import { calculateInstallments, reconcileCart } from './watches.js';
import { INSTALLMENT_RATES, calculateInstallments as sharedCalculateInstallments } from '../../shared/installments.js';

const PRICES = [980000, 1289500, 1];

describe('calculateInstallments', () => {
  it('retorna 1x a 12x em ordem', () => {
    expect(calculateInstallments(980000).map((o) => o.installments)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1)
    );
  });

  it.each(PRICES)('soma das parcelas equivale ao total com juros (preço %i)', (price) => {
    for (const option of calculateInstallments(price)) {
      const rate = INSTALLMENT_RATES[option.installments];
      expect(option.totalAmount).toBe(Math.round(price * (1 + rate / 100)));
      expect(option.installmentAmount * (option.installments - 1) + option.valorUltimaParcela).toBe(option.totalAmount);
    }
  });

  it.each(PRICES)('é idêntico à fonte compartilhada com o backend (preço %i)', (price) => {
    expect(calculateInstallments(price)).toEqual(sharedCalculateInstallments(price));
  });
});

describe('reconcileCart', () => {
  const item = (overrides = {}) => ({ id: 'w1', name: 'Antigo', price: 1000, imageUrl: 'a.jpg', stock: 3, quantity: 1, ...overrides });
  const catalog = [{ id: 'w1', name: 'Novo', price: 1200, imageUrl: 'b.jpg', stock: 5 }];

  it('atualiza nome, preço, imagem e estoque do catálogo', () => {
    const [result] = reconcileCart([item()], catalog);
    expect(result).toMatchObject({ name: 'Novo', price: 1200, imageUrl: 'b.jpg', stock: 5 });
    expect(result.priceChangedFrom).toBe(1000);
  });

  it('limita a quantidade ao estoque disponível', () => {
    const [result] = reconcileCart([item({ quantity: 9 })], catalog);
    expect(result.quantity).toBe(5);
  });

  it('marca como indisponível item que saiu do catálogo', () => {
    expect(reconcileCart([item()], [])[0].unavailable).toBe(true);
  });

  it('marca como indisponível item sem estoque', () => {
    const [result] = reconcileCart([item()], [{ ...catalog[0], stock: 0 }]);
    expect(result.unavailable).toBe(true);
  });
});
