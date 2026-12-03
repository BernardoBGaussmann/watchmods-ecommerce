import { useState } from 'react';
import { listAddresses, saveAddress, removeAddress, setPrincipalAddress, forgetLocalData } from '../lib/addresses';

const EMPTY = { label: '', cep: '', street: '', number: '', complement: '', neighborhood: '', city: '', state: '' };
const UFS = ['AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA', 'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'];
const inputClass = 'w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent';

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
    <form onSubmit={submit} className="mt-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2">
          <label htmlFor="address-label" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Identificação (opcional)</label>
          <input id="address-label" name="label" value={form.label} onChange={setField} className={inputClass} placeholder="Casa, trabalho..." />
        </div>
        <div>
          <label htmlFor="address-cep" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">CEP</label>
          <input id="address-cep" name="cep" value={form.cep} onChange={setField} maxLength={9} inputMode="numeric" className={inputClass} placeholder="00000-000" />
        </div>
        <div>
          <label htmlFor="address-number" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Número</label>
          <input id="address-number" name="number" value={form.number} onChange={setField} className={inputClass} placeholder="123" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address-street" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Rua</label>
          <input id="address-street" name="street" value={form.street} onChange={setField} className={inputClass} placeholder="Rua das Flores" />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="address-complement" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Complemento (opcional)</label>
          <input id="address-complement" name="complement" value={form.complement} onChange={setField} className={inputClass} placeholder="Apto 101, Bloco B" />
        </div>
        <div>
          <label htmlFor="address-neighborhood" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Bairro</label>
          <input id="address-neighborhood" name="neighborhood" value={form.neighborhood} onChange={setField} className={inputClass} placeholder="Centro" />
        </div>
        <div>
          <label htmlFor="address-city" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Cidade</label>
          <input id="address-city" name="city" value={form.city} onChange={setField} className={inputClass} placeholder="São Paulo" />
        </div>
        <div>
          <label htmlFor="address-state" className="block text-sm text-gray-700 dark:text-gray-300 mb-1">Estado</label>
          <select id="address-state" name="state" value={form.state} onChange={setField} className={inputClass}>
            <option value="">Selecione</option>
            {UFS.map((uf) => <option key={uf} value={uf}>{uf}</option>)}
          </select>
        </div>
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">{error}</p>}

      <div className="mt-4 flex gap-2">
        <button type="submit" className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700">Salvar endereço</button>
        <button type="button" onClick={onCancel} className="px-4 py-2 text-sm text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700">Cancelar</button>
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
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 mb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-1">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Meus endereços</h2>
        {!editing && (
          <button type="button" onClick={() => setEditing({})} className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg hover:bg-purple-700">
            Adicionar endereço
          </button>
        )}
      </div>
      <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
        Salvos neste navegador e usados para preencher o checkout.
      </p>

      {addresses.length === 0 && !editing && (
        <p className="text-gray-600 dark:text-gray-400">Nenhum endereço salvo ainda.</p>
      )}

      {addresses.length > 0 && (
        <ul className="space-y-3">
          {addresses.map((address) => (
            <li key={address.id} className="p-4 rounded-xl border border-gray-200 dark:border-gray-700">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    {address.label || 'Endereço'}
                    {address.principal && <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300">Principal</span>}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {address.street}, {address.number}{address.complement ? ` - ${address.complement}` : ''}
                  </p>
                  <p className="text-sm text-gray-600 dark:text-gray-400">
                    {address.neighborhood} · {address.city} - {address.state} · CEP {address.cep}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {!address.principal && (
                    <button type="button" onClick={() => makePrincipal(address.id)} className="text-sm text-purple-600 dark:text-purple-400 hover:underline">Usar como principal</button>
                  )}
                  <button type="button" onClick={() => setEditing(address)} className="text-sm text-gray-600 dark:text-gray-300 hover:underline">Editar</button>
                  <button type="button" onClick={() => remove(address.id)} className="text-sm text-red-600 dark:text-red-400 hover:underline">Excluir</button>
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

      <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-4">
        <button type="button" onClick={forget} className="text-sm text-red-600 dark:text-red-400 hover:underline">
          Esquecer meus dados neste navegador
        </button>
      </div>
    </div>
  );
}

export default AddressBook;
