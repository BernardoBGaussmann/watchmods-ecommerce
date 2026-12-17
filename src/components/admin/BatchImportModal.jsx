import { useState } from 'react';
import { adminCreateWatch } from '../../api.js';
import { importarListaRelogiosJson } from '../../utils/importarRelogioJson.js';
import Modal from './Modal';
import { BTN_GHOST, BTN_PRIMARY } from './ui';

/** Importa vários relógios de um .json, com prévia e cadastro sequencial. */
export default function BatchImportModal({ brands, onClose, onImported }) {
  const [itens, setItens] = useState([]);
  const [erroArquivo, setErroArquivo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState('');
  const [criados, setCriados] = useState(0);

  const marcaNome = (fields) => brands.find((b) => String(b.id) === String(fields?.brandId))?.name ?? '—';

  const carregar = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    let dados;
    try {
      dados = JSON.parse(await file.text());
    } catch {
      setErroArquivo('Arquivo JSON inválido.');
      return;
    }
    if (dados == null || (Array.isArray(dados) && !dados.length)) {
      setErroArquivo('O arquivo não tem nenhum relógio.');
      return;
    }
    setErroArquivo(null);
    setProgresso('');
    setCriados(0);
    setItens(importarListaRelogiosJson(dados, brands).map((i) => ({ ...i, selecionado: !i.erro, resultado: null, mensagem: null })));
  };

  const alternar = (index) => setItens((prev) => prev.map((i) => (i.index === index ? { ...i, selecionado: !i.selecionado } : i)));

  const pendentes = itens.filter((i) => i.selecionado && !i.erro && !i.resultado);

  const cadastrar = async () => {
    if (!pendentes.length || enviando) return;
    setEnviando(true);
    let total = 0;
    for (let n = 0; n < pendentes.length; n++) {
      const alvo = pendentes[n];
      setProgresso(`Cadastrando ${n + 1} de ${pendentes.length}...`);
      try {
        await adminCreateWatch(alvo.payload);
        total++;
        setItens((prev) => prev.map((i) => (i.index === alvo.index ? { ...i, resultado: 'cadastrado', selecionado: false } : i)));
      } catch (err) {
        setItens((prev) => prev.map((i) => (i.index === alvo.index ? { ...i, resultado: 'falha', mensagem: err.message, selecionado: false } : i)));
      }
    }
    setEnviando(false);
    setCriados(total);
    setProgresso(`Concluído: ${total} cadastrado(s), ${pendentes.length - total} falha(s).`);
  };

  // Ao fechar após algum cadastro, o pai atualiza a listagem
  const fechar = () => {
    if (enviando) return;
    if (criados > 0) onImported(criados);
    else onClose();
  };

  return (
    <Modal title="Importar relógios em lote" onClose={fechar} wide>
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className={`${BTN_GHOST} cursor-pointer`}>
            Escolher arquivo .json
            <input type="file" accept=".json,application/json" onChange={carregar} className="sr-only" disabled={enviando} />
          </label>
          <span className="text-xs text-muted">Aceita uma lista de relógios ou um único objeto.</span>
        </div>
        {erroArquivo && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{erroArquivo}</p>}

        {itens.length > 0 && (
          <div className="overflow-x-auto rounded-[var(--radius-lg)] border border-border">
            <table className="min-w-full text-sm">
              <thead className="bg-bg text-left text-muted">
                <tr>
                  {['Marca', 'Modelo', 'Referência', 'Preço', 'Estoque', 'Fotos', 'Status'].map((h) => (
                    <th key={h} className="px-3 py-2 font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {itens.map((item) => (
                  <tr key={item.index} className="align-top text-fg">
                    <td className="px-3 py-2">
                      <label className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={item.selecionado}
                          disabled={Boolean(item.erro) || Boolean(item.resultado) || enviando}
                          onChange={() => alternar(item.index)}
                        />
                        {marcaNome(item.fields)}
                      </label>
                    </td>
                    <td className="px-3 py-2">{item.fields?.model || '—'}</td>
                    <td className="px-3 py-2">{item.fields?.reference || '—'}</td>
                    <td className="px-3 py-2">{item.fields?.price ? `R$ ${item.fields.price}` : '—'}</td>
                    <td className="px-3 py-2">{item.fields?.stock ?? '—'}</td>
                    <td className="px-3 py-2">{(item.fields?.fotos ?? []).filter(Boolean).length}</td>
                    <td className="px-3 py-2">
                      {item.resultado === 'cadastrado' ? <span className="text-green-700 dark:text-green-300">Cadastrado</span>
                        : item.resultado === 'falha' ? <span className="text-red-600 dark:text-red-400">Falha na API: {item.mensagem}</span>
                        : item.erro ? <span className="text-red-600 dark:text-red-400">Erro: {item.erro}</span>
                        : <span className="text-muted">Válido</span>}
                      {item.aviso && <span className="block text-xs text-muted">{item.aviso}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span role="status" className="text-sm text-muted">{progresso}</span>
          <div className="flex gap-2">
            <button type="button" onClick={fechar} className={BTN_GHOST} disabled={enviando}>Fechar</button>
            <button type="button" onClick={cadastrar} disabled={!pendentes.length || enviando} className={BTN_PRIMARY}>
              Cadastrar {pendentes.length} relógio(s)
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
