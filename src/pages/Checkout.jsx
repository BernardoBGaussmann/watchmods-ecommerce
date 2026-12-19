import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { formatPrice, calculateInstallments } from '../data/watches';
import { createOrder } from '../api.js';
import { useAuth } from '../lib/auth';
import { getDefaultAddress, saveAddress } from '../lib/addresses';
import { shippingEstimate } from '../utils/shippingEstimate';
import { Button } from '../components/ui';
import { triggerPressGlow } from '../lib/pressGlow';

/**
 * Checkout - Página de finalização de pedido
 * Envia pedido para o backend via POST /pedidos
 * @param {Object} props - Props do componente
 * @param {Array} props.cart - Array de itens no carrinho
 * @param {Function} props.onClearCart - Função para limpar carrinho após pedido
 * @returns {JSX.Element} Página de checkout
 */
function Checkout({ cart, onClearCart }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  // Mesma chave enquanto a tentativa não termina, inclusive no retry após falha
  const idempotencyKey = useRef(null);
  const [isLoadingCep, setIsLoadingCep] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Estado único do formulário; nome/e-mail começam como null para herdar a sessão.
  // Endereço vem do endereço principal salvo na conta (ou do último usado).
  const [input, setInput] = useState(() => {
    const address = getDefaultAddress() || {};
    return {
      fullName: null,
      email: null,
      whatsapp: '',
      ...address,
      paymentMethod: 'pix',
      parcelas: 1,
      termsAccepted: false,
      saveAddress: false
    };
  });

  // Valores derivados: usuário logado preenche o que ainda não foi digitado
  const formData = {
    ...input,
    fullName: input.fullName ?? user?.user_metadata?.nome ?? user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? '',
    email: input.email ?? user?.email ?? ''
  };

  const [errors, setErrors] = useState({});

  // Classes reutilizáveis para inputs
  const inputClass = 'w-full px-4 py-3 rounded-[var(--radius-lg)] border bg-card bg-card text-fg focus:ring-2 focus:ring-gold focus:border-transparent transition-colors';
  const errorClass = 'border-destructive/40';
  const normalClass = 'border-border';

  // Preço base do item (sem juros - backend recalcula)
  const getItemPrice = (item) => item.price;

  const subtotal = cart.reduce((sum, item) => sum + getItemPrice(item) * item.quantity, 0);

  // Total com juros pela mesma tabela do backend (backend/utils/installments.js)
  const parcelas = Number(formData.parcelas) || 1;
  const installmentOptions = calculateInstallments(subtotal);
  const creditOption = formData.paymentMethod === 'credito' ? installmentOptions.find((opt) => opt.installments === parcelas) : null;
  const totalFinal = creditOption ? creditOption.totalAmount : subtotal;
  const hasUnavailable = cart.some((item) => item.unavailable);
  const estimate = shippingEstimate(formData.state);

  // Busca CEP via ViaCEP
  const fetchCep = async (cepValue) => {
    const cleanCep = cepValue.replace(/\D/g, '');
    if (cleanCep.length !== 8) return;

    setIsLoadingCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setInput(prev => ({ ...prev, street: data.logradouro || '', neighborhood: data.bairro || '', city: data.localidade || '', state: data.uf || '' }));
      } else {
        setInput(prev => ({ ...prev, street: '', neighborhood: '', city: '', state: '' }));
      }
    } catch (e) { console.error('Erro ao buscar CEP:', e); }
    finally { setIsLoadingCep(false); }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setInput(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    if (errors[name]) setErrors(prev => ({ ...prev, [name]: null }));
  };

  const handleCepChange = (e) => {
    const value = e.target.value.replace(/\D/g, '').slice(0, 8);
    setInput(prev => ({ ...prev, cep: value }));
  };

  const handleCepBlur = (e) => {
    const value = e.target.value.replace(/\D/g, '');
    if (value.length === 8) fetchCep(value);
  };

  const validateForm = () => {
    const newErrors = {};
    if (!formData.fullName.trim()) newErrors.fullName = 'Nome completo é obrigatório';
    if (!formData.email.trim()) newErrors.email = 'E-mail é obrigatório';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'E-mail inválido';
    if (!formData.whatsapp.trim()) newErrors.whatsapp = 'WhatsApp é obrigatório';
    if (!formData.cep.trim()) newErrors.cep = 'CEP é obrigatório';
    else if (formData.cep.replace(/\D/g, '').length !== 8) newErrors.cep = 'CEP deve ter 8 dígitos';
    if (!formData.street.trim()) newErrors.street = 'Rua é obrigatória';
    if (!formData.number.trim()) newErrors.number = 'Número é obrigatório';
    if (!formData.neighborhood.trim()) newErrors.neighborhood = 'Bairro é obrigatório';
    if (!formData.city.trim()) newErrors.city = 'Cidade é obrigatória';
    if (!formData.state.trim()) newErrors.state = 'Estado é obrigatório';
    if (formData.paymentMethod === 'credito' && (!formData.parcelas || formData.parcelas < 1)) {
      newErrors.parcelas = 'Selecione o número de parcelas';
    }
    if (!formData.termsAccepted) newErrors.termsAccepted = 'Aceite os termos e a política de privacidade para finalizar';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    if (hasUnavailable) {
      setSubmitError('Remova os itens indisponíveis do carrinho para finalizar.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const key = idempotencyKey.current || crypto.randomUUID();
    idempotencyKey.current = key;

    try {
      // Monta payload para o backend
      const payload = {
        itens: cart.map(item => ({
          id: item.id,
          quantity: item.quantity
        })),
        cliente: {
          nome: formData.fullName,
          email: formData.email,
          whatsapp: formData.whatsapp
        },
        endereco: {
          cep: formData.cep,
          rua: formData.street,
          numero: formData.number,
          complemento: formData.complement,
          bairro: formData.neighborhood,
          cidade: formData.city,
          estado: formData.state
        },
        pagamento: {
          metodo: formData.paymentMethod,
          parcelas: formData.paymentMethod === 'credito' ? formData.parcelas : 1
        }
      };

      const result = await createOrder(payload, key);

      // Opt-in: salva o endereço neste navegador apenas se o cliente marcou a caixa
      if (formData.saveAddress) {
        saveAddress({
          id: input.id,
          label: input.label || '',
          cep: formData.cep,
          street: formData.street,
          number: formData.number,
          complement: formData.complement,
          neighborhood: formData.neighborhood,
          city: formData.city,
          state: formData.state
        }, true);
      }

      // Token de acesso fica só no state da navegação (nunca na URL)
      onClearCart();
      idempotencyKey.current = null;
      navigate(`/pedido/${result.pedidoId}`, { state: { token: result.accessToken } });
    } catch (err) {
      if (err.status === 409) idempotencyKey.current = null; // payload diferente: nova tentativa
      setSubmitError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Carrinho vazio
  if (cart.length === 0) {
    return (
      <section className="min-h-screen bg-bg py-16 px-6 flex items-center justify-center">
        <div className="text-center max-w-md">
          <p className="text-6xl mb-4">🛒</p>
          <h1 className="text-3xl font-bold text-fg mb-4">Nenhum item para finalizar</h1>
          <p className="text-muted mb-8">Adicione relógios ao carrinho antes de prosseguir.</p>
          <Link to="/" className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">← Voltar para a vitrine</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-bg py-16 px-6">
      <div className="max-w-7xl mx-auto">
        <Link to="/carrinho" className="inline-flex items-center gap-2 text-sm text-muted hover:text-primary mb-8 cursor-pointer">← Voltar ao carrinho</Link>
        <h1 className="text-4xl font-bold text-fg mb-8">Finalizar Pedido</h1>
        {!user && (
          <p className="-mt-4 mb-8 text-sm text-muted">
            Comprando como visitante. <Link to="/entrar" state={{ from: '/checkout' }} className="text-primary hover:underline">Entre</Link> para preencher seus dados.
          </p>
        )}

        <div className="grid lg:grid-cols-3 gap-8">
          {/* Formulário */}
          <form onSubmit={handleSubmit} className="lg:col-span-2 space-y-8">
            {/* Avisos do carrinho sincronizado */}
            {hasUnavailable && (
              <div className="bg-destructive/10 border border-destructive/40 rounded-[var(--radius-xl)] p-4 mb-6" role="alert">
                <p className="text-destructive font-medium">
                  Há itens indisponíveis no carrinho. <Link to="/carrinho" className="underline">Volte ao carrinho</Link> e remova-os para finalizar.
                </p>
              </div>
            )}
            {cart.some((item) => item.priceChangedFrom) && (
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-[var(--radius-xl)] p-4 mb-6" role="status">
                <p className="text-yellow-800 dark:text-yellow-200 font-medium">
                  O preço de um item foi atualizado. O resumo ao lado já usa o valor atual.
                </p>
              </div>
            )}

            {/* Erro de submissão (ex: estoque insuficiente) */}
            {submitError && (
              <div className="bg-destructive/10 border border-destructive/40 rounded-[var(--radius-xl)] p-4 mb-6" role="alert">
                <p className="text-destructive font-medium">{submitError}</p>
              </div>
            )}

            {/* Dados Pessoais */}
            <fieldset className="bg-card rounded-[var(--radius-2xl)] border border-border p-6">
              <legend className="text-xl font-semibold text-fg mb-6">Dados Pessoais</legend>
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="sm:col-span-2">
                  <label htmlFor="fullName" className="block text-sm font-medium text-fg mb-1">Nome completo <span className="text-destructive">*</span></label>
                  <input id="fullName" name="fullName" value={formData.fullName} onChange={handleChange} className={`${inputClass} ${errors.fullName ? errorClass : normalClass}`} placeholder="João da Silva" aria-invalid={errors.fullName ? 'true' : 'false'} />
                  {errors.fullName && <p className="mt-1 text-sm text-destructive" role="alert">{errors.fullName}</p>}
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-fg mb-1">E-mail <span className="text-destructive">*</span></label>
                  <input type="email" id="email" name="email" value={formData.email} onChange={handleChange} className={`${inputClass} ${errors.email ? errorClass : normalClass}`} placeholder="joao@email.com" aria-invalid={errors.email ? 'true' : 'false'} />
                  {errors.email && <p className="mt-1 text-sm text-destructive" role="alert">{errors.email}</p>}
                </div>
                <div>
                  <label htmlFor="whatsapp" className="block text-sm font-medium text-fg mb-1">WhatsApp <span className="text-destructive">*</span></label>
                  <input type="tel" id="whatsapp" name="whatsapp" value={formData.whatsapp} onChange={handleChange} className={`${inputClass} ${errors.whatsapp ? errorClass : normalClass}`} placeholder="(11) 99999-9999" aria-invalid={errors.whatsapp ? 'true' : 'false'} />
                  {errors.whatsapp && <p className="mt-1 text-sm text-destructive" role="alert">{errors.whatsapp}</p>}
                </div>
              </div>
            </fieldset>

            {/* Endereço */}
            <fieldset className="bg-card rounded-[var(--radius-2xl)] border border-border p-6">
              <legend className="text-xl font-semibold text-fg mb-6">Endereço de Entrega</legend>
              <div className="grid sm:grid-cols-2 gap-6">
                <div className="relative">
                  <label htmlFor="cep" className="block text-sm font-medium text-fg mb-1">CEP <span className="text-destructive">*</span></label>
                  <input id="cep" name="cep" value={formData.cep} onChange={handleCepChange} onBlur={handleCepBlur} maxLength={9} className={`${inputClass} ${errors.cep ? errorClass : normalClass} pr-12`} placeholder="00000-000" aria-invalid={errors.cep ? 'true' : 'false'} />
                  {isLoadingCep && <span className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-primary">⟳</span>}
                  {errors.cep && <p className="mt-1 text-sm text-destructive" role="alert">{errors.cep}</p>}
                  {estimate && (
                    <p className="mt-2 text-sm text-green-700 dark:text-green-400">
                      Frete grátis — prazo estimado: {estimate.min} a {estimate.max} dias úteis
                    </p>
                  )}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="street" className="block text-sm font-medium text-fg mb-1">Rua <span className="text-destructive">*</span></label>
                  <input id="street" name="street" value={formData.street} onChange={handleChange} className={`${inputClass} ${errors.street ? errorClass : normalClass}`} placeholder="Rua das Flores" aria-invalid={errors.street ? 'true' : 'false'} />
                  {errors.street && <p className="mt-1 text-sm text-destructive" role="alert">{errors.street}</p>}
                </div>
                <div>
                  <label htmlFor="number" className="block text-sm font-medium text-fg mb-1">Número <span className="text-destructive">*</span></label>
                  <input id="number" name="number" value={formData.number} onChange={handleChange} className={`${inputClass} ${errors.number ? errorClass : normalClass}`} placeholder="123" aria-invalid={errors.number ? 'true' : 'false'} />
                  {errors.number && <p className="mt-1 text-sm text-destructive" role="alert">{errors.number}</p>}
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="complement" className="block text-sm font-medium text-fg mb-1">Complemento (opcional)</label>
                  <input id="complement" name="complement" value={formData.complement} onChange={handleChange} className={inputClass} placeholder="Apto 101, Bloco B" />
                </div>
                <div>
                  <label htmlFor="neighborhood" className="block text-sm font-medium text-fg mb-1">Bairro <span className="text-destructive">*</span></label>
                  <input id="neighborhood" name="neighborhood" value={formData.neighborhood} onChange={handleChange} className={`${inputClass} ${errors.neighborhood ? errorClass : normalClass}`} placeholder="Centro" aria-invalid={errors.neighborhood ? 'true' : 'false'} />
                  {errors.neighborhood && <p className="mt-1 text-sm text-destructive" role="alert">{errors.neighborhood}</p>}
                </div>
                <div>
                  <label htmlFor="city" className="block text-sm font-medium text-fg mb-1">Cidade <span className="text-destructive">*</span></label>
                  <input id="city" name="city" value={formData.city} onChange={handleChange} className={`${inputClass} ${errors.city ? errorClass : normalClass}`} placeholder="São Paulo" aria-invalid={errors.city ? 'true' : 'false'} />
                  {errors.city && <p className="mt-1 text-sm text-destructive" role="alert">{errors.city}</p>}
                </div>
                <div>
                  <label htmlFor="state" className="block text-sm font-medium text-fg mb-1">Estado <span className="text-destructive">*</span></label>
                  <select id="state" name="state" value={formData.state} onChange={handleChange} className={`${inputClass} ${errors.state ? errorClass : normalClass}`} aria-invalid={errors.state ? 'true' : 'false'}>
                    <option value="">Selecione</option>
                    {['AC','AL','AM','AP','BA','CE','DF','ES','GO','MA','MG','MS','MT','PA','PB','PE','PI','PR','RJ','RN','RO','RR','RS','SC','SE','SP','TO'].map(uf => <option key={uf} value={uf}>{uf}</option>)}
                  </select>
                  {errors.state && <p className="mt-1 text-sm text-destructive" role="alert">{errors.state}</p>}
                </div>
              </div>
            </fieldset>

            {/* Opt-in para guardar o endereço neste navegador */}
            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                name="saveAddress"
                checked={formData.saveAddress}
                onChange={handleChange}
                className="mt-1 w-4 h-4 rounded border-border text-primary focus:ring-gold"
              />
              <span className="text-sm text-muted">
                Salvar endereço neste navegador para preencher o próximo checkout (opcional).
              </span>
            </label>

            {/* Pagamento */}
            <fieldset className="bg-card rounded-[var(--radius-2xl)] border border-border p-6">
              <legend className="text-xl font-semibold text-fg mb-6">Forma de Pagamento</legend>
              <div className="grid sm:grid-cols-2 gap-4">
                {['pix', 'credito'].map(method => (
                  <label key={method} className={`relative cursor-pointer p-4 rounded-[var(--radius-xl)] border-2 transition-colors ${formData.paymentMethod === method ? 'border-primary bg-primary/10' : 'border-border hover:border-primary'}`}>
                    <input type="radio" name="paymentMethod" value={method} checked={formData.paymentMethod === method} onChange={handleChange} className="sr-only" />
                    <div className="flex items-center gap-4">
                      <div className={`w-10 h-10 rounded-[var(--radius-lg)] flex items-center justify-center text-xl ${method === 'pix' ? 'bg-green-100 dark:bg-green-900/30' : 'bg-primary/10'}`}>
                        {method === 'pix' ? '💚' : '💳'}
                      </div>
                      <div>
                        <p className="font-medium text-fg">{method === 'pix' ? 'Pix' : 'Cartão de Crédito'}</p>
                        <p className="text-sm text-muted">{method === 'pix' ? 'Simulação — nenhum pagamento é cobrado' : 'Simulação de parcelamento — 1x com 3,16% de juros'}</p>
                      </div>
                    </div>
                    {formData.paymentMethod === method && <span className="absolute top-2 right-2 w-5 h-5 bg-primary text-primary-foreground rounded-[var(--radius-full)] flex items-center justify-center text-xs">✓</span>}
                  </label>
                ))}
              </div>

              {/* Parcelas - só aparece se cartão de crédito */}
              {formData.paymentMethod === 'credito' && (
                <div className="mt-4">
                  <label htmlFor="parcelas" className="block text-sm font-medium text-fg mb-1">
                    Número de Parcelas <span className="text-destructive">*</span>
                  </label>
                  <select
                    id="parcelas"
                    name="parcelas"
                    value={formData.parcelas}
                    onChange={handleChange}
                    className={`${inputClass} ${errors.parcelas ? errorClass : normalClass}`}
                    aria-invalid={errors.parcelas ? 'true' : 'false'}
                  >
                    <option value="">Selecione</option>
                    {installmentOptions.map((opt) => (
                      <option key={opt.installments} value={opt.installments}>
                        {opt.installments}x de {formatPrice(opt.installmentAmount)}
                      </option>
                    ))}
                  </select>
                  {errors.parcelas && <p className="mt-1 text-sm text-destructive" role="alert">{errors.parcelas}</p>}
                  <p className="mt-1 text-xs text-muted">
                    1x no cartão já inclui o acréscimo de 3,16%; o total com juros aparece no resumo.
                  </p>
                </div>
              )}
            </fieldset>

            {/* Consentimento obrigatório */}
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="termsAccepted"
                name="termsAccepted"
                checked={formData.termsAccepted}
                onChange={handleChange}
                className="mt-1 w-4 h-4 rounded border-border text-primary focus:ring-gold"
                aria-invalid={errors.termsAccepted ? 'true' : 'false'}
              />
              <label htmlFor="termsAccepted" className="text-sm text-muted">
                Li e aceito os{' '}
                <Link to="/termos" className="underline hover:text-primary">termos de uso</Link>{' '}
                e a{' '}
                <Link to="/privacidade" className="underline hover:text-primary">política de privacidade</Link>
                <span className="text-destructive">*</span>
              </label>
            </div>
            {errors.termsAccepted && <p className="mt-1 text-sm text-destructive" role="alert">{errors.termsAccepted}</p>}

            <Button type="submit" size="lg" className="w-full mt-2 hover:text-gold-bright dark:hover:text-gold-on-light" onClick={(event) => triggerPressGlow(event.currentTarget)} loading={isSubmitting} disabled={isSubmitting}>Finalizar Pedido</Button>
          </form>

          {/* Resumo do Pedido */}
          <aside className="lg:col-span-1">
            <div className="bg-card rounded-[var(--radius-2xl)] border border-border p-6 sticky top-24">
              <h2 className="text-xl font-semibold text-fg mb-4">Resumo do Pedido</h2>
              <div className="space-y-4 mb-6 max-h-64 overflow-y-auto">
                {cart.map(item => (
                  <div key={item.id} className="flex gap-3">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-16 h-16 object-cover rounded-[var(--radius-lg)]" />
                    ) : (
                      <span role="img" aria-label={`${item.name}: foto indisponível`} className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-accent-sand text-xs text-muted">
                        Sem foto
                      </span>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-fg truncate">{item.name}</p>
                      <p className="text-sm text-muted">
                        Qtd: {item.quantity} × {formatPrice(item.price)}
                      </p>
                      <p className="font-medium text-fg">{formatPrice(item.price * item.quantity)}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-border pt-4 space-y-2">
                <div className="flex justify-between text-muted">
                  <span>Subtotal ({cart.reduce((sum, item) => sum + item.quantity, 0)} itens)</span>
                  <span>{formatPrice(subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted">
                  <span>Frete</span>
                  <span className="text-green-600">Grátis</span>
                </div>
                {creditOption && (
                  <>
                    <div className="flex justify-between text-muted">
                      <span>Juros ({parcelas}x)</span>
                      <span>{formatPrice(creditOption.totalAmount - subtotal)}</span>
                    </div>
                    <div className="text-sm text-primary">
                      {parcelas}x de {formatPrice(creditOption.installmentAmount)}
                      {creditOption.valorUltimaParcela !== creditOption.installmentAmount && ` (última de ${formatPrice(creditOption.valorUltimaParcela)})`}
                    </div>
                  </>
                )}
                <div className="flex justify-between text-xl font-bold text-fg border-t border-border pt-2">
                  <span>{creditOption ? 'Total no cartão' : 'Total no Pix'}</span>
                  <span>{formatPrice(totalFinal)}</span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default Checkout;