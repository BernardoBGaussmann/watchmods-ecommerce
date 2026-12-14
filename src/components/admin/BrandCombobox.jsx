import { useMemo, useState } from 'react';
import BrandLogo from '../BrandLogo';
import { INPUT } from './ui';

const semAcento = (s) => String(s ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filtra marcas por substring, sem diferenciar acento nem caixa. */
export function filtrarMarcas(brands, texto) {
  const t = semAcento(texto).trim();
  return t ? brands.filter((b) => semAcento(b.name).includes(t)) : brands;
}

/** Campo de marca com busca, teclado e lista de logos. */
export default function BrandCombobox({ brands, valueId, onChange }) {
  const [texto, setTexto] = useState('');
  const [aberto, setAberto] = useState(false);
  const [destaque, setDestaque] = useState(0);
  const filtradas = useMemo(() => filtrarMarcas(brands, texto), [brands, texto]);

  // Edição carrega o relógio depois: reflete o nome da marca selecionada
  const selecionada = brands.find((b) => String(b.id) === String(valueId));
  const chaveSync = selecionada ? `id:${selecionada.id}` : 'nenhuma';
  const [chaveAplicada, setChaveAplicada] = useState(chaveSync);
  if (chaveSync !== chaveAplicada) {
    setChaveAplicada(chaveSync);
    if (selecionada) setTexto(selecionada.name);
  }

  const selecionar = (brand) => {
    onChange(brand);
    setTexto(brand.name);
    setAberto(false);
  };

  const aoDigitar = (event) => {
    setTexto(event.target.value);
    setAberto(true);
    setDestaque(0);
    const sel = brands.find((b) => String(b.id) === String(valueId));
    if (sel && event.target.value !== sel.name) onChange(null);
  };

  const aoTeclar = (event) => {
    if (event.key === 'ArrowDown') { event.preventDefault(); setAberto(true); setDestaque((i) => Math.min(i + 1, filtradas.length - 1)); }
    else if (event.key === 'ArrowUp') { event.preventDefault(); setDestaque((i) => Math.max(i - 1, 0)); }
    else if (event.key === 'Enter' && aberto && filtradas[destaque]) { event.preventDefault(); selecionar(filtradas[destaque]); }
    else if (event.key === 'Escape') setAberto(false);
  };

  return (
    <div
      className="relative"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAberto(false); }}
    >
      <input
        value={texto}
        onChange={aoDigitar}
        onFocus={() => setAberto(true)}
        onKeyDown={aoTeclar}
        className={INPUT}
        placeholder="Buscar marca"
        role="combobox"
        aria-expanded={aberto}
        aria-haspopup="listbox"
        aria-controls="brand-listbox"
        autoComplete="off"
      />
      {aberto && (
        <ul id="brand-listbox" role="listbox" className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-border bg-card py-1 shadow-lg">
          {filtradas.map((brand, i) => (
            <li key={brand.id}>
              <button
                type="button"
                role="option"
                aria-selected={i === destaque}
                onClick={() => selecionar(brand)}
                onMouseEnter={() => setDestaque(i)}
                className={`flex w-full items-center gap-3 px-3 py-2 text-left text-sm text-fg ${i === destaque ? 'bg-primary/10' : ''}`}
              >
                {brand.logoUrl && <BrandLogo brand={brand} className="h-4 w-14" />}
                <span>{brand.name}</span>
              </button>
            </li>
          ))}
          {filtradas.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nenhuma marca encontrada</li>}
        </ul>
      )}
    </div>
  );
}
