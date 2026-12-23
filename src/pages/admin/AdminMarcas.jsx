import { useEffect, useState } from 'react';
import { createMarca, deleteMarca, listMarcas, updateMarca } from '../../api.js';
import BrandLogo from '../../components/BrandLogo';
import Modal from '../../components/admin/Modal';
import { BTN_DANGER, BTN_GHOST, BTN_PRIMARY, INPUT } from '../../components/admin/ui';

const MAX_LOGO = 512 * 1024;

function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-fg">{label}</span>
      {children}
    </label>
  );
}

/** Formulário de criação/edição de marca, com logo SVG opcional. */
function BrandFormModal({ brand, onClose, onSaved }) {
  const [nome, setNome] = useState(brand.name ?? '');
  const [descricao, setDescricao] = useState(brand.description ?? '');
  const [logoSvg, setLogoSvg] = useState(undefined); // undefined = manter; null = remover
  const [preview, setPreview] = useState(brand.logoUrl ?? null);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const create = !brand.id;

  const aoEscolherLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > MAX_LOGO) { setError('A logo deve ter no máximo 512KB.'); return; }
    const texto = await file.text();
    if (!texto.includes('<svg')) { setError('O arquivo não é um SVG válido.'); return; }
    if (/<script/i.test(texto)) { setError('A logo não pode conter script.'); return; }
    setError(null);
    setLogoSvg(texto);
    const reader = new FileReader();
    reader.onload = () => setPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const removerLogo = () => {
    setPreview(null);
    setLogoSvg(create ? undefined : null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!nome.trim()) { setError('Informe o nome da marca.'); return; }
    setSaving(true);
    setError(null);
    try {
      const description = descricao.trim();
      if (create) await createMarca({ name: nome.trim(), description, ...(logoSvg ? { logoSvg } : {}) });
      else await updateMarca(brand.id, { name: nome.trim(), description, ...(logoSvg !== undefined ? { logoSvg } : {}) });
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={create ? 'Nova marca' : 'Editar marca'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <Field label="Nome *"><input value={nome} onChange={(e) => setNome(e.target.value)} className={INPUT} required /></Field>
        <Field label="Texto da marca (aparece em /marcas e na página da marca)">
          <textarea
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            className={`${INPUT} min-h-32 resize-y`}
            maxLength={5000}
            placeholder="Conte a história da marca em um ou mais parágrafos. Separe parágrafos com uma linha em branco."
          />
          <span className="mt-1 block text-right text-xs text-muted">{descricao.length}/5000</span>
        </Field>
        <Field label="Logo (SVG, até 512KB)">
          <input type="file" accept=".svg" onChange={aoEscolherLogo} className={INPUT} />
        </Field>
        {preview && (
          <div className="flex items-center gap-3">
            <BrandLogo brand={{ name: nome || brand.name || 'Marca', logoUrl: preview }} className="h-8 w-32" />
            <button type="button" onClick={removerLogo} className={BTN_GHOST}>Remover logo</button>
          </div>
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

/** Marcas: listar, criar, editar (com logo) e apagar. */
export default function AdminMarcas() {
  const [marcas, setMarcas] = useState(null);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);
  const [formFor, setFormFor] = useState(null); // null = fechado; {} = nova; brand = edição
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    listMarcas()
      .then((result) => { if (alive) { setMarcas(Array.isArray(result) ? result : (result?.marcas ?? [])); setError(null); } })
      .catch((err) => { if (alive) setError(err.message); });
    return () => { alive = false; };
  }, [reload]);

  const apagar = async (brand) => {
    if (!window.confirm(`Apagar a marca "${brand.name}"?`)) return;
    try {
      await deleteMarca(brand.id);
      setNotice(`Marca "${brand.name}" apagada.`);
      setError(null);
      setReload((n) => n + 1);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between gap-4">
        <p className="text-sm text-muted">{marcas ? `${marcas.length} marca(s)` : 'Carregando...'}</p>
        <button onClick={() => setFormFor({})} className={BTN_PRIMARY}>Nova marca</button>
      </div>

      {notice && <p role="status" className="mb-4 rounded-[var(--radius-lg)] bg-green-50 dark:bg-green-900/20 px-4 py-2 text-sm text-green-700 dark:text-green-300">{notice}</p>}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
      {marcas && (
        <div className="overflow-x-auto rounded-[var(--radius-2xl)] border border-border">
          <table className="min-w-full text-sm">
            <thead className="bg-bg text-left text-muted">
              <tr>
                <th className="px-4 py-3">Marca</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3">Relógios</th>
                <th className="px-4 py-3">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {marcas.map((brand) => (
                <tr key={brand.id} className="text-fg">
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-3">
                      {brand.logoUrl && <BrandLogo brand={brand} className="h-5 w-16" />}
                      <span className="font-medium">{brand.name}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3">{brand.slug}</td>
                  <td className="px-4 py-3">{brand.watchCount ?? 0}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => setFormFor(brand)} className={BTN_GHOST}>Editar</button>
                      <button onClick={() => apagar(brand)} className={BTN_DANGER}>Apagar</button>
                    </div>
                  </td>
                </tr>
              ))}
              {marcas.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-muted">Nenhuma marca cadastrada.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {formFor && (
        <BrandFormModal
          brand={formFor}
          onClose={() => setFormFor(null)}
          onSaved={() => { setFormFor(null); setNotice('Marca salva.'); setReload((n) => n + 1); }}
        />
      )}
    </div>
  );
}
