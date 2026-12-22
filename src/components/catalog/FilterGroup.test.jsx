import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import FilterGroup from './FilterGroup.jsx';

const opcoes = (ids) => ids.map((id) => ({ id, label: id.toUpperCase() }));
const render = (props) => renderToStaticMarkup(
  <FilterGroup
    legend="Marca"
    idPrefix="lateral-marca"
    options={opcoes(['a', 'b', 'c', 'd', 'e', 'f'])}
    selected={[]}
    counts={{}}
    onToggle={() => {}}
    {...props}
  />
);

describe('FilterGroup', () => {
  it('recolhe grupo grande com aria-expanded e aria-controls', () => {
    const html = render({ counts: { a: 5, b: 4, c: 0, d: 3, e: 2, f: 1 } });
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="lateral-marca-lista"');
    expect(html).toContain('id="lateral-marca-lista"');
    expect(html).toContain('Ver mais marcas');
    expect(html).toContain('d="m6 9 6 6 6-6"');
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(4);
  });

  it('mantém a opção ativa visível mesmo fora das 4 primeiras', () => {
    const html = render({ selected: ['f'], counts: { a: 5, b: 4, c: 0, d: 3, e: 2, f: 1 } });
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(5);
    expect(html).toContain('id="lateral-marca-f"');
    expect(html).not.toContain('id="lateral-marca-c"');
    expect(html).toContain('Ver mais marcas');
  });

  it('só mostra o gradiente decorativo quando há opções ocultas', () => {
    const recolhido = render({ counts: { a: 1, b: 1, c: 1, d: 1, e: 1, f: 1 } });
    expect(recolhido).toContain('pointer-events-none absolute');
    const inteiro = render({ options: opcoes(['a', 'b', 'c', 'd', 'e']), counts: { a: 1 } });
    expect(inteiro).not.toContain('aria-expanded');
    expect(inteiro).not.toContain('pointer-events-none absolute');
  });

  it('esconde o botão quando todas as opções já estão visíveis', () => {
    const todas = ['a', 'b', 'c', 'd', 'e', 'f'];
    const html = render({ selected: todas, counts: Object.fromEntries(todas.map((id) => [id, 1])) });
    expect((html.match(/type="checkbox"/g) ?? []).length).toBe(6);
    expect(html).not.toContain('aria-expanded');
  });
});
