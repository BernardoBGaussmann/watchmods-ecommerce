// Diferenciais reais do fluxo da loja (checkout simulado, frete grátis e até 12x).
const destaques = [
  {
    titulo: 'Frete grátis',
    texto: 'Sem custo de entrega em todo o pedido.',
    icone: 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3zM18 19a1.5 1.5 0 100-3 1.5 1.5 0 000 3z'
  },
  {
    titulo: 'Até 12x no cartão',
    texto: 'Simulação de parcelamento transparente no checkout.',
    icone: 'M3 6h18v12H3zM3 10h18M7 15h4'
  },
  {
    titulo: 'Estoque atualizado',
    texto: 'Disponibilidade conferida a cada pedido.',
    icone: 'M4 7l8-4 8 4v10l-8 4-8-4zM4 7l8 4 8-4M12 11v10'
  },
  {
    titulo: 'Compra simulada',
    texto: 'Nenhum pagamento é cobrado neste ambiente.',
    icone: 'M12 3l8 4v5c0 5-3.4 8.2-8 9-4.6-.8-8-4-8-9V7l8-4zM9 12l2 2 4-4'
  }
];

/**
 * StoreHighlights — Faixa compacta de diferenciais antes do rodapé.
 */
export default function StoreHighlights() {
  return (
    <section className="py-12 px-6 bg-bg border-t border-border" aria-label="Diferenciais da loja">
      <div className="max-w-7xl mx-auto grid grid-cols-2 lg:grid-cols-4 gap-6">
        {destaques.map((item) => (
          <div key={item.titulo} className="flex flex-col items-center text-center">
            <svg
              className="w-7 h-7 text-gold-on-light dark:text-gold mb-3"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.5}
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d={item.icone} />
            </svg>
            <h3 className="text-sm font-semibold text-fg mb-1">{item.titulo}</h3>
            <p className="text-xs text-muted mb-0">{item.texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
