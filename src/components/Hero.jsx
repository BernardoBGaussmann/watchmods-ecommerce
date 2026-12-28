/**
 * Hero Component - WatchModsBR
 * Hero full-bleed: imagem de fundo (Seiko 62MAS) com texto sobreposto.
 * Uma única imagem por breakpoint via <picture>:
 *   - Desktop (≥1024px): hero-desktop.jpeg (cena ampla horizontal)
 *   - Mobile (<1024px):  hero-mobile-macro.jpeg (macro vertical no mostrador)
 * Overlay em degradê garante contraste dos textos claros em AMBOS os temas
 * (a Hero fica travada em tema escuro; as demais seções continuam alternando).
 * Container com altura fixa por breakpoint (svh/clamp) — zero layout shift.
 */

import { Link } from 'react-router-dom';

// Caminhos das imagens — troque aqui se os arquivos mudarem de lugar.
const HERO_IMAGE_DESKTOP = '/hero-desktop.jpeg';
const HERO_IMAGE_MOBILE = '/hero-mobile-macro.jpeg';

function Hero() {
  return (
    <section
      className="relative w-full overflow-hidden bg-[#161311] min-h-[560px] h-[78svh] max-h-[700px] lg:h-[580px] lg:min-h-[520px] xl:h-[620px]"
      aria-labelledby="hero-title"
    >
      {/* Imagem de fundo: absoluta e preenchendo o container fixo (object-cover, sem layout shift).
          <source> desktop por media query; <img> base serve o macro mobile por padrão. */}
      <picture className="absolute inset-0">
        <source media="(min-width: 1024px)" srcSet={HERO_IMAGE_DESKTOP} />
        <img
          src={HERO_IMAGE_MOBILE}
          alt="Relógio mecânico Seiko 62MAS em destaque"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="w-full h-full object-cover object-center"
        />
      </picture>

      {/* Overlay p/ contraste — Mobile: degradê vertical forte sobre o macro */}
      <div
        className="absolute inset-0 pointer-events-none bg-gradient-to-t from-[#161311]/95 via-[#161311]/65 to-[#161311]/10 lg:hidden"
        aria-hidden="true"
      />
      {/* Overlay p/ contraste — Desktop: degradê horizontal (escuro à esquerda sob o texto) */}
      <div
        className="absolute inset-0 pointer-events-none hidden lg:block lg:bg-gradient-to-r lg:from-[#161311]/85 lg:via-[#161311]/45 lg:to-transparent"
        aria-hidden="true"
      />

      {/* Conteúdo: ancorado embaixo no mobile, centralizado verticalmente no desktop */}
      <div className="relative z-10 mx-auto flex h-full max-w-7xl items-end px-6 pb-8 pt-24 lg:items-center lg:px-10 lg:py-16">
        <div className="max-w-xl text-left">
          {/* Eyebrow: linha curta de curadoria acima do título */}
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#C8A87C] mb-2.5 animate-slide-up">
            Curadoria em Relojoaria
          </p>

          {/* Headline: sans-serif reta, travada em 2 linhas via block (sem wrap natural) */}
          <h1
            id="hero-title"
            className="font-sans text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#FAF7F2] animate-slide-up"
          >
            <span className="block">Relógios mecânicos</span>
            <span className="block text-[#C8A87C]">customizados sob medida</span>
          </h1>

          {/* Subhead */}
          <p
            className="mt-3 max-w-md text-sm sm:text-base leading-relaxed text-[#FAF7F2]/80 animate-slide-up"
            style={{ animationDelay: '80ms', animationFillMode: 'backwards' }}
          >
            Cada peça é única. Movimentos suíços, acabamento artesanal e design
            exclusivo para quem valoriza o tempo.
          </p>

          {/* CTAs: primário (coleção) + secundário (marcas) — empilhados no mobile.
              Sobre imagem escura: primário claro, secundário translúcido com blur. */}
          <div
            className="mt-6 flex flex-col sm:flex-row gap-3 animate-slide-up"
            style={{ animationDelay: '160ms', animationFillMode: 'backwards' }}
          >
            <a
              href="#relogios"
              className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#FAF7F2] px-6 py-3 text-sm font-medium text-[#161311] transition hover:bg-[#EAE2D6] active:scale-[0.98] cursor-pointer"
            >
              Ver Coleção
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 8l4 4m0 0l-4 4m4-4H3"
                />
              </svg>
            </a>
            <Link
              to="/marcas"
              className="inline-flex items-center justify-center rounded-sm border border-[#FAF7F2]/35 bg-[#161311]/25 backdrop-blur-[2px] px-6 py-3 text-sm font-medium text-[#FAF7F2] transition hover:border-[#C8A87C] hover:text-[#C8A87C] active:scale-[0.98] cursor-pointer"
            >
              Conheça as Marcas
            </Link>
          </div>

          {/* Selos de confiança: flex-wrap sem divisores fixos (nada de "|" órfão na quebra) */}
          <div
            className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#FAF7F2]/80 animate-fade-in"
            style={{ animationDelay: '240ms', animationFillMode: 'backwards' }}
          >
            <span className="inline-flex items-center gap-2">
              <svg
                className="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Entrega Segurada
            </span>
            <span className="inline-flex items-center gap-2">
              <svg
                className="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Garantia 1 Ano
            </span>
            <span className="inline-flex items-center gap-2">
              <svg
                className="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Devolução Grátis
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
