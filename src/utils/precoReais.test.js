import { describe, it, expect } from 'vitest';
import { precoReaisToCents, aplicarMascaraPreco } from './precoReais.js';

const brl = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

describe('precoReaisToCents', () => {
  it.each([
    ['7000', 700000],
    ['7000,50', 700050],
    ['7000.50', 700050],
    ['7.000,50', 700050],
    ['7.000', 700000],
    ['R$ 7.000,00', 700000],
    ['7000,5', 700050],
  ])('converte %j para %i centavos', (entrada, esperado) => {
    expect(precoReaisToCents(entrada)).toBe(esperado);
  });

  it.each(['', 'abc', '-10', '1,2,3', '0', '0,00'])('retorna null para %j', (entrada) => {
    expect(precoReaisToCents(entrada)).toBeNull();
  });
});

describe('aplicarMascaraPreco', () => {
  it.each([
    ['7000', '7.000'],
    ['7000,5', '7.000,5'],
    ['7000.50', '7.000,50'],
    ['7.000,00', '7.000,00'],
    [`R$ ${brl(7000)}`, '7.000,00'],
  ])('formata %j sem forçar centavos', (entrada, esperado) => {
    expect(aplicarMascaraPreco(entrada)).toBe(esperado);
  });

  it.each([['7000,', '7.000,'], ['7000.', '7.000']])(
    'preserva terminação incompleta %j',
    (entrada, esperado) => {
      expect(aplicarMascaraPreco(entrada)).toBe(esperado);
    }
  );

  it('não apaga o campo ao digitar número sequencialmente', () => {
    let texto = '';
    for (const tecla of '7000,50') {
      texto = aplicarMascaraPreco(texto + tecla);
      expect(texto).not.toBe('');
    }
    expect(texto).toBe('7.000,50');
    expect(precoReaisToCents(texto)).toBe(700050);
  });

  it('mantém vazio para entrada vazia', () => {
    expect(aplicarMascaraPreco('')).toBe('');
  });
});
