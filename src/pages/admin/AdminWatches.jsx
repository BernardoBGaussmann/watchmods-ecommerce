import { useEffect, useState } from 'react';
import { adminAdjustStock, adminCreateWatch, adminDeleteWatch, adminListWatches, adminUpdateWatch, listMarcas } from '../../api.js';
import { formatPrice } from '../../data/watches';
import { aplicarMascaraPreco } from '../../utils/precoReais.js';
import { urlFotoValida } from '../../utils/fotos.js';
import { mensagemErroExclusao, mensagemExclusao, nomeConfirmaExclusao, podeExcluirRelogio } from '../../utils/exclusaoRelogio.js';
import { SPEC_BLOCOS, criarSpecItemsBase, importarRelogioJson, montarPayloadRelogio } from '../../utils/importarRelogioJson.js';
import BatchImportModal from '../../components/admin/BatchImportModal';
import BrandCombobox from '../../components/admin/BrandCombobox';
import Modal from '../../components/admin/Modal';
import Thumb from '../../components/admin/Thumb';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, INPUT } from '../../components/admin/ui';
import { STYLE_OPTIONS, FUNCTION_OPTIONS } from '../../../shared/catalog.js';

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
  // Inicializa specItems com labels pré-definidos ao criar; ao editar usa o que veio do banco
  const initialSpecItems = watch.specItems?.length
    ? watch.specItems.map(s => ({ ...s }))
    : criarSpecItemsBase();

  const [form, setForm] = useState(() => ({
    brandId: watch.brandId ?? '',
    model: watch.model || watch.name || '',
    description: watch.description ?? '',
    price: watch.priceCents != null ? formatPrice(watch.priceCents) : (watch.price != null ? formatPrice(watch.price) : ''),
    caseSize: watch.caseSize ?? '',
    reference: watch.reference ?? '',
    internalCode: watch.internalCode ?? '',
    size: watch.size ?? '',
    line: watch.line ?? '',
    fotos: watch.images?.length ? [...watch.images] : (watch.imageUrl ? [watch.imageUrl] : ['']),
    stock: watch.stock ?? 0,
    featured: Boolean(watch.featured),
    active: watch.active !== false,
    movement: watch.movement ?? '',
    styles: watch.styles ?? [],
    functions: watch.functions ?? [],
    specItems: initialSpecItems,
  }));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [importMsg, setImportMsg] = useState(null); // { tipo: 'erro' | 'aviso' | 'ok', texto }
  const create = !watch.id;

  // Lê um arquivo .json e preenche os campos de UM relógio (lote virá depois)
  const importarJson = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let dados;
    try {
      dados = JSON.parse(await file.text());
    } catch {
      setImportMsg({ tipo: 'erro', texto: 'Arquivo JSON inválido.' });
      return;
    }
    const { fields, aviso, erro } = importarRelogioJson(dados, brands, form.specItems);
    if (erro) { setImportMsg({ tipo: 'erro', texto: erro }); return; }
    setForm((prev) => ({ ...prev, ...fields }));
    setImportMsg({ tipo: aviso ? 'aviso' : 'ok', texto: aviso || 'Dados importados.' });
  };

  const set = (event) => {
    const { name, value, type, checked } = event.target;
    if (name === 'price') {
      setForm((prev) => ({ ...prev, [name]: aplicarMascaraPreco(value) }));
    } else {
      setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    }
  };

  const atualizarFoto = (i, v) => setForm((p) => ({ ...p, fotos: p.fotos.map((f, j) => (j === i ? v : f)) }));
  const alternarClassificacao = (campo, id) => setForm((p) => ({
    ...p,
    [campo]: p[campo].includes(id) ? p[campo].filter((v) => v !== id) : [...p[campo], id]
  }));
  const moverFoto = (i, dir) => setForm((p) => {
    const fotos = [...p.fotos]; const j = i + dir;
    [fotos[i], fotos[j]] = [fotos[j], fotos[i]];
    return { ...p, fotos };
  });
  const capaFoto = (i) => setForm((p) => ({ ...p, fotos: [p.fotos[i], ...p.fotos.filter((_, j) => j !== i)] }));
  const removerFoto = (i) => setForm((p) => ({ ...p, fotos: p.fotos.filter((_, j) => j !== i).length ? p.fotos.filter((_, j) => j !== i) : [''] }));

  const atualizarSpec = (idx, field, value) => setForm((p) => ({
    ...p, specItems: p.specItems.map((s, i) => i === idx ? { ...s, [field]: value } : s)
  }));
  const moverSpec = (i, dir) => setForm((p) => {
    const items = [...p.specItems]; const j = i + dir;
    [items[i], items[j]] = [items[j], items[i]];
    return { ...p, specItems: items.map((s, idx) => ({ ...s, position: idx })) };
  });
  const removerSpec = (i) => setForm((p) => ({
    ...p, specItems: p.specItems.filter((_, j) => j !== i).map((s, idx) => ({ ...s, position: idx }))
  }));
  const adicionarSpec = (block) => setForm((p) => ({
    ...p, specItems: [...p.specItems, { block, label: '', value: '', position: p.specItems.length }]
  }));

  const submit = async (event) => {
    event.preventDefault();
    const { body, erro } = montarPayloadRelogio(form, { isCreate: create });
    if (erro) { setError(erro); return; }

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
    <Modal title={create ? 'Novo relógio' : 'Editar relógio'} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-3">
        {create && (
          <div className="rounded-lg border border-dashed border-border p-3">
            <div className="flex flex-wrap items-center gap-2">
              <label className={`${BTN_GHOST} cursor-pointer`}>
                Importar JSON
                <input type="file" accept=".json,application/json" onChange={importarJson} className="sr-only" />
              </label>
              <span className="text-xs text-muted">Preenche os campos a partir de um arquivo .json de um relógio.</span>
            </div>
            {importMsg && (
              <p
                role={importMsg.tipo === 'erro' ? 'alert' : 'status'}
                className={`mt-2 text-xs ${importMsg.tipo === 'erro' ? 'text-red-600 dark:text-red-400' : importMsg.tipo === 'aviso' ? 'text-amber-600 dark:text-amber-400' : 'text-muted'}`}
              >
                {importMsg.texto}
              </p>
            )}
          </div>
        )}
        <Field label="Marca *">
          <BrandCombobox brands={brands} valueId={form.brandId} onChange={(brand) => setForm((prev) => ({ ...prev, brandId: brand?.id ?? '' }))} />
        </Field>
        <Field label="Modelo *"><input name="model" value={form.model} onChange={set} className={INPUT} required /></Field>
        <Field label="Descrição"><textarea name="description" value={form.description} onChange={set} rows={2} className={INPUT} /></Field>
        
        {/* Novos campos de identificação */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Referência (código fabricante)"><input name="reference" value={form.reference} onChange={set} className={INPUT} placeholder="Ex.: 126610LN" /></Field>
          <Field label="Código interno"><input name="internalCode" value={form.internalCode} onChange={set} className={INPUT} placeholder="Ex.: WM-001" /></Field>
          <Field label="Tamanho"><input name="size" value={form.size} onChange={set} className={INPUT} placeholder="Ex.: 40mm" /></Field>
          <Field label="Linha (coleção)"><input name="line" value={form.line} onChange={set} className={INPUT} placeholder="Ex.: Ocean Star" /></Field>
        </div>
        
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
        <div>
          <span className="mb-1 block text-sm font-medium text-fg">Fotos *</span>
          <p className="mb-2 text-xs text-muted">A primeira foto é a capa. Use ↑/↓ ou “Tornar capa” para reordenar.</p>
          <div className="space-y-2">
            {form.fotos.map((foto, i) => (
              <div key={i} className="flex items-center gap-2">
                {foto.trim() && urlFotoValida(foto)
                  ? <img src={foto.trim()} alt="" className="h-12 w-12 shrink-0 rounded-[var(--radius-lg)] object-cover" />
                  : <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-lg)] bg-accent-sand text-xs text-muted">Foto {i + 1}</span>}
                <input aria-label={`URL da foto ${i + 1}`} value={foto} onChange={(e) => atualizarFoto(i, e.target.value)} className={INPUT} placeholder="https://…" />
                {i === 0
                  ? <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-primary-foreground">Capa</span>
                  : <button type="button" onClick={() => capaFoto(i)} className={`${BTN_GHOST} shrink-0`}>Tornar capa</button>}
                <button type="button" aria-label={`Subir foto ${i + 1}`} disabled={i === 0} onClick={() => moverFoto(i, -1)} className={`${BTN_GHOST} shrink-0 disabled:opacity-40`}>↑</button>
                <button type="button" aria-label={`Descer foto ${i + 1}`} disabled={i === form.fotos.length - 1} onClick={() => moverFoto(i, 1)} className={`${BTN_GHOST} shrink-0 disabled:opacity-40`}>↓</button>
                <button type="button" aria-label={`Remover foto ${i + 1}`} onClick={() => removerFoto(i)} className={`${BTN_DANGER} shrink-0`}>✕</button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setForm((p) => ({ ...p, fotos: [...p.fotos, ''] }))} className={`${BTN_GHOST} mt-2`}>+ Adicionar foto</button>
        </div>

        {/* Editor da Ficha Técnica — 5 blocos fixos */}
        <div className="space-y-4 border-t border-border pt-4">
          <h3 className="text-lg font-semibold text-fg">Ficha Técnica</h3>
          <p className="text-xs text-muted mb-3">Adicione linhas em cada bloco. Linhas sem label/valor não são salvas.</p>
          {SPEC_BLOCOS.map((bloco) => {
            const items = form.specItems.filter(s => s.block === bloco);
            const labelBloco = bloco === 'MOSTRADOR_E_PULSEIRA' ? 'MOSTRADOR E PULSEIRA' : bloco === 'PROCEDENCIA' ? 'PROCEDÊNCIA' : bloco;
            return (
              <div key={bloco} className="space-y-2">
                <h4 className="text-sm font-medium text-fg uppercase tracking-wide">{labelBloco}</h4>
                <div className="space-y-1.5">
                  {/* Campos do topo aparecem no GERAL só para leitura */}
                  {bloco === 'GERAL' && [
                    ['Marca', brands.find((b) => String(b.id) === String(form.brandId))?.name ?? ''],
                    ['Linha', form.line],
                    ['Referência', form.reference],
                    ['Tamanho', form.size],
                  ].map(([label, value]) => (
                    <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-2 items-center min-w-0">
                      <input aria-label={`Rótulo ${label} (automático)`} value={label} readOnly className={`${INPUT} min-w-0 opacity-70 bg-accent-sand/40 cursor-not-allowed`} />
                      <input aria-label={`Valor ${label} (automático)`} value={value} readOnly placeholder="Preencha no topo" className={`${INPUT} min-w-0 opacity-70 bg-accent-sand/40 cursor-not-allowed`} />
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] font-medium text-muted whitespace-nowrap">Automático</span>
                    </div>
                  ))}
                  {items.map((item, idx) => (
                    <div key={idx} className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] gap-2 items-center min-w-0">
                      <input
                        aria-label={`Rótulo ${idx + 1}`}
                        value={item.label}
                        onChange={(e) => atualizarSpec(form.specItems.findIndex(s => s === item), 'label', e.target.value)}
                        className={`${INPUT} min-w-0`}
                        placeholder="Rótulo"
                      />
                      <input
                        aria-label={`Valor ${idx + 1}`}
                        value={item.value}
                        onChange={(e) => atualizarSpec(form.specItems.findIndex(s => s === item), 'value', e.target.value)}
                        className={`${INPUT} min-w-0`}
                        placeholder="Valor"
                      />
                      <div className="flex items-center gap-1 shrink-0">
                        <button type="button" aria-label={`Subir linha ${idx + 1}`} disabled={idx === 0} onClick={() => moverSpec(form.specItems.findIndex(s => s === item), -1)} className={`${BTN_GHOST} shrink-0 disabled:opacity-40 !px-2 !py-1`} title="Subir">↑</button>
                        <button type="button" aria-label={`Descer linha ${idx + 1}`} disabled={idx === items.length - 1} onClick={() => moverSpec(form.specItems.findIndex(s => s === item), 1)} className={`${BTN_GHOST} shrink-0 disabled:opacity-40 !px-2 !py-1`} title="Descer">↓</button>
                        <button type="button" aria-label={`Remover linha ${idx + 1}`} onClick={() => removerSpec(form.specItems.findIndex(s => s === item))} className={`${BTN_DANGER} shrink-0 !px-2 !py-1`} title="Remover">✕</button>
                      </div>
                    </div>
                  ))}
                  <button type="button" onClick={() => adicionarSpec(bloco)} className={`${BTN_GHOST} text-xs`}>+ Adicionar linha</button>
                </div>
              </div>
            );
          })}
        </div>

        <Field label="Tipo de movimento">
          <select name="movement" value={form.movement} onChange={set} className={INPUT}>
            <option value="">Não informado</option>
            <option value="Automático">Automático</option>
            <option value="Quartzo">Quartzo</option>
            <option value="Corda Manual">Corda Manual</option>
            <option value="Meca-Quartz">Meca-Quartz</option>
          </select>
        </Field>
        {[
          ['styles', 'Estilo', STYLE_OPTIONS, null],
          ['functions', 'Função', FUNCTION_OPTIONS, 'Sugestões vêm do texto da ficha técnica; confirme cada uma antes de salvar.']
        ].map(([campo, titulo, opcoes, ajuda]) => (
          <fieldset key={campo} className="border-0 p-0 m-0">
            <legend className="mb-1 block text-sm font-medium text-fg">{titulo}</legend>
            {ajuda && <p className="mb-2 text-xs text-muted">{ajuda}</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {opcoes.map((opcao) => (
                <label key={opcao.id} className="flex items-center gap-2 text-sm text-fg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form[campo].includes(opcao.id)}
                    onChange={() => alternarClassificacao(campo, opcao.id)}
                    className="h-4 w-4 accent-[var(--color-gold)] cursor-pointer"
                  />
                  {opcao.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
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

/** Exclusão definitiva: exige digitar o nome do relógio antes de habilitar o botão final. */
function DeleteWatchModal({ watch, onClose, onDeleted }) {
  const [nome, setNome] = useState('');
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const confirmado = nomeConfirmaExclusao(nome, watch.name);

  const submit = async (event) => {
    event.preventDefault();
    if (!confirmado) return;
    setSaving(true);
    setError(null);
    try {
      const resultado = await adminDeleteWatch(watch.id);
      onDeleted(watch.name, resultado);
    } catch (err) {
      // 404/409 chegam com a mensagem objetiva da API
      setError(mensagemErroExclusao(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={`Excluir definitivamente — ${watch.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-muted">
          Esta ação é permanente: apaga o relógio, a ficha técnica e as fotos. Não pode ser desfeita.
        </p>
        <Field label={`Digite o nome do relógio (${watch.name}) para confirmar *`}>
          <input value={nome} onChange={(event) => setNome(event.target.value)} className={INPUT} autoFocus />
        </Field>
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={BTN_GHOST}>Cancelar</button>
          <button type="submit" disabled={!confirmado || saving} className={BTN_DANGER}>
            {saving ? 'Excluindo...' : 'Excluir definitivamente'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/** Relógios: listar, criar, editar, desativar, ajustar estoque e excluir definitivamente. */
export default function AdminWatches() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [formFor, setFormFor] = useState(null); // null = fechado; {} = novo; watch = edição
  const [stockFor, setStockFor] = useState(null);
  const [deleteFor, setDeleteFor] = useState(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const [notice, setNotice] = useState(null); // { texto, aviso }

  const avisar = (texto, aviso = false) => setNotice({ texto, aviso });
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
    avisar(message);
    setReload((n) => n + 1);
  };

  const toggleActive = async (watch) => {
    try {
      await adminUpdateWatch(watch.id, { active: watch.active === false });
      avisar(`"${watch.name}" ${watch.active === false ? 'reativado' : 'desativado'}.`);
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
        <div className="flex gap-2">
          <button onClick={() => setBatchOpen(true)} className={BTN_GHOST}>Importar em lote</button>
          <button onClick={() => setFormFor({})} className={BTN_PRIMARY}>Novo relógio</button>
        </div>
      </div>

      {notice && (
        <p
          role="status"
          className={`mb-4 rounded-[var(--radius-lg)] px-4 py-2 text-sm ${notice.aviso
            ? 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300'
            : 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-300'}`}
        >
          {notice.texto}
        </p>
      )}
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
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Thumb
                          src={watch.images?.[0] || watch.imageUrl || null}
                          alt={`Foto de ${watch.name}`}
                          onClick={() => setFormFor(watch)}
                          size="sm"
                        />
                        <span>{watch.name}</span>
                      </div>
                    </td>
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
                        <button
                          onClick={() => setDeleteFor(watch)}
                          disabled={!podeExcluirRelogio(watch)}
                          title={podeExcluirRelogio(watch)
                            ? 'Excluir definitivamente'
                            : 'Só relógios inativos, sem pedidos nem movimentações de estoque, podem ser excluídos.'}
                          className={BTN_DANGER}
                        >
                          Excluir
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
      {deleteFor && (
        <DeleteWatchModal
          watch={deleteFor}
          onClose={() => setDeleteFor(null)}
          onDeleted={(nome, resultado) => {
            setDeleteFor(null);
            avisar(mensagemExclusao(nome, resultado), Number(resultado?.imagensComFalha) > 0);
            setReload((n) => n + 1);
          }}
        />
      )}
      {batchOpen && (
        <BatchImportModal
          brands={marcas}
          existentes={relogios}
          onClose={() => setBatchOpen(false)}
          onImported={(count) => {
            setBatchOpen(false);
            avisar(`${count} relógio(s) cadastrado(s) em lote.`);
            setReload((n) => n + 1);
          }}
        />
      )}
    </div>
  );
}
