import { Link } from 'react-router-dom';

const contactEmail = import.meta.env.VITE_CONTACT_EMAIL || 'bernardogaussmann@gmail.com';

// Textos estáticos; cada rota usa uma chave de DOCS
const DOCS = {
  termos: {
    title: 'Termos de uso',
    paragraphs: [
      'Este site é um projeto educacional. Catálogo, carrinho e checkout apenas simulam uma compra: nenhum pagamento é cobrado e nenhum produto é enviado.',
      'O pedido nasce como "aguardando pagamento" apenas para registrar a simulação. Não há chave PIX ativa nem gateway de pagamento.',
      'Não existe CNPJ, razão social ou empresa por trás do site — por isso esses dados não aparecem aqui.',
      'Preços, estoque e parcelamento são dados de demonstração e podem mudar sem aviso.',
    ]
  },
  privacidade: {
    title: 'Política de privacidade',
    paragraphs: [
      'O checkout coleta nome, e-mail, WhatsApp e endereço (CEP, rua, número, complemento, bairro, cidade e estado) para criar o pedido simulado.',
      'Esses dados são enviados à API e armazenados em PostgreSQL/Supabase para simular e operar os pedidos; não são usados para marketing nem vendidos.',
      'Os registros ficam retidos até que o titular solicite a exclusão.',
      `Para pedir a exclusão dos seus dados, escreva para ${contactEmail}.`,
      'O carrinho fica no localStorage deste navegador. O endereço só é salvo após opt-in no checkout. Em "Minha conta", o botão "Esquecer meus dados neste navegador" apaga essas chaves.',
      'O comprovante é acessível pelo token de acesso do pedido ou, se você estiver logado, pela sua conta. O e-mail não é usado como chave de acesso.',
      'Não usamos cookies de publicidade nem rastreamento de terceiros com fins de marketing.',
    ]
  },
  trocas: {
    title: 'Política de trocas e devoluções',
    paragraphs: [
      'Em compras online reais, o Código de Defesa do Consumidor (art. 49) garante 7 dias corridos após o recebimento para desistência, com devolução do valor pago.',
      'Como este site é um projeto educacional, não há venda real: não existe produto para trocar, devolver ou receber.',
      'Esta página é apenas uma referência de como a política funcionaria em uma loja de verdade.',
    ]
  }
};

/**
 * Legal - Páginas estáticas de termos, privacidade e trocas
 * @param {Object} props
 * @param {'termos'|'privacidade'|'trocas'} props.page
 */
function Legal({ page }) {
  const doc = DOCS[page];

  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <article className="max-w-3xl mx-auto">
        <p className="text-xs font-semibold uppercase tracking-wider text-purple-600 dark:text-purple-400 mb-2">
          Projeto educacional — sem venda real
        </p>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">{doc.title}</h1>
        <div className="space-y-4 text-gray-600 dark:text-gray-400 leading-relaxed">
          {doc.paragraphs.map((text) => <p key={text}>{text}</p>)}
        </div>
        <nav className="mt-6" aria-label="Outras políticas">
          <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">
            Talvez você esteja procurando:
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {Object.entries(DOCS)
              .filter(([key]) => key !== page)
              .map(([key, doc]) => (
                <Link
                  key={key}
                  to={`/${key}`}
                  className="text-xs px-3 py-1.5 text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-purple-400 underline underline-offset-2 transition-colors"
                >
                  {doc.title}
                </Link>
              ))}
          </div>
        </nav>
        <Link to="/" className="inline-block mt-8 text-sm text-purple-600 dark:text-purple-400 hover:underline">
          ← Voltar para a vitrine
        </Link>
      </article>
    </section>
  );
}

export default Legal;
