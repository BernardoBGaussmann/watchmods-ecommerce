import { Link } from 'react-router-dom';

// Guias curtos: cada cartão aponta para um recorte útil do catálogo ou para a página Sobre.
const guias = [
  {
    numero: '01',
    titulo: 'Automático ou quartzo?',
    texto: 'Entenda como cada calibre funciona, o que muda no uso diário e qual combina melhor com sua rotina.',
    to: '/relogios?movimento=automatico',
    acao: 'Ver automáticos'
  },
  {
    numero: '02',
    titulo: 'Qual tamanho de caixa escolher?',
    texto: 'Diâmetro, formato do pulso e presença no braço: três critérios simples para acertar na medida.',
    to: '/relogios?tamanho=37-39',
    acao: 'Explorar tamanhos'
  },
  {
    numero: '03',
    titulo: 'Cuidados que fazem durar',
    texto: 'Guarda, limpeza e revisão periódica: hábitos que preservam o movimento mecânico por anos.',
    to: '/sobre',
    acao: 'Conhecer a WatchModsBR'
  }
];

/**
 * CollectorGuide — Seção editorial com orientações para quem está começando a colecionar.
 */
export default function CollectorGuide() {
  return (
    <section className="py-20 px-6 bg-bg border-t border-border" aria-labelledby="guia-home-title">
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-on-light dark:text-gold mb-3">
            Guia do colecionador
          </p>
          <h2 id="guia-home-title" className="text-3xl sm:text-4xl font-bold text-fg leading-tight">
            Escolha com informação
          </h2>
          <p className="mt-3 text-muted">
            Noções essenciais para aproveitar o catálogo com mais confiança.
          </p>
        </div>

        {/* Colunas editoriais com regra superior, sem caixas: quebra a repetição de cards. */}
        <div className="grid md:grid-cols-3 gap-8 md:gap-10">
          {guias.map((guia) => (
            <article key={guia.numero} className="flex flex-col border-t border-border pt-6">
              <span className="text-xs font-semibold tracking-widest text-gold-on-light dark:text-gold mb-4">
                {guia.numero}
              </span>
              <h3 className="text-lg font-semibold text-fg mb-3">{guia.titulo}</h3>
              <p className="text-sm text-muted mb-6 flex-1">{guia.texto}</p>
              <Link
                to={guia.to}
                className="inline-flex items-center gap-2 self-start text-sm font-medium text-fg underline underline-offset-4 decoration-border hover:decoration-gold hover:text-gold-on-light dark:hover:text-gold transition-colors"
              >
                {guia.acao} <span aria-hidden="true">→</span>
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
