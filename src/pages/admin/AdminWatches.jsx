import { useEffect, useState } from 'react';
import { adminAdjustStock, adminCreateWatch, adminListWatches, adminUpdateWatch, listMarcas } from '../../api.js';
import { formatPrice } from '../../data/watches';
import { precoReaisToCents, aplicarMascaraPreco } from '../../utils/precoReais.js';
import BrandCombobox from '../../components/admin/BrandCombobox';
import Modal from '../../components/admin/Modal';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, INPUT } from '../../components/admin/ui';

const PAGE_SIZE = 20;

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-fg">{label}</span>
      {children}
    </label>
  );
}

/** Formulário de criação/edição; envia priceCents e active conforme o contrato. */
function WatchFormModal({ watch, brands, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    brandId: watch.brandId ?? '',
    model: watch.model || watch.name || '',
    description: watch.description ?? '',
    price: watch.priceCents != null ? formatPrice(watch.priceCents) : (watch.price != null ? formatPrice(watch.price) : ''),
    caseSize: watch.caseSize ?? '',
    imageUrl: watch.imageUrl ?? '',
    stock: watch.stock ?? 0,
    featured: Boolean(watch.featured),
    active: watch.active !== false,
    movement: watch.movement ?? ''
  }));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const create = !watch.id;

  const set = (event) => {
    const { name, value, type, checked } = event.target;
    if (name === 'price') {
      setForm((prev) => ({ ...prev, [name]: aplicarMascaraPreco(value) }));
    } else {
      setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    const priceCents = precoReaisToCents(form.price);
    const stock = Number(form.stock);
    if (!form.brandId || !form.model.trim() || !form.caseSize.trim() || !form.imageUrl.trim()) { setError('Selecione a marca e preencha modelo, caixa e URL da imagem.'); return; }
    if (priceCents === null || priceCents <= 0) { setError('Informe um preço válido em reais (ex.: 7.000,00).'); return; }
    if (create && (!Number.isInteger(stock) || stock < 0)) { setError('Estoque deve ser inteiro ≥ 0.'); return; }

    const body = {
      brandId: form.brandId,
      model: form.model.trim(),
      name: form.model.trim(),
      description: form.description.trim(),
      priceCents,
      caseSize: form.caseSize.trim(),
      imageUrl: form.imageUrl.trim(),
      featured: form.featured,
      movement: form.movement || null
    };
    if (create) body.stock = stock;
    else body.active = form.active;

    setSaving(true);
    setError(null);
    try {
      if (create) await adminCreateWatch(body);
      else await adminUpdateWatch(watch.id, body);
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={create ? 'Novo relógio' : 'Editar relógio'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Marca *">
          <BrandCombobox brands={brands} valueId={form.brandId} onChange={(brand) => setForm((prev) => ({ ...prev, brandId: brand?.id ?? '' }))} />
        </Field>
        <Field label="Modelo *"><input name="model" value={form.model} onChange={set} className={INPUT} required /></Field>
        <Field label="Descrição"><textarea name="description" value={form.description} onChange={set} rows={2} className={INPUT} /></Field>
        <div className={create ? 'grid grid-cols-2 gap-3' : ''}>
          <Field label="Preço (R$) *">
            <input
              name="price"
              type="text"
              inputMode="decimal"
              value={form.price}
              onChange={set}
              className={INPUT}
              required
              placeholder="0,00"
              aria-describedby="price-hint"
            />
            <p id="price-hint" className="mt-1 text-xs text-muted">Formato: 7.000,00</p>
          </Field>
          {create && <Field label="Estoque *"><input name="stock" type="number" min="0" value={form.stock} onChange={set} className={INPUT} required /></Field>}
        </div>
        <Field label="Caixa *"><input name="caseSize" value={form.caseSize} onChange={set} className={INPUT} required /></Field>
        <Field label="URL da imagem *"><input name="imageUrl" value={form.imageUrl} onChange={set} className={INPUT} required /></Field>
        <Field label="Tipo de movimento">
          <select name="movement" value={form.movement} onChange={set} className={INPUT}>
            <option value="">Não informado</option>
            <option value="Automático">Automático</option>
            <option value="Quartzo">Quartzo</option>
            <option value="Corda Manual">Corda Manual</option>
            <option value="Meca-Quartz">Meca-Quartz</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 text-sm text-fg">
          <input type="checkbox" name="featured" checked={form.featured} onChange={set} /> Destaque na vitrine
        </label>
        {!create && (
          <label className="flex items-center gap-2 text-sm text-fg">
            <input type="checkbox" name="active" checked={form.active} onChange={set} /> Ativo
          </label>
        )}
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={BTN_GHOST}>Voltar</button>
          <button type="submit" disabled={saving} className={BTN_PRIMARY}>{saving ? 'Salvando...' : 'Salvar'}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Ajuste manual de estoque com motivo obrigatório. */
function StockModal({ watch, onClose, onSaved }) {
  const [delta, setDelta] = useState('');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const value = Number(delta);
    if (!Number.isInteger(value) || value === 0) { setError('Informe um ajuste inteiro diferente de 0.'); return; }
    if (motivo.trim().length < 3) { setError('Informe o motivo (mín. 3 caracteres).'); return; }
    setSaving(true);
    setError(null);
    try {
      await adminAdjustStock(watch.id, { delta: value, motivo: motivo.trim() });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Estoque — ${watch.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-muted">Estoque atual: <strong className="text-fg">{watch.stock}</strong></p>
        <Field label="Ajuste (use negativo para baixar) *"><input type="number" value={delta} onChange={(event) => setDelta(event.target.value)} className={INPUT} required /></Field>
        <Field label="Motivo *"><textarea value={motivo} onChange={(event) => setMotivo(event.target.value)} rows={3} className={INPUT} required /></Field>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={BTN_GHOST}>Voltar</button>
          <button type="submit" disabled={saving} className={BTN_PRIMARY}>{saving ? 'Salvando...' : 'Ajustar'}</button>
        </div>
      </form>
    </Modal>
  );
}

/** Relógios: listar, criar, editar, desativar e ajustar estoque. */
export default function AdminWatches() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [formFor, setFormFor] = useState(null); // null = fechado; {} = novo; watch = edição
  const [stockFor, setStockFor] = useState(null);
  const [notice, setNotice] = useState('');
  const [marcas, setMarcas] = useState([]);
  const [marcasError, setMarcasError] = useState(null);

  useEffect(() => {
    let alive = true;
    adminListWatches({ includeInactive: true, page, limit: PAGE_SIZE })
      .then((result) => { if (alive) { setData(result); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [page, reload]);

  // Marcas para o combobox; falha aqui não trava a listagem de relógios
  useEffect(() => {
    let alive = true;
    listMarcas()
      .then((result) => { if (alive) { setMarcas(Array.isArray(result) ? result : (result?.marcas ?? [])); setMarcasError(null); } })
      .catch((err) => { if (alive) setMarcasError(err.message); });
    return () => { alive = false; };
  }, []);

  const saved = (message) => {
    setFormFor(null);
    setStockFor(null);
    setNotice(message);
    setReload((n) => n + 1);
  };

  const toggleActive = async (watch) => {
    try {
      await adminUpdateWatch(watch.id, { active: watch.active === false });
      setNotice(`"${watch.name}" ${watch.active === false ? 'reativado' : 'desativado'}.`);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  const relogios = data?.relogios ?? [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / (data.limit || PAGE_SIZE))) : 1;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm text-muted">{data ? `${data.total} relógio(s)` : 'Carregando...'}</p>
        <button onClick={() => setFormFor({})} className={BTN_PRIMARY}>Novo relógio</button>
      </div>

      {notice && <p role="status" className="mb-4 rounded-[var(--radius-lg)] bg-green-50 dark:bg-green-900/20 px-4 py-2 text-sm text-green-700 dark:text-green-300">{notice}</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {marcasError && <p role="alert" className="mb-4 text-red-600 dark:text-red-400">Não foi possível carregar as marcas: {marcasError}</p>}

      {data && (
        <>
          <div className="overflow-x-auto rounded-[var(--radius-2xl)] border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-bg text-left text-muted">
                <tr>
                  <th className="px-4 py-3">Nome</th>
                  <th className="px-4 py-3">Preço</th>
                  <th className="px-4 py-3">Estoque</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {relogios.map((watch) => (
                  <tr key={watch.id} className="text-fg">
                    <td className="px-4 py-3">{watch.name}</td>
                    <td className="px-4 py-3">{formatPrice(Number(watch.priceCents ?? watch.price ?? 0))}</td>
                    <td className="px-4 py-3">{watch.stock}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-[var(--radius-full)] text-xs font-medium ${watch.active === false ? 'bg-border text-fg' : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'}`}>
                        {watch.active === false ? 'Inativo' : 'Ativo'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button onClick={() => setFormFor(watch)} className={BTN_GHOST}>Editar</button>
                        <button onClick={() => setStockFor(watch)} className={BTN_GHOST}>Estoque</button>
                        <button onClick={() => toggleActive(watch)} className={watch.active === false ? BTN_PRIMARY : BTN_DANGER}>
                          {watch.active === false ? 'Reativar' : 'Desativar'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {relogios.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-muted">Nenhum relógio cadastrado.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between">
              <button disabled={page <= 1} onClick={() => setPage((n) => n - 1)} className={BTN_GHOST}>Anterior</button>
              <span className="text-sm text-muted">Página {page} de {totalPages}</span>
              <button disabled={page >= totalPages} onClick={() => setPage((n) => n + 1)} className={BTN_GHOST}>Próxima</button>
            </div>
          )}
        </>
      )}

      {formFor && (
        <WatchFormModal watch={formFor} brands={marcas} onClose={() => setFormFor(null)} onSaved={() => saved('Relógio salvo.')} />
      )}
      {stockFor && (
        <StockModal watch={stockFor} onClose={() => setStockFor(null)} onSaved={() => saved('Estoque ajustado.')} />
      )}
    </div>
  );
}
