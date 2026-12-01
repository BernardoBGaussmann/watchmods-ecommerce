import { Link } from 'react-router-dom';

/**
 * NotFound - Página 404 para rotas inexistentes
 */
function NotFound() {
  return (
    <section className="min-h-screen flex items-center justify-center bg-white dark:bg-gray-900 px-6">
      <div className="text-center max-w-md">
        <p className="text-6xl font-bold text-purple-600 dark:text-purple-400 mb-4">404</p>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-4">Página não encontrada</h1>
        <p className="text-gray-600 dark:text-gray-400 mb-8">
          O endereço que você procurou não existe ou foi movido.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/" className="px-6 py-3 bg-purple-600 text-white font-medium rounded-lg hover:bg-purple-700 transition-colors">
            Ir para a vitrine
          </Link>
          <Link to="/relogios" className="px-6 py-3 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg hover:border-purple-600 hover:text-purple-600 transition-colors">
            Ver relógios
          </Link>
        </div>
      </div>
    </section>
  );
}

export default NotFound;
