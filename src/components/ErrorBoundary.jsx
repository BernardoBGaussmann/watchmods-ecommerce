import { Component } from 'react';

/**
 * ErrorBoundary - Captura erros de render das rotas e mostra um fallback
 */
class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
        <div className="text-center max-w-md">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Algo deu errado</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-8">
            Ocorreu um erro inesperado. Recarregue a página para tentar novamente.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors"
          >
            Recarregar página
          </button>
        </div>
      </section>
    );
  }
}

export default ErrorBoundary;
