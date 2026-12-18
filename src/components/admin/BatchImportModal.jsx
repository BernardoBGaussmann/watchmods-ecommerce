import { useState } from 'react';
import { adminCreateWatch } from '../../api.js';
import { importarListaRelogiosJson } from '../../utils/importarRelogioJson.js';
import {
  FILTROS_LOTE,
  esperaRateLimit,
  filtrarItens,
  itensParaRetry,
  mensagemErro,
  montarJsonFalhas,
  podeSelecionarItem,
} from '../../utils/loteImportacao.js';
import Modal from './Modal';
import { BTN_GHOST, BTN_PRIMARY } from './ui';

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Importa vários relógios de um .json, com prévia, filtros, retry de falhas e backoff de 429. */
export default function BatchImportModal({ brands, existentes = [], onClose, onImported }) {
  const [itens, setItens] = useState([]);
  const [erroArquivo, setErroArquivo] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [progresso, setProgresso] = useState('');
  const [criados, setCriados] = useState(0);
  const [filtro, setFiltro] = useState('todos');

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
    setFiltro('todos');
    setItens(
      importarListaRelogiosJson(dados, brands, existentes).map((i) => ({
        ...i,
        selecionado: podeSelecionarItem(i),
        resultado: null,
        mensagem: null,
      }))
    );
  };

  const alternar = (index) => setItens((prev) => prev.map((i) => (i.index === index ? { ...i, selecionado: !i.selecionado } : i)));

  const pendentes = itens.filter((i) => i.selecionado && podeSelecionarItem(i, enviando));
  const falhas = itens.filter((i) => i.resultado === 'falha');
  const visiveis = filtrarItens(itens, filtro);

  const cadastrar = async (alvos) => {
    if (!alvos.length || enviando) return;
    setEnviando(true);
    let total = 0;
    let falhou = 0;
    for (let n = 0; n < alvos.length; n++) {
      const alvo = alvos[n];
      for (let tentativa = 0; ; tentativa++) {
        setProgresso(`Cadastrando ${n + 1} de ${alvos.length}...`);
        try {
          await adminCreateWatch(alvo.payload);
          total++;
          setItens((prev) => prev.map((i) => (i.index === alvo.index ? { ...i, resultado: 'cadastrado', selecionado: false, mensagem: null } : i)));
          break;
        } catch (err) {
          // 429: espera o tempo indicado e repete o mesmo item antes de marcar falha
          const pausa = esperaRateLimit(err, tentativa);
          if (pausa != null) {
            setProgresso(`Limite de requisições atingido. Aguardando ${Math.ceil(pausa / 1000)}s para repetir (${n + 1} de ${alvos.length})...`);
            await esperar(pausa);
            continue;
          }
          falhou++;
          setItens((prev) => prev.map((i) => (i.index === alvo.index ? { ...i, resultado: 'falha', mensagem: mensagemErro(err), selecionado: true } : i)));
          break;
        }
      }
    }
    setEnviando(false);
    setCriados((c) => c + total);
    setProgresso(`Concluído: ${total} cadastrado(s), ${falhou} falha(s).`);
  };

  const exportarFalhas = () => {
    const json = montarJsonFalhas(itens);
    if (!json) return;
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'relogios-com-falha.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Ao fechar após algum cadastro, o pai atualiza a listagem
  const fechar = () => {
    if (enviando) return;
    if (criados > 0) onImported(criados);
    else onClose();
  };

  const statusItem = (item) => {
    if (item.resultado === 'cadastrado') return <span className="text-green-700 dark:text-green-300">Cadastrado</span>;
    if (item.resultado === 'falha') return <span className="text-red-600 dark:text-red-400">Falha na API: {item.mensagem}</span>;
    if (item.erro) return <span className="text-red-600 dark:text-red-400">Erro: {item.erro}</span>;
    if (item.duplicado) return <span className="text-amber-700 dark:text-amber-300">{item.duplicado}</span>;
    return <span className="text-muted">Válido</span>;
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
          <>
            <div className="flex flex-wrap items-center gap-2">
              {FILTROS_LOTE.map((f) => {
                const total = filtrarItens(itens, f.id).length;
                const ativo = filtro === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltro(f.id)}
                    aria-pressed={ativo}
                    className={`${BTN_GHOST} ${ativo ? 'font-semibold ring-1 ring-border' : ''}`}
                  >
                    {f.rotulo} ({total})
                  </button>
                );
              })}
            </div>

            <div className="max-h-[55vh] overflow-auto rounded-[var(--radius-lg)] border border-border">
              <table className="min-w-full text-sm">
                <thead className="sticky top-0 bg-bg text-left text-muted">
                  <tr>
                    {['Marca', 'Modelo', 'Referência', 'Preço', 'Estoque', 'Fotos', 'Status'].map((h) => (
                      <th key={h} className="px-3 py-2 font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {visiveis.map((item) => (
                    <tr key={item.index} className="align-top text-fg">
                      <td className="px-3 py-2">
                        <label className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(item.selecionado)}
                            disabled={!podeSelecionarItem(item, enviando)}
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
                        {statusItem(item)}
                        {item.aviso && <span className="block text-xs text-muted">{item.aviso}</span>}
                      </td>
                    </tr>
                  ))}
                  {visiveis.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-muted">Nenhum relógio neste filtro.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span role="status" className="text-sm text-muted">{progresso}</span>
          <div className="flex flex-wrap gap-2">
            {falhas.length > 0 && (
              <button type="button" onClick={exportarFalhas} className={BTN_GHOST} disabled={enviando}>
                Exportar falhas (.json)
              </button>
            )}
            {falhas.length > 0 && (
              <button type="button" onClick={() => cadastrar(itensParaRetry(itens))} className={BTN_GHOST} disabled={enviando || !itensParaRetry(itens).length}>
                Tentar novamente as falhas ({itensParaRetry(itens).length})
              </button>
            )}
            <button type="button" onClick={fechar} className={BTN_GHOST} disabled={enviando}>Fechar</button>
            <button type="button" onClick={() => cadastrar(pendentes)} disabled={!pendentes.length || enviando} className={BTN_PRIMARY}>
              Cadastrar {pendentes.length} relógio(s)
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
