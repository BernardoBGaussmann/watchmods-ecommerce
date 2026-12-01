import { Link } from 'react-router-dom';

// Número público de contato (somente dígitos); se não configurado, mostramos aviso
const WHATSAPP = (import.meta.env.VITE_WHATSAPP || '').replace(/\D/g, '');

/**
 * Contact - Página de contato via WhatsApp
 */
function Contact() {
  return (
    <section className="min-h-screen bg-white dark:bg-gray-900 py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Contato</h1>
        <p className="text-gray-600 dark:text-gray-400 mb-8">
          Tire dúvidas sobre os modelos e a customização. Atendimento de segunda a sexta, das 9h às 18h.
        </p>
        {WHATSAPP ? (
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors"
          >
            Falar no WhatsApp
          </a>
        ) : (
          <p className="text-sm text-gray-500 dark:text-gray-400" role="status">
            Canal de atendimento em configuração. Volte em breve.
          </p>
        )}
        <p className="mt-8 text-sm text-gray-500 dark:text-gray-400">
          Este é um projeto educacional: não há venda real. Veja os{' '}
          <Link to="/termos" className="underline hover:text-purple-600">termos de uso</Link>.
        </p>
      </div>
    </section>
  );
}

export default Contact;
