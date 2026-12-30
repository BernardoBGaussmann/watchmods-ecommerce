import { Link } from 'react-router-dom';

// Pilares da proposta da loja, exibidos na home para apresentar o projeto.
const pilares = [
  {
    titulo: 'Curadoria pensada',
    texto: 'Seleção organizada por marca, movimento, estilo e faixa de preço para você encontrar o relógio certo sem se perder.',
    icone: 'M12 2l2.4 7.4h7.6l-6.2 4.5 2.4 7.4L12 16.8l-6.2 4.5 2.4-7.4L2 9.4h7.6L12 2z'
  },
  {
    titulo: 'Modelos prontos, sem alterações',
    texto: 'O catálogo reúne relógios de marcas estabelecidas, sem modificações sob encomenda — você escolhe entre modelos prontos e bem documentados.',
    icone: 'M4 7h16M4 17h16M9 4v6m6 4v6'
  },
  {
    titulo: 'Conhecimento acessível',
    texto: 'Conteúdo que explica calibres, tamanhos e cuidados, para escolher com informação em vez de só seguir tendências.',
    icone: 'M4 5.5A2.5 2.5 0 016.5 3H20v16H6.5A2.5 2.5 0 004 21V5.5zM4 18.5A2.5 2.5 0 016.5 16H20'
  }
];

/**
 * AboutSection — Apresenta os pilares da WatchModsBR e link para a página Sobre.
 */
export default function AboutSection() {
  return (
    <section
      className="border-t border-[#C6A15B]/30 bg-[#121212] px-6 py-20 text-[#F5F5F2] dark:bg-[#1D1D1B]"
      aria-labelledby="sobre-home-title"
    >
      <div className="max-w-7xl mx-auto">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-gold-bright mb-3">
            A WatchModsBR
          </p>
          <h2 id="sobre-home-title" className="text-3xl sm:text-4xl font-bold leading-tight">
            Mais do que relógios: curadoria e conhecimento
          </h2>
          <p className="mt-4 text-[#A8A8A3]">
            Um catálogo educacional para conhecer relógios mecânicos de marcas estabelecidas com calma e contexto.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {pilares.map((pilar) => (
            <article
              key={pilar.titulo}
              className="rounded-[var(--radius-2xl)] border border-white/15 bg-white/[0.03] p-6"
            >
              <svg
                className="w-7 h-7 text-gold-bright mb-4"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d={pilar.icone} />
              </svg>
              <h3 className="text-lg font-semibold mb-2">{pilar.titulo}</h3>
              <p className="text-sm text-[#A8A8A3] mb-0">{pilar.texto}</p>
            </article>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            to="/sobre"
            className="inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4 decoration-white/30 hover:decoration-[#C6A15B] hover:text-gold-bright transition-colors"
          >
            Conheça nossa história
            <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
