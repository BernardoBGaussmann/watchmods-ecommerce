import { Link } from 'react-router-dom';
import { SOBRE } from '../content/sobre';

/**
 * About - página institucional da WatchModsBR.
 * O texto vive em src/content/sobre.js, marcado como proposta para revisão.
 */
export default function About() {
  return (
    <div className="bg-bg text-fg">
      <section className="relative overflow-hidden bg-accent-sand/70 px-6 pb-20 pt-16 dark:bg-dark-card sm:pb-28 sm:pt-24">
        <div
          className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-gold/10 blur-3xl dark:bg-gold/15"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-6xl">
          <p className="mb-8 text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold">
            {SOBRE.eyebrow}
          </p>
          <h1 className="max-w-none font-display text-4xl leading-[1] tracking-tight sm:text-5xl lg:text-6xl">
            {SOBRE.titulo}
          </h1>
          <p className="mt-8 max-w-4xl text-lg leading-relaxed text-muted sm:text-xl">
            {SOBRE.lead}
          </p>
        </div>
      </section>

      <section className="px-6 py-16 sm:py-24">
        <div className="mx-auto grid max-w-6xl gap-12 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-16 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] xl:gap-20">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="font-display text-xl leading-snug text-fg sm:text-2xl">
              {SOBRE.aside}
            </p>
            <p className="mt-6 text-sm leading-relaxed text-muted">
              WatchModsBR
            </p>
          </aside>

          <article className="min-w-0">
            {SOBRE.secoes.map((secao, indice) => (
              <section
                key={secao.id}
                id={secao.id}
                className={indice === 0 ? '' : 'mt-14 pt-2 sm:mt-16'}
              >
                <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-gold-on-light dark:text-gold">
                  0{indice + 1}
                </p>
                <h2 className="font-display text-3xl text-fg sm:text-4xl">
                  {secao.titulo}
                </h2>
                <div className="mt-6 max-w-[65ch] space-y-5 text-base leading-relaxed text-muted sm:text-lg">
                  {secao.paragrafos.map((paragrafo) => (
                    <p key={paragrafo.slice(0, 40)}>{paragrafo}</p>
                  ))}
                </div>
              </section>
            ))}

            <figure className="mt-14 rounded-[var(--radius-2xl)] bg-accent-sand/70 px-7 py-8 dark:bg-dark-card sm:px-10 sm:py-10">
              <span className="block font-display text-5xl leading-none text-gold/60 dark:text-gold/50" aria-hidden="true">“</span>
              <blockquote className="mt-3">
                <p className="font-display text-2xl leading-snug text-fg sm:text-3xl">
                  {SOBRE.citacao}
                </p>
              </blockquote>
              <span className="mt-3 block text-right font-display text-5xl leading-none text-gold/60 dark:text-gold/50" aria-hidden="true">”</span>
            </figure>
          </article>
        </div>
      </section>

      <section className="px-6 pb-16 sm:pb-24">
        <div className="mx-auto max-w-5xl rounded-[var(--radius-2xl)] bg-primary px-8 py-10 text-primary-foreground sm:px-12 sm:py-12">
          <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end">
            <div>
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
                Próximo passo
              </p>
              <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                {SOBRE.chamada.titulo}
              </h2>
              <p className="mt-3 max-w-xl text-primary-foreground/75">{SOBRE.chamada.texto}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {SOBRE.chamada.acoes.map((acao, indice) => (
                <Link
                  key={acao.to}
                  to={acao.to}
                  className={indice === 0
                    ? 'inline-flex items-center rounded-[var(--radius-lg)] bg-bg px-6 py-3 font-medium text-fg transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold'
                    : 'inline-flex items-center rounded-[var(--radius-lg)] bg-primary-foreground/10 px-6 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary-foreground/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold'}
                >
                  {acao.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
