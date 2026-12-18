import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import Thumb, { ThumbStack } from './Thumb.jsx';

const render = (ui) => renderToStaticMarkup(<MemoryRouter>{ui}</MemoryRouter>);
const contarImagens = (html) => (html.match(/<img/g) ?? []).length;

describe('Thumb', () => {
  it('mostra placeholder neutro quando não há foto', () => {
    const html = render(<Thumb alt="Relógio X" />);
    expect(contarImagens(html)).toBe(0);
    expect(html).toContain('Relógio X: sem foto');
  });

  it('mostra a foto com alt acessível', () => {
    const html = render(<Thumb src="https://a.jpg" alt="Relógio X" />);
    expect(html).toContain('src="https://a.jpg"');
    expect(html).toContain('alt="Relógio X"');
  });

  it('vira link clicável quando recebe destino', () => {
    const html = render(<Thumb alt="Abrir pedido" to="/admin/pedidos?pedido=1" />);
    expect(html).toContain('href="/admin/pedidos?pedido=1"');
  });

  it('vira botão clicável quando recebe onClick', () => {
    const html = render(<Thumb alt="Editar relógio" onClick={() => {}} />);
    expect(html).toContain('<button');
    expect(html).toContain('aria-label="Editar relógio"');
  });
});

describe('ThumbStack', () => {
  it('empilha no máximo 2 miniaturas e mostra +N', () => {
    const html = render(<ThumbStack images={['https://a.jpg', 'https://b.jpg', 'https://c.jpg']} alt="Pedido 1" />);
    expect(contarImagens(html)).toBe(2);
    expect(html).toContain('+1');
  });

  it('não repete a capa quando imageUrl já está em images', () => {
    const html = render(<ThumbStack imageUrl="https://a.jpg" images={['https://a.jpg', 'https://b.jpg', 'https://c.jpg']} alt="Pedido 1" />);
    expect(contarImagens(html)).toBe(2);
    expect(html).toContain('+1');
  });

  it('sem fotos exibe um placeholder', () => {
    const html = render(<ThumbStack images={[]} alt="Pedido 2" />);
    expect(contarImagens(html)).toBe(0);
    expect(html).toContain('Pedido 2: sem foto');
  });

  it('a pilha inteira é clicável quando recebe destino', () => {
    const html = render(<ThumbStack images={['https://a.jpg']} alt="Pedido 3" to="/admin/pedidos?pedido=3" />);
    expect(html).toContain('href="/admin/pedidos?pedido=3"');
  });
});
