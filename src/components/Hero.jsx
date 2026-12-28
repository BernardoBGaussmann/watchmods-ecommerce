/**
 * Hero Component - WatchModsBR
 * Hero full-bleed com imagem de fundo (Seiko 62MAS) e texto sobreposto.
 * Uma imagem por breakpoint E por tema (4 variações, via <picture> + camadas .dark):
 *   - Light mode: cena clara (couro claro/ardósia clara) com overlay claro e texto escuro.
 *   - Dark mode:  cena escura com overlay escuro e texto claro.
 * Cada breakpoint carrega só a sua imagem: desktop (≥1024px) usa a cena ampla;
 * mobile (<1024px) usa o macro vertical do mostrador. A camada inativa é ocultada
 * por display:none (dark:hidden / hidden dark:block) — zero flicker na troca de tema.
 * Container com altura fixa por breakpoint — zero layout shift.
 */

import { Link } from 'react-router-dom';

// Caminhos das imagens — troque aqui se os arquivos mudarem de lugar.
const HERO_IMAGE_LIGHT_DESKTOP = '/hero-desktop-light.jpeg';
const HERO_IMAGE_LIGHT_MOBILE = '/hero-mobile-macro-light.jpeg';
const HERO_IMAGE_DARK_DESKTOP = '/hero-desktop-dark.jpeg';
const HERO_IMAGE_DARK_MOBILE = '/hero-mobile-macro-dark.jpeg';

function Hero() {
  return (
    <section
      className="relative w-full overflow-hidden bg-[#FAF7F2] dark:bg-[#161311] min-h-[560px] h-[78svh] max-h-[700px] lg:h-[580px] lg:min-h-[520px] xl:h-[620px]"
      aria-labelledby="hero-title"
    >
      {/* ===== Camada LIGHT MODE: cena clara + overlay claro + (texto escuro abaixo) ===== */}
      <div className="absolute inset-0 dark:hidden">
        {/* Imagem de fundo clara: absoluta, preenche o container fixo (sem layout shift). */}
        <picture className="absolute inset-0">
          <source media="(min-width: 1024px)" srcSet={HERO_IMAGE_LIGHT_DESKTOP} />
          <img
            src={HERO_IMAGE_LIGHT_MOBILE}
            alt="Relógio mecânico Seiko 62MAS em destaque"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="w-full h-full object-cover object-[center_18%] lg:object-center"
          />
        </picture>
        {/* Overlay claro p/ contraste — Mobile/Tablet: degradê vertical com base quase opaca
            atrás de TODO o bloco de texto, zerando totalmente na área do logo/ponteiros */}
        <div
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(to_top,rgba(250,247,242,0.96)_0%,rgba(250,247,242,0.94)_40%,rgba(250,247,242,0.82)_52%,rgba(250,247,242,0.35)_64%,rgba(250,247,242,0)_76%)] lg:hidden"
          aria-hidden="true"
        />
        {/* Overlay claro p/ contraste — Desktop: degradê horizontal com stops explícitos,
            zerando totalmente em 51% da largura (bisel/pulseira do relógio sem véu) */}
        <div
          className="absolute inset-0 pointer-events-none hidden lg:block lg:bg-[linear-gradient(to_right,rgba(250,247,242,0.72)_0%,rgba(250,247,242,0.48)_34%,rgba(250,247,242,0)_51%)]"
          aria-hidden="true"
        />
      </div>

      {/* ===== Camada DARK MODE: cena escura + overlay escuro + (texto claro abaixo) ===== */}
      <div className="absolute inset-0 hidden dark:block">
        <picture className="absolute inset-0">
          <source media="(min-width: 1024px)" srcSet={HERO_IMAGE_DARK_DESKTOP} />
          <img
            src={HERO_IMAGE_DARK_MOBILE}
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="w-full h-full object-cover object-[center_18%] lg:object-center"
          />
        </picture>
        {/* Overlay escuro p/ contraste — Mobile/Tablet: degradê vertical com base quase opaca
            atrás de TODO o bloco de texto, zerando totalmente na área do logo/ponteiros */}
        <div
          className="absolute inset-0 pointer-events-none bg-[linear-gradient(to_top,rgba(22,19,17,0.96)_0%,rgba(22,19,17,0.93)_40%,rgba(22,19,17,0.80)_52%,rgba(22,19,17,0.35)_64%,rgba(22,19,17,0)_76%)] lg:hidden"
          aria-hidden="true"
        />
        {/* Overlay escuro p/ contraste — Desktop: degradê horizontal com stops explícitos,
            zerando totalmente em 51% da largura (bisel/pulseira do relógio sem véu) */}
        <div
          className="absolute inset-0 pointer-events-none hidden lg:block lg:bg-[linear-gradient(to_right,rgba(22,19,17,0.65)_0%,rgba(22,19,17,0.42)_34%,rgba(22,19,17,0)_51%)]"
          aria-hidden="true"
        />
      </div>

      {/* Conteúdo: ancorado embaixo no mobile, centralizado verticalmente no desktop.
          Cores dos textos alternam por tema via dark: (claro no dark, escuro no light). */}
      <div className="relative z-10 mx-auto flex h-full max-w-7xl items-end px-6 pb-8 pt-24 lg:items-center lg:px-10 lg:py-16">
        {/* lg:max-w-[46%]: garante respiro antes do bisel em 1024–1280px ("medida" sem encostar) */}
        <div className="max-w-xl text-left lg:max-w-[46%]">
          {/* Eyebrow: peso e contraste reforçados no light abaixo de lg; desktop mantém o atual */}
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7A5C38] dark:text-[#D4B487] lg:font-medium lg:text-[#8C6D46] dark:lg:text-[#C8A87C] mb-2.5 animate-slide-up">
            Curadoria em Relojoaria
          </p>

          {/* Headline: sans-serif reta, travada em 2 linhas via block (sem wrap natural) */}
          <h1
            id="hero-title"
            className="font-sans text-[clamp(1.9rem,3.4vw,3.4rem)] font-semibold leading-[1.06] tracking-[-0.025em] text-[#161311] dark:text-[#FAF7F2] animate-slide-up"
          >
            <span className="block">Relógios mecânicos</span>
            <span className="block text-[#8C6D46] dark:text-[#C8A87C]">
              customizados sob medida
            </span>
          </h1>

          {/* Subhead */}
          <p
            className="mt-3 max-w-md text-sm sm:text-base leading-relaxed text-[#161311]/85 dark:text-[#FAF7F2]/85 animate-slide-up"
            style={{ animationDelay: '80ms', animationFillMode: 'backwards' }}
          >
            Cada peça é única. Movimentos suíços, acabamento artesanal e design
            exclusivo para quem valoriza o tempo.
          </p>

          {/* CTAs: primário (coleção) + secundário (marcas) — empilhados no mobile.
              Inversão de tema: light usa botão espresso escuro; dark usa botão claro. */}
          <div
            className="mt-6 flex flex-col sm:flex-row gap-3 animate-slide-up"
            style={{ animationDelay: '160ms', animationFillMode: 'backwards' }}
          >
            <a
              href="#relogios"
              className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#161311] px-6 py-3 text-sm font-medium text-[#FAF7F2] transition hover:bg-[#2A2420] dark:bg-[#FAF7F2] dark:text-[#161311] dark:hover:bg-[#EAE2D6] active:scale-[0.98] cursor-pointer"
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
            {/* Botão secundário: fundo translúcido/fosco firme abaixo de lg (impede o bisel
                de vazar atrás do texto); desktop preserva o translúcido leve atual. */}
            <Link
              to="/marcas"
              className="inline-flex items-center justify-center rounded-sm border border-[#161311]/25 bg-[#FAF7F2]/85 backdrop-blur-sm lg:bg-[#FAF7F2]/25 lg:backdrop-blur-none px-6 py-3 text-sm font-medium text-[#161311] transition hover:border-[#8C6D46] hover:text-[#8C6D46] dark:border-[#FAF7F2]/35 dark:bg-[#161311]/75 dark:backdrop-blur-sm dark:lg:bg-[#161311]/25 dark:lg:backdrop-blur-none dark:text-[#FAF7F2] dark:hover:border-[#C8A87C] dark:hover:text-[#C8A87C] active:scale-[0.98] cursor-pointer"
            >
              Conheça as Marcas
            </Link>
          </div>

          {/* Selos de confiança: flex-wrap sem divisores fixos (nada de "|" órfão na quebra) */}
          <div
            className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-[#161311]/80 dark:text-[#FAF7F2]/80 animate-fade-in"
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
