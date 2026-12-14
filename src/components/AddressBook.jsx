import { useState } from 'react';
import { listAddresses, saveAddress, removeAddress, setPrincipalAddress, forgetLocalData } from '../lib/addresses';

const EMPTY = { label: '', cep: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: '' };
const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const inputClass = 'w-full px-3 py-2 rounded-[var(--radius-lg)] border border-border bg-card text-fg focus:ring-2 focus:ring-gold focus:border-transparent';

/** Formulário de criação/edição de um endereço. */
function AddressForm({ address, onDone, onCancel }) {
  const [form, setForm] = useState({ ...EMPTY, ...address });
  const [error, setError] = useState('');

  const setField = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const cep = form.cep.replace(/\D/g, '');
    if (cep.length !== 8) {
      setError('Informe um CEP com 8 dígitos.');
      return;
    }
    if (!['street', 'number', 'neighborhood', 'city', 'state'].every((field) => form[field].trim())) {
      setError('Preencha rua, número, bairro, cidade e estado.');
      return;
    }
    saveAddress({ ...form, cep });
    onDone();
  };

  return (
    <form onSubmit={submit} className="mt-4 p-4 rounded-[var(--radius-xl)] border border-border bg-bg">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label htmlFor="address-label" className="block text-sm text-fg mb-1">Identificação (opcional)</label>
          <input id="address-label" name="label" value={form.label} onChange={setField} className={inputClass} placeholder="Casa, trabalho..." />
        </div>
        <div>
          <label htmlFor="address-cep" className="block text-sm text-fg mb-1">CEP</label>
          <input id="address-cep" name="cep" value={form.cep} onChange={setField} maxLength={9} inputMode="numeric" className={inputClass} placeholder="00000-000" />
        </div>
        <div>
          <label htmlFor="address-number" className="block text-sm text-fg mb-1">Número</label>
          <input id="address-number" name="number" value={form.number} onChange={setField} className={inputClass} placeholder="123" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address-street" className="block text-sm text-fg mb-1">Rua</label>
          <input id="address-street" name="street" value={form.street} onChange={setField} className={inputClass} placeholder="Rua das Flores" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address-complement" className="block text-sm text-fg mb-1">Complemento (opcional)</label>
          <input id="address-complement" name="complement" value={form.complement} onChange={setField} className={inputClass} placeholder="Apto 101, Bloco B" />
        </div>
        <div>
          <label htmlFor="address-neighborhood" className="block text-sm text-fg mb-1">Bairro</label>
          <input id="address-neighborhood" name="neighborhood" value={form.neighborhood} onChange={setField} className={inputClass} placeholder="Centro" />
        </div>
        <div>
          <label htmlFor="address-city" className="block text-sm text-fg mb-1">Cidade</label>
          <input id="address-city" name="city" value={form.city} onChange={setField} className={inputClass} placeholder="São Paulo" />
        </div>
        <div>
          <label htmlFor="address-state" className="block text-sm text-fg mb-1">Estado</label>
          <select id="address-state" name="state" value={form.state} onChange={setField} className={inputClass}>
            <option value="">Selecione</option>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </select>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="submit" className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">Salvar endereço</button>
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-fg border border-border rounded-[var(--radius-lg)] hover:bg-border dark:hover:bg-card cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">Cancelar</button>
      </div>
    </form>
  );
}

/** Lista de endereços salvos no navegador, usados no preenchimento do checkout. */
function AddressBook() {
  const [addresses, setAddresses] = useState(() => listAddresses());
  const [editing, setEditing] = useState(null);

  const refresh = () => setAddresses(listAddresses());
  const finishEdit = () => { setEditing(null); refresh(); };

  const remove = (id) => {
    if (!window.confirm('Excluir este endereço?')) return;
    removeAddress(id);
    refresh();
  };

  const makePrincipal = (id) => {
    setPrincipalAddress(id);
    refresh();
  };

  const forget = () => {
    if (!window.confirm('Apagar endereços salvos, último endereço e carrinho deste navegador?')) return;
    forgetLocalData();
    window.location.reload(); // recarrega carrinho, header e esta lista
  };

  return (
    <div className="bg-card rounded-[var(--radius-2xl)] border border-border p-6 mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h2 className="text-xl font-semibold text-fg">Meus endereços</h2>
        {!editing && (
          <button type="button" onClick={() => setEditing({})} className="px-4 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-[var(--radius-lg)] hover:bg-primary-hover cursor-pointer hover:scale-[1.02] hover:shadow-md transition-transform duration-[var(--transition-fast)] ease-[var(--easing-out)]">
            Adicionar endereço
          </button>
        )}
      </div>
      <p className="text-sm text-muted mb-4">
        Salvos neste navegador e usados para preencher o checkout.
      </p>

      {addresses.length === 0 && !editing && (
        <p className="text-muted">Nenhum endereço salvo ainda.</p>
      )}

      {addresses.length > 0 && (
        <ul className="space-y-3">
          {addresses.map((address) => (
            <li key={address.id} className="p-4 rounded-[var(--radius-xl)] border border-border">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-fg">
                    {address.label || 'Endereço'}
                    {address.principal && <span className="ml-2 text-xs px-2 py-0.5 rounded-[var(--radius-full)] bg-accent-sand text-accent-sand-foreground">Principal</span>}
                  </p>
                  <p className="text-sm text-muted">
                    {address.street}, {address.number}{address.complement ? ` - ${address.complement}` : ''}
                  </p>
                  <p className="text-sm text-muted">
                    {address.neighborhood} · {address.city} - {address.state} · CEP {address.cep}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!address.principal && (
                    <button type="button" onClick={() => makePrincipal(address.id)} className="text-sm text-primary hover:underline cursor-pointer">Usar como principal</button>
                  )}
                  <button type="button" onClick={() => setEditing(address)} className="text-sm text-muted hover:underline cursor-pointer">Editar</button>
                  <button type="button" onClick={() => remove(address.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline cursor-pointer">Excluir</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <AddressForm
          address={editing}
          onDone={finishEdit}
          onCancel={() => setEditing(null)}
        />
      )}

      <div className="mt-6 border-t border-border pt-4">
        <button type="button" onClick={forget} className="text-sm text-red-600 dark:text-red-400 hover:underline cursor-pointer">
          Esquecer meus dados neste navegador
        </button>
      </div>
    </div>
  );
}

export default AddressBook;
