import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import Hero from './components/Hero';
import WatchGrid from './components/WatchGrid';
import ErrorBoundary from './components/ErrorBoundary';
import ProtectedRoute from './components/ProtectedRoute';
import AdminRoute from './components/admin/AdminRoute';
import AdminLayout from './components/admin/AdminLayout';
import AuthProvider from './context/AuthContext';
import WatchDetails from './pages/WatchDetails';
import Cart from './pages/Cart';
import Watches from './pages/Watches';
import Checkout from './pages/Checkout';
import OrderConfirmation from './pages/OrderConfirmation';
import { Login, Register, ForgotPassword, ResetPassword, AuthCallback } from './pages/Auth';
import Account from './pages/Account';
import Contact from './pages/Contact';
import About from './pages/About';
import Marcas from './pages/Marcas';
import MarcaDetalhe from './pages/MarcaDetalhe';
import Legal from './pages/Legal';
import NotFound from './pages/NotFound';
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminOrders from './pages/admin/AdminOrders';
import AdminWatches from './pages/admin/AdminWatches';
import AdminMarcas from './pages/admin/AdminMarcas';
import AdminAudit from './pages/admin/AdminAudit';
import { getWatches, reconcileCart } from './data/watches';

/**
 * ScrollToTop - Componente que rola para o topo a cada mudança de rota
 */
function ScrollToTop() {
  const { pathname } = useLocation();
  
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  
  return null;
}

/**
 * CartSync - Reconcilia o carrinho com GET /relogios ao abrir carrinho/checkout
 */
function CartSync({ setCart }) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (pathname !== '/carrinho' && pathname !== '/checkout') return;
    getWatches()
      .then((catalog) => setCart((prevCart) => reconcileCart(prevCart, catalog)))
      // Falha de rede não deve quebrar o carrinho; o backend valida no checkout
      .catch((err) => console.error('Falha ao sincronizar carrinho:', err));
  }, [pathname, setCart]);

  return null;
}

/**
 * App - Componente raiz da aplicação WatchModsBR
 * Inclui Header, Hero, área principal de conteúdo e Footer
 * Configura rotas com react-router-dom
 * Gerencia estado do carrinho de compras (persistido no localStorage)
 */
function App() {
  // Estado do carrinho: array de itens { ...watch, quantity }
  // Inicializa lendo do localStorage (lazy initializer)
  const [cart, setCart] = useState(() => {
    try {
      const stored = localStorage.getItem('watchmodsbr_cart');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  // Persiste carrinho no localStorage a cada mudança
  useEffect(() => {
    localStorage.setItem('watchmodsbr_cart', JSON.stringify(cart));
  }, [cart]);

  // Adiciona relógio ao carrinho ou incrementa quantidade, respeitando o estoque conhecido
  // Armazena apenas id, quantity e installments (backend recalcula preços)
  const addToCart = (watch, installments = null) => {
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.id === watch.id);
      if (existingIndex >= 0) {
        // Já existe: incrementa quantity sem passar do estoque
        const updated = [...prevCart];
        const current = updated[existingIndex];
        const quantity = watch.stock == null ? current.quantity + 1 : Math.min(current.quantity + 1, watch.stock);
        updated[existingIndex] = { ...current, quantity, stock: watch.stock };
        return updated;
      }
      // Novo item: não entra fora de estoque
      if (watch.stock !== undefined && watch.stock <= 0) return prevCart;
      return [...prevCart, { id: watch.id, name: watch.name, price: watch.price, imageUrl: watch.imageUrl, caseSize: watch.caseSize, stock: watch.stock, quantity: 1, installments }];
    });
  };

  // Atualiza quantidade do item (+1 ou -1), remove se chegar a 0
  const updateQuantity = (id, amount) => {
    setCart((prevCart) => {
      const existingIndex = prevCart.findIndex((item) => item.id === id);
      if (existingIndex < 0) return prevCart;
      
      const newQuantity = prevCart[existingIndex].quantity + amount;
      if (newQuantity <= 0) {
        // Remove item se quantidade <= 0
        return prevCart.filter((item) => item.id !== id);
      }
      // Atualiza quantidade
      const updated = [...prevCart];
      updated[existingIndex] = { ...updated[existingIndex], quantity: newQuantity };
      return updated;
    });
  };

  // Remove item do carrinho
  const removeFromCart = (id) => {
    setCart((prevCart) => prevCart.filter((item) => item.id !== id));
  };

  // Limpa carrinho completamente
  const clearCart = () => {
    setCart([]);
  };

  // Total de itens no carrinho (soma das quantidades)
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <AuthProvider>
      <BrowserRouter>
        <ScrollToTop />
        <CartSync setCart={setCart} />
        <div className="min-h-screen bg-bg flex flex-col">
          {/* Header fixo - recebe contador do carrinho */}
          <Header cartCount={cartCount} />
          
          {/* Área principal de conteúdo - flex-1 empurra footer para baixo */}
          <main className="flex-1 pt-16">
            <ErrorBoundary>
              <Routes>
            {/* Rota home: Hero + WatchGrid */}
            <Route path="/" element={
              <>
                <Hero />
                <WatchGrid />
                {/* Conteúdo adicional */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
                  <div className="text-center">
                    <h1 className="text-4xl sm:text-5xl font-bold text-fg mb-4">
                      WatchModsBR
                    </h1>
                    <p className="text-lg text-muted">
                      Seu e-commerce de relógios premium
                    </p>
                  </div>
                </div>
              </>
            } />
            {/* Rota listagem de todos os relógios */}
            <Route path="/relogios" element={<Watches />} />
            {/* Rota detalhes do relógio - recebe função addToCart */}
            <Route path="/relogio/:id" element={<WatchDetails cart={cart} onAddToCart={addToCart} />} />
            {/* Rota carrinho - recebe cart e funções de gerenciamento */}
            <Route path="/carrinho" element={<Cart cart={cart} onUpdateQuantity={updateQuantity} onRemoveItem={removeFromCart} />} />
            {/* Rota checkout - recebe cart e função para limpar após pedido */}
            <Route path="/checkout" element={<Checkout cart={cart} onClearCart={clearCart} />} />
            {/* Comprovante do pedido em URL própria */}
            <Route path="/pedido/:id" element={<OrderConfirmation />} />
            {/* Conta do cliente (opcional; visitante continua comprando) */}
            <Route path="/entrar" element={<Login />} />
            <Route path="/criar-conta" element={<Register />} />
            <Route path="/recuperar-senha" element={<ForgotPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/auth/callback" element={<AuthCallback />} />
            <Route path="/minha-conta" element={<ProtectedRoute><Account /></ProtectedRoute>} />
            {/* Institucional */}
            <Route path="/contato" element={<Contact />} />
            <Route path="/sobre" element={<About />} />
            <Route path="/marcas" element={<Marcas />} />
            <Route path="/marca/:slug" element={<MarcaDetalhe />} />
            <Route path="/termos" element={<Legal page="termos" />} />
            <Route path="/privacidade" element={<Legal page="privacidade" />} />
            <Route path="/trocas" element={<Legal page="trocas" />} />
            {/* Painel admin (só para admin ativo) */}
            <Route path="/admin" element={<AdminRoute><AdminLayout /></AdminRoute>}>
              <Route index element={<AdminDashboard />} />
              <Route path="pedidos" element={<AdminOrders />} />
              <Route path="relogios" element={<AdminWatches />} />
              <Route path="marcas" element={<AdminMarcas />} />
              <Route path="auditoria" element={<AdminAudit />} />
            </Route>
            {/* Rota inexistente */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </ErrorBoundary>
        </main>
        
        {/* Footer */}
        <Footer />
      </div>
      </BrowserRouter>
    </AuthProvider>
  )
}

export default App