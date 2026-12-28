/**
 * Hero Component - WatchModsBR
 * Grid 2 colunas: conteúdo à esquerda, vitrine de relógio à direita.
 * A vitrine sobrepõe duas imagens do mesmo relógio (mesmo ângulo/escala):
 * mostrador claro para o Light Mode e escuro para o Dark Mode.
 * A troca é só CSS (classe .dark) — sem recarregar e sem layout shift:
 * o container tem aspect-ratio fixo e as imagens ficam absolutas sobrepostas.
 * Imagens: WebP com alpha, 960x1280 (~100 KB cada), recorte transparente.
 */

import { Link } from 'react-router-dom';

// Caminhos das imagens — troque aqui se os arquivos mudarem de lugar.
// Devem ter exatamente as mesmas dimensões para sobrepor perfeitamente.
const WATCH_IMAGE_LIGHT = '/images/hero-watch-light.webp';
const WATCH_IMAGE_DARK = '/images/hero-watch-dark.webp';

/**
 * WatchShowcase - Vitrine do relógio com alternância por tema (CSS only)
 * Container relative com aspect-ratio fixo (3:4): garante o mesmo espaço para
 * as duas imagens (zero layout shift). As <img> ficam absolutas, em inset-0.
 * Acessibilidade: as duas imagens são decorativas (alt vazio + aria-hidden) e
 * a descrição fica uma única vez no container (role="img" + aria-label),
 * independentemente do tema ativo.
 */
function WatchShowcase() {
  return (
    <div className="relative flex justify-center lg:justify-end">
      {/* Profundidade: brilho dourado suave atrás do relógio (adapta-se ao tema via tokens) */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[34rem] max-w-none pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(circle at center, color-mix(in srgb, var(--color-gold) 10%, transparent) 0%, transparent 65%)',
        }}
      />
      {/* Profundidade: disco desfocado (blur) atrás do relógio — accent-sand tem valor por tema */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 sm:w-80 sm:h-80 bg-accent-sand/40 blur-3xl rounded-[var(--radius-full)] pointer-events-none"
        aria-hidden="true"
      />
      {/* Sombra no "chão" para ancorar o relógio */}
      <div
        className="absolute bottom-6 left-1/2 -translate-x-1/2 w-2/3 h-6 bg-fg/10 blur-2xl rounded-[var(--radius-full)] pointer-events-none"
        aria-hidden="true"
      />

      {/* Container com proporção fixa 3:4 (igual às imagens): as duas ocupam exatamente o mesmo lugar */}
      <div
        role="img"
        aria-label="Relógio Tissot PRX em aço com pulseira metálica, fotografado em perspectiva inclinada"
        className="relative aspect-[3/4] w-full max-w-sm lg:max-w-md"
      >
        {/* Mostrador CLARO — visível no light mode, some no dark mode */}
        <img
          src={WATCH_IMAGE_LIGHT}
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-100 dark:opacity-0 transition-opacity duration-500 ease-in-out animate-fade-in"
        />
        {/* Mostrador ESCURO — oculto no light mode, visível no dark mode */}
        <img
          src={WATCH_IMAGE_DARK}
          alt=""
          aria-hidden="true"
          loading="eager"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-0 dark:opacity-100 transition-opacity duration-500 ease-in-out"
        />
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section
      className="relative overflow-hidden pt-16 pb-16 sm:pt-20 sm:pb-20 lg:pt-28 lg:pb-24"
      aria-labelledby="hero-title"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Grid 2 colunas: texto esquerda, relógio direita (1 coluna no mobile) */}
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">

          {/* Coluna 1: Conteúdo textual */}
          <div className="text-center lg:text-left">
            {/* Headline: serifa display, com destaque em itálico dourado */}
            <h1
              id="hero-title"
              className="text-display-lg font-bold text-fg leading-tight mb-6 animate-slide-up"
            >
              {/* Título em duas linhas fixas: cada <span className="block"> força uma quebra própria,
                  independente da largura disponível (sem depender do wrap natural do texto). */}
              <span className="block">Relógios mecânicos</span>
              <span className="block">
                <em className="font-display italic font-medium text-gold">
                  customizados sob medida
                </em>
              </span>
            </h1>

            {/* Subhead refinada */}
            <p
              className="text-lg sm:text-xl text-muted max-w-xl mx-auto lg:mx-0 mb-8 animate-slide-up"
              style={{ animationDelay: '80ms', animationFillMode: 'backwards' }}
            >
              Cada peça é única. Movimentos suíços, acabamento artesanal e design
              exclusivo para quem valoriza o tempo.
            </p>

            {/* CTAs: primário (coleção) + secundário (marcas) */}
            <div
              className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center lg:justify-start mb-12 animate-slide-up"
              style={{ animationDelay: '160ms', animationFillMode: 'backwards' }}
            >
              {/* CTA primário: âncora para a vitrine de relógios da home */}
              <a
                href="#relogios"
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-8 py-3 bg-primary text-primary-foreground font-medium text-lg rounded-[var(--radius-md)] hover:bg-primary-hover active:scale-[0.98] hover:shadow-md cursor-pointer transition-[background-color,box-shadow,transform] duration-[var(--transition-fast)] ease-[var(--easing-out)]"
              >
                Ver Coleção
                <svg
                  className="w-5 h-5"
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
              {/* CTA secundário: estilo outline, navegação interna (SPA, sem reload) */}
              <Link
                to="/marcas"
                className="inline-flex items-center justify-center min-h-[48px] px-8 py-3 border border-primary text-primary font-medium text-lg rounded-[var(--radius-md)] hover:bg-primary hover:text-primary-foreground active:scale-[0.98] cursor-pointer transition-[background-color,color,transform] duration-[var(--transition-fast)] ease-[var(--easing-out)]"
              >
                Conheça as Marcas
              </Link>
            </div>

            {/* Tags/badges discretos: indicadores de confiança com hairlines */}
            <div
              className="flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-3 text-sm text-muted animate-fade-in"
              style={{ animationDelay: '240ms', animationFillMode: 'backwards' }}
            >
              <span className="inline-flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-gold shrink-0"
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
              <span className="hidden sm:block w-px h-4 bg-border" aria-hidden="true" />
              <span className="inline-flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-gold shrink-0"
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
              <span className="hidden sm:block w-px h-4 bg-border" aria-hidden="true" />
              <span className="inline-flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-gold shrink-0"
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

          {/* Coluna 2: vitrine com sobreposição claro/escuro */}
          <WatchShowcase />
        </div>
      </div>
    </section>
  );
}

export default Hero;
