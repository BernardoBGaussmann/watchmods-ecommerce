import { Link } from 'react-router-dom';
import { MOVEMENT_FILTERS, STYLE_OPTIONS, PRICE_RANGES, optionLabel } from '../../../shared/catalog';

// Atalhos montados sobre os filtros já existentes na página de relógios (URL compartilhável).
const atalhos = [
  {
    label: optionLabel(MOVEMENT_FILTERS, 'automatico'),
    descricao: 'Mecanismo que se move com o pulso',
    to: '/relogios?movimento=automatico'
  },
  {
    label: optionLabel(MOVEMENT_FILTERS, 'corda-manual'),
    descricao: 'Tradição e corda na mão',
    to: '/relogios?movimento=corda-manual'
  },
  {
    label: optionLabel(STYLE_OPTIONS, 'mergulho'),
    descricao: 'Caixa robusta e resistência',
    to: '/relogios?estilo=mergulho'
  },
  {
    label: optionLabel(STYLE_OPTIONS, 'social'),
    descricao: 'Perfil discreto para ocasiões formais',
    to: '/relogios?estilo=social'
  },
  {
    label: 'Cronógrafos',
    descricao: 'Complicações e cronômetro',
    to: '/relogios?funcao=cronografo'
  },
  {
    label: optionLabel(PRICE_RANGES, 'ate-5000'),
    descricao: 'Ótima porta de entrada',
    to: '/relogios?preco=ate-5000'
  },
  {
    label: optionLabel(PRICE_RANGES, '10001-15000'),
    descricao: 'Equilíbrio entre acabamento e preço',
    to: '/relogios?preco=10001-15000'
  },
  {
    label: 'Novidades',
    descricao: 'Os últimos modelos do catálogo',
    to: '/relogios?ordem=novidades'
  }
];

/**
 * CatalogShortcuts — Atalhos visuais que abrem o catálogo já filtrado/ordenado.
 */
export default function CatalogShortcuts() {
  return (
    <section
      className="border-t border-[#C6A15B]/30 bg-[#121212] px-6 py-20 text-[#F5F5F2] dark:bg-[#1D1D1B]"
      aria-labelledby="atalhos-home-title"
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-bright mb-3">
            Navegação guiada
          </p>
          <h2 id="atalhos-home-title" className="text-3xl sm:text-4xl font-bold leading-tight">
            Encontre o seu tipo de relógio
          </h2>
          <p className="mt-3 text-[#A8A8A3]">
            Escolha um ponto de partida e continue refinando com os filtros do catálogo.
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 md:gap-4">
          {atalhos.map((atalho) => (
            <Link
              key={atalho.to}
              to={atalho.to}
              className="group flex flex-col justify-between rounded-[var(--radius-2xl)] border border-white/15 p-5 transition-colors hover:border-[#C6A15B]"
            >
              <div>
                <p className="text-base font-semibold group-hover:text-gold-bright transition-colors">
                  {atalho.label}
                </p>
                <p className="mt-2 text-xs text-[#A8A8A3] leading-relaxed">{atalho.descricao}</p>
              </div>
              <span className="mt-4 text-sm text-gold-bright" aria-hidden="true">→</span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
