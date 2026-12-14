import { describe, it, expect } from 'vitest';
import { filtrarMarcas } from './BrandCombobox.jsx';

const marcas = [{ name: 'Citizen' }, { name: 'OMEGA' }, { name: 'Suíça Relógios' }];

describe('filtrarMarcas', () => {
  it('retorna todas quando o texto está vazio', () => {
    expect(filtrarMarcas(marcas, '')).toEqual(marcas);
  });

  it('ignora acentos', () => {
    expect(filtrarMarcas(marcas, 'suica')).toEqual([{ name: 'Suíça Relógios' }]);
  });

  it('ignora caixa', () => {
    expect(filtrarMarcas(marcas, 'omega')).toEqual([{ name: 'OMEGA' }]);
  });

  it('busca por substring', () => {
    expect(filtrarMarcas(marcas, 'ga')).toEqual([{ name: 'OMEGA' }]);
  });

  it('retorna vazio sem correspondência', () => {
    expect(filtrarMarcas(marcas, 'rolex')).toEqual([]);
  });
});
