import { describe, it, expect } from 'vitest';
import { deveMostrarPlaceholder, empilharFotos, normalizarUrlsFotos, urlFotoValida } from './fotos.js';

describe('normalizarUrlsFotos', () => {
  it('apara espaços e ignora strings vazias', () => {
    expect(normalizarUrlsFotos([' https://a.jpg ', '', '  ', null, 'https://b.jpg'])).toEqual(['https://a.jpg', 'https://b.jpg']);
  });

  it('remove duplicadas preservando a primeira ocorrência', () => {
    expect(normalizarUrlsFotos(['https://b.jpg', 'https://a.jpg', 'https://b.jpg'])).toEqual(['https://b.jpg', 'https://a.jpg']);
  });

  it('retorna lista vazia para entrada que não é lista', () => {
    expect(normalizarUrlsFotos(null)).toEqual([]);
    expect(normalizarUrlsFotos('https://a.jpg')).toEqual([]);
  });
});

describe('deveMostrarPlaceholder', () => {
  it('usa placeholder sem foto ou quando a imagem quebra (onError)', () => {
    expect(deveMostrarPlaceholder(null, false)).toBe(true);
    expect(deveMostrarPlaceholder('https://a.jpg', true)).toBe(true);
    expect(deveMostrarPlaceholder('https://a.jpg', false)).toBe(false);
  });
});

describe('empilharFotos', () => {
  it('mostra no máximo 2 fotos e conta o restante', () => {
    expect(empilharFotos(['https://a.jpg', 'https://b.jpg', 'https://c.jpg'])).toEqual({
      visiveis: ['https://a.jpg', 'https://b.jpg'],
      restantes: 1,
    });
  });

  it('ignora vazias e duplicadas antes de empilhar', () => {
    expect(empilharFotos([null, 'https://a.jpg', 'https://a.jpg', ''])).toEqual({
      visiveis: ['https://a.jpg'],
      restantes: 0,
    });
  });

  it('lida com lista vazia ou inválida', () => {
    expect(empilharFotos(null)).toEqual({ visiveis: [], restantes: 0 });
    expect(empilharFotos(['https://a.jpg'], 0)).toEqual({ visiveis: [], restantes: 1 });
  });
});

describe('urlFotoValida', () => {
  it.each(['https://loja.com/foto.jpg', 'data:image/png;base64,iVBORw0KGgo='])('aceita %j', (url) => {
    expect(urlFotoValida(url)).toBe(true);
  });

  it.each(['http://loja.com/foto.jpg', '/foto.jpg', 'javascript:alert(1)', '', 'data:text/html;base64,PHNjcmlwdD4='])('rejeita %j', (url) => {
    expect(urlFotoValida(url)).toBe(false);
  });
});
