import { Link } from 'react-router-dom';

// Textos estáticos; cada rota usa uma chave de DOCS
const DOCS = {
  termos: {
    title: 'Termos de uso',
    paragraphs: [
      'Este site é um projeto educacional. O catálogo, o carrinho e o checkout apenas simulam uma compra: nada é cobrado e nenhum produto é enviado.',
      'Não existe CNPJ, razão social ou empresa por trás do site — por isso esses dados não aparecem aqui.',
      'Preços, estoque e parcelamento são dados de demonstração e podem mudar sem aviso.',
      'Ao usar o site, você concorda que os pedidos criados são apenas uma simulação técnica.'
    ]
  },
  privacidade: {
    title: 'Política de privacidade',
    paragraphs: [
      'O checkout coleta nome, e-mail, WhatsApp e endereço (CEP, rua, número, complemento, bairro, cidade e estado).',
      'Esses dados são usados apenas para simular o pedido e gerar o comprovante; não são usados para marketing nem compartilhados.',
      'Hoje os pedidos ficam em memória no servidor da API: ao reiniciar o servidor, eles se perdem.',
      'O carrinho fica salvo no localStorage do seu navegador. O e-mail do pedido não é gravado no navegador.',
      'Não há rastreamento de terceiros, cookies de anúncios ou venda de dados.'
    ]
  },
  trocas: {
    title: 'Política de trocas e devoluções',
    paragraphs: [
      'Em compras online reais, o Código de Defesa do Consumidor (art. 49) garante 7 dias corridos após o recebimento para desistência, com devolução do valor pago.',
      'Como este site é um projeto educacional, não há venda real: não existe produto para trocar, devolver ou receber.',
      'Esta página é apenas uma referência de como a política funcionaria em uma loja de verdade.'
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
