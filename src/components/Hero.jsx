/**
 * Hero Component - WatchModsBR
 * Grid 2 colunas: conteúdo à esquerda, relógio em cutout (fundo transparente) à direita.
 * A imagem transparente deixa o fundo do tema aparecer — funciona em light e dark mode.
 * Imagem: /images/hero-watch.webp (WebP com alpha, 1200x1200, ~125 KB)
 */

function Hero() {
  return (
    <section
      className="relative overflow-hidden pt-16 pb-16 sm:pt-20 sm:pb-20 lg:pt-28 lg:pb-24"
      aria-labelledby="hero-title"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Grid 2 colunas: texto esquerda, relógio direita */}
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">

          {/* Coluna 1: Conteúdo textual */}
          <div className="text-center lg:text-left">
            {/* Título: serifa display, com destaque em itálico dourado */}
            <h1
              id="hero-title"
              className="text-display-lg font-bold text-fg leading-tight mb-6 animate-slide-up"
            >
              Relógios mecânicos{' '}
              <em className="font-display italic font-medium text-gold">
                customizados sob medida
              </em>
            </h1>

            {/* Subtítulo / proposta de valor */}
            <p
              className="text-lg sm:text-xl text-muted max-w-xl mx-auto lg:mx-0 mb-10 animate-slide-up"
              style={{ animationDelay: '80ms', animationFillMode: 'backwards' }}
            >
              Cada peça é única. Movimentos suíços, acabamento artesanal e design
              exclusivo para quem valoriza o tempo.
            </p>

            {/* Chamada para ação */}
            <div
              className="flex justify-center lg:justify-start mb-12 animate-slide-up"
              style={{ animationDelay: '160ms', animationFillMode: 'backwards' }}
            >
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
            </div>

            {/* Indicadores de confiança, separados por hairlines finas */}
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

          {/* Coluna 2: Relógio em cutout — o fundo transparente adapta-se ao tema */}
          <div className="relative flex justify-center lg:justify-end">
            {/* Brilho dourado decorativo atrás do relógio (funciona nos dois temas) */}
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[34rem] max-w-none pointer-events-none"
              aria-hidden="true"
              style={{
                background:
                  'radial-gradient(circle at center, color-mix(in srgb, var(--color-gold) 10%, transparent) 0%, transparent 65%)',
              }}
            />

            {/* Sombra suave no "chão" para ancorar o relógio */}
            <div
              className="absolute bottom-2 left-1/2 -translate-x-1/2 w-3/4 h-8 bg-fg/10 blur-2xl rounded-[var(--radius-full)] pointer-events-none"
              aria-hidden="true"
            />

            {/* Imagem do relógio: carrega com prioridade (LCP da home) */}
            <img
              src="/images/hero-watch.webp"
              alt="Relógio mecânico automático de mostrador dourado com pulseira de aço, segurado em uma mão"
              width={1200}
              height={1200}
              fetchPriority="high"
              className="relative w-full max-w-md lg:max-w-lg h-auto animate-fade-in"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default Hero;
