import { describe, it, expect } from 'vitest';
import { normalizarUrlsFotos, urlFotoValida } from './fotos.js';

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

describe('urlFotoValida', () => {
  it.each(['https://loja.com/foto.jpg', 'data:image/png;base64,iVBORw0KGgo='])('aceita %j', (url) => {
    expect(urlFotoValida(url)).toBe(true);
  });

  it.each(['http://loja.com/foto.jpg', '/foto.jpg', 'javascript:alert(1)', '', 'data:text/html;base64,PHNjcmlwdD4='])('rejeita %j', (url) => {
    expect(urlFotoValida(url)).toBe(false);
  });
});
