import { Link } from 'react-router-dom';

// Número público de contato (somente dígitos); se não configurado, mostramos aviso
const WHATSAPP = (import.meta.env.VITE_WHATSAPP || '').replace(/\D/g, '');

/**
 * Contact - Página de contato via WhatsApp
 */
function Contact() {
  return (
    <section className="min-h-screen bg-bg py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <h1 className="text-3xl font-bold text-fg mb-4">Contato</h1>
        <p className="text-muted mb-8">
          Tire dúvidas sobre os modelos e a customização. Atendimento de segunda a sexta, das 9h às 18h.
        </p>
        {WHATSAPP ? (
          <a
            href={`https://wa.me/${WHATSAPP}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]"
          >
            Falar no WhatsApp
          </a>
        ) : (
          <p className="text-sm text-muted" role="status">
            Canal de atendimento em configuração. Volte em breve.
          </p>
        )}
        <p className="mt-8 text-sm text-muted">
          Este é um projeto educacional: não há venda real. Veja os{' '}
          <Link to="/termos" className="underline hover:text-primary cursor-pointer">termos de uso</Link>.
        </p>
      </div>
    </section>
  );
}

export default Contact;
