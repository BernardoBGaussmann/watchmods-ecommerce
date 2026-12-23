import { Link } from 'react-router-dom';
import { SOBRE } from '../content/sobre';

/**
 * About - página institucional da WatchModsBR.
 * O texto vive em src/content/sobre.js, marcado como proposta para revisão.
 */
export default function About() {
  return (
    <div className="bg-bg text-fg">
      <section className="px-6 pb-16 pt-16 sm:pb-20 sm:pt-24">
        <div className="mx-auto max-w-5xl">
          <p className="mb-6 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold-on-light dark:text-gold">
            <span className="h-px w-10 bg-gold" aria-hidden="true" />
            {SOBRE.eyebrow}
          </p>
          <h1 className="max-w-3xl font-display text-4xl leading-[1.05] sm:text-5xl lg:text-6xl">
            {SOBRE.titulo}
          </h1>
          <p className="mt-8 max-w-2xl text-lg leading-relaxed text-muted sm:text-xl">
            {SOBRE.lead}
          </p>
        </div>
      </section>

      <section className="border-t border-border px-6 py-16 sm:py-20">
        <div className="mx-auto grid max-w-5xl gap-12 lg:grid-cols-[minmax(0,14rem)_minmax(0,1fr)] lg:gap-20">
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <p className="font-display text-2xl leading-snug text-fg">
              {SOBRE.aside}
            </p>
            <span className="mt-5 block h-px w-16 bg-gold" aria-hidden="true" />
          </aside>

          <article className="min-w-0">
            {SOBRE.secoes.map((secao, indice) => (
              <section key={secao.id} id={secao.id} className={indice === 0 ? '' : 'mt-12 border-t border-border pt-12'}>
                <h2 className="font-display text-2xl text-fg sm:text-3xl">
                  {secao.titulo}
                </h2>
                <div className="mt-5 max-w-[65ch] space-y-4 text-base leading-relaxed text-muted">
                  {secao.paragrafos.map((paragrafo) => (
                    <p key={paragrafo.slice(0, 40)}>{paragrafo}</p>
                  ))}
                </div>
              </section>
            ))}

            <blockquote className="mt-12 border-l-2 border-gold pl-6">
              <p className="max-w-[50ch] font-display text-xl leading-snug text-fg sm:text-2xl">
                “{SOBRE.citacao}”
              </p>
            </blockquote>
          </article>
        </div>
      </section>

      <section className="border-t border-border px-6 py-16 sm:py-20">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-3xl text-fg sm:text-4xl">
              {SOBRE.chamada.titulo}
            </h2>
            <p className="mt-2 text-muted">{SOBRE.chamada.texto}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            {SOBRE.chamada.acoes.map((acao, indice) => (
              <Link
                key={acao.to}
                to={acao.to}
                className={indice === 0
                  ? 'inline-flex items-center rounded-[var(--radius-lg)] bg-primary px-6 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary-hover'
                  : 'inline-flex items-center rounded-[var(--radius-lg)] border border-border px-6 py-3 font-medium text-fg transition-colors hover:border-gold hover:text-gold-on-light dark:hover:text-gold'}
              >
                {acao.label}
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
