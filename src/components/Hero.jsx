/**
 * Hero Component - WatchModsBR
 * Grid 2 colunas (1.15fr/0.85fr): conteúdo à esquerda, vitrine de relógio à direita.
 * A vitrine sobrepõe duas imagens do mesmo relógio (mesmo ângulo/escala):
 * mostrador claro para o Light Mode e escuro para o Dark Mode.
 * A troca é só CSS (classe .dark) — sem recarregar e sem layout shift:
 * o container tem altura fixa por breakpoint e as imagens ficam absolutas sobrepostas.
 * Imagens: WebP com alpha, 960x1280, recorte transparente.
 * Título em sans-serif (Inter), travado em 2 linhas via <span className="block">.
 */

import { Link } from 'react-router-dom';

// Caminhos das imagens — troque aqui se os arquivos mudarem de lugar.
// Devem ter exatamente as mesmas dimensões para sobrepor perfeitamente.
const WATCH_IMAGE_LIGHT = '/images/hero-watch-light.webp';
const WATCH_IMAGE_DARK = '/images/hero-watch-dark.webp';

/**
 * WatchShowcase - Vitrine do relógio com alternância por tema (CSS only)
 * Camadas, de trás para frente:
 *   1. Superfície areia (#F2ECE1) em gradiente radial — "chão" sutil atrás da peça
 *      (no dark mode, #201B18 dissolvendo em #161311). aria-hidden, pointer-events-none.
 *   2. Container com altura fixa por breakpoint (38vh mobile → 540px desktop) e
 *      aspect-ratio 3:4: garante o mesmo espaço para as duas imagens (zero layout shift)
 *      e mantém o relógio inteiro visível na dobra do mobile.
 *   3. Sombra de contato elíptica logo abaixo da base da pulseira + drop-shadow
 *      nas imagens: ancora a peça e tira o aspecto de imagem solta.
 * Acessibilidade: as duas imagens são decorativas (alt vazio + aria-hidden) e
 * a descrição fica uma única vez no container (role="img" + aria-label),
 * independentemente do tema ativo.
 */
function WatchShowcase() {
  return (
    <div className="relative flex justify-center lg:justify-end">
      {/* Superfície areia atrás do relógio: gradiente radial que se dissolve no fundo da Hero.
          Duas camadas separadas (light/dark) para evitar qualquer flicker na troca de tema. */}
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[30rem] max-w-none pointer-events-none dark:hidden"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#F2ECE1_0%,#F2ECE1_35%,transparent_72%)]" />
      </div>
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[30rem] max-w-none pointer-events-none hidden dark:block"
        aria-hidden="true"
      >
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,#201B18_0%,#201B18_35%,transparent_72%)]" />
      </div>

      {/* Container com proporção fixa 3:4 e altura limitada por breakpoint:
          no mobile o relógio inteiro cabe na dobra (sem corte); no desktop volta ao tamanho pleno. */}
      <div
        role="img"
        aria-label="Relógio Tissot PRX em aço com pulseira metálica, fotografado em perspectiva inclinada"
        className="relative aspect-[3/4] h-[38vh] sm:h-[46vh] lg:h-[540px] w-auto max-w-full mx-auto"
      >
        {/* Mostrador CLARO — visível no light mode, some no dark mode.
            drop-shadow sutil dá profundidade à caixa prateada. */}
        <img
          src={WATCH_IMAGE_LIGHT}
          alt=""
          aria-hidden="true"
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-100 dark:opacity-0 transition-opacity duration-500 ease-in-out animate-fade-in drop-shadow-[0_18px_28px_rgba(22,19,17,0.18)] dark:drop-shadow-[0_18px_28px_rgba(0,0,0,0.5)]"
        />
        {/* Mostrador ESCURO — oculto no light mode, visível no dark mode */}
        <img
          src={WATCH_IMAGE_DARK}
          alt=""
          aria-hidden="true"
          loading="eager"
          className="absolute inset-0 w-full h-full object-contain pointer-events-none opacity-0 dark:opacity-100 transition-opacity duration-500 ease-in-out drop-shadow-[0_18px_28px_rgba(22,19,17,0.18)] dark:drop-shadow-[0_18px_28px_rgba(0,0,0,0.5)]"
        />
      </div>

      {/* Sombra de contato: elipse suave logo abaixo da base da pulseira, ancorando a peça */}
      <div
        className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-2 w-[52%] max-w-[16rem] h-6 rounded-full bg-[#161311]/12 blur-xl pointer-events-none dark:bg-black/45"
        aria-hidden="true"
      />
    </div>
  );
}

function Hero() {
  return (
    <section
      className="relative overflow-hidden bg-[#FAF7F2] dark:bg-[#161311] pt-6 pb-8 sm:pt-10 sm:pb-12 lg:py-16"
      aria-labelledby="hero-title"
    >
      <div className="max-w-7xl mx-auto px-6 lg:px-10">
        {/* Grid 2 colunas: texto esquerda, relógio direita (1 coluna no mobile).
            Gaps compactos no mobile para o relógio não ser empurrado para fora da dobra. */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] items-center gap-6 sm:gap-8 lg:gap-12">

          {/* Coluna 1: Conteúdo textual — centralizado abaixo de lg, à esquerda a partir de lg */}
          <div className="text-center lg:text-left">
            {/* Eyebrow: linha curta de curadoria acima do título */}
            <p
              className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#8C6D46] dark:text-[#C6A15B] mb-3 lg:mb-4 animate-slide-up"
            >
              Curadoria em Relojoaria
            </p>

            {/* Headline: sans-serif reta e firme, travada em exatamente 2 linhas via block.
                Cada <span className="block"> força sua própria linha, sem depender do wrap natural.
                Escala fluida: em lg o valor intermediário é levemente reduzido (3.5vw) para
                garantir que a 2ª linha não quebre entre 1024px e 1280px. */}
            <h1
              id="hero-title"
              className="font-sans font-semibold leading-[1.08] tracking-[-0.025em] text-[clamp(2rem,4vw,3.75rem)] lg:text-[clamp(2.5rem,3.5vw,3.75rem)] mb-5 animate-slide-up"
            >
              <span className="block text-[#161311] dark:text-[#FAF7F2]">
                Relógios mecânicos
              </span>
              <span className="block text-[#8C6D46] dark:text-[#C6A15B]">
                customizados sob medida
              </span>
            </h1>

            {/* Subhead refinada */}
            <p
              className="text-lg sm:text-xl text-muted max-w-xl mx-auto lg:mx-0 mb-6 sm:mb-8 animate-slide-up"
              style={{ animationDelay: '80ms', animationFillMode: 'backwards' }}
            >
              Cada peça é única. Movimentos suíços, acabamento artesanal e design
              exclusivo para quem valoriza o tempo.
            </p>

            {/* CTAs: primário (coleção) + secundário (marcas) — empilhados no mobile */}
            <div
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center lg:justify-start gap-3 sm:gap-4 mb-8 sm:mb-10 animate-slide-up"
              style={{ animationDelay: '160ms', animationFillMode: 'backwards' }}
            >
              {/* CTA primário: âncora para a vitrine de relógios da home.
                  Espresso-escuro (#161311) em vez de preto puro, hover sutil. */}
              <a
                href="#relogios"
                className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-8 py-3 bg-[#161311] text-[#FAF7F2] hover:bg-[#2A2420] dark:bg-[#FAF7F2] dark:text-[#161311] dark:hover:bg-[#F2ECE1] font-medium text-lg rounded-[var(--radius-md)] active:scale-[0.98] hover:shadow-md cursor-pointer transition-[background-color,box-shadow,transform] duration-[var(--transition-fast)] ease-[var(--easing-out)]"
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
              {/* CTA secundário: borda leve e discreta para não competir com o primário */}
              <Link
                to="/marcas"
                className="inline-flex items-center justify-center min-h-[48px] px-8 py-3 border border-[#161311]/20 bg-transparent text-[#161311] hover:border-[#8C6D46] hover:text-[#8C6D46] dark:border-[#FAF7F2]/20 dark:text-[#FAF7F2] dark:hover:border-[#8C6D46] font-medium text-lg rounded-[var(--radius-md)] active:scale-[0.98] cursor-pointer transition-[background-color,color,transform] duration-[var(--transition-fast)] ease-[var(--easing-out)]"
              >
                Conheça as Marcas
              </Link>
            </div>

            {/* Selos de confiança: flex-wrap sem divisores fixos (nada de "|" órfão na quebra) */}
            <div
              className="flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs font-medium text-[#161311]/75 dark:text-[#FAF7F2]/75 animate-fade-in"
              style={{ animationDelay: '240ms', animationFillMode: 'backwards' }}
            >
              <span className="inline-flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-[#8C6D46] dark:text-[#C6A15B] shrink-0"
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
                  className="w-4 h-4 text-[#8C6D46] dark:text-[#C6A15B] shrink-0"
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
                  className="w-4 h-4 text-[#8C6D46] dark:text-[#C6A15B] shrink-0"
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
