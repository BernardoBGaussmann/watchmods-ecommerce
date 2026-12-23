import { describe, expect, it } from 'vitest';
import { agruparMarcas, paragrafosDaMarca } from './brands';

describe('agruparMarcas', () => {
  it('agrupa por slug, conta os relógios e ordena por nome', () => {
    const watches = [
      { brand: { id: '1', name: 'Seiko', slug: 'seiko' } },
      { brand: { id: '2', name: 'Orient', slug: 'orient' } },
      { brand: { id: '1', name: 'Seiko', slug: 'seiko' } },
      { brand: null },
      {}
    ];
    expect(agruparMarcas(watches)).toEqual([
      { id: '2', name: 'Orient', slug: 'orient', logoUrl: null, description: null, watchCount: 1 },
      { id: '1', name: 'Seiko', slug: 'seiko', logoUrl: null, description: null, watchCount: 2 }
    ]);
  });

  it('sem marcas devolve lista vazia', () => {
    expect(agruparMarcas([])).toEqual([]);
  });
});

describe('paragrafosDaMarca', () => {
  it('separa parágrafos por linha em branco e descarta vazios', () => {
    expect(paragrafosDaMarca('Primeiro.\n\n  Segundo.  \n\n\nTerceiro.')).toEqual(['Primeiro.', 'Segundo.', 'Terceiro.']);
  });

  it('texto vazio ou nulo vira lista vazia', () => {
    expect(paragrafosDaMarca('')).toEqual([]);
    expect(paragrafosDaMarca(null)).toEqual([]);
  });
});
