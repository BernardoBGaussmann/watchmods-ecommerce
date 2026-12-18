import { describe, expect, it } from 'vitest';
import {
  mensagemErroExclusao,
  mensagemExclusao,
  nomeConfirmaExclusao,
  podeExcluirRelogio,
} from './exclusaoRelogio.js';

describe('podeExcluirRelogio (botão Excluir)', () => {
  it('só habilita quando a API retorna podeExcluir true', () => {
    expect(podeExcluirRelogio({ podeExcluir: true })).toBe(true);
    expect(podeExcluirRelogio({ podeExcluir: false })).toBe(false);
    expect(podeExcluirRelogio({})).toBe(false);
    expect(podeExcluirRelogio(null)).toBe(false);
  });
});

describe('nomeConfirmaExclusao', () => {
  it('exige o nome completo, ignorando espaços nas pontas', () => {
    expect(nomeConfirmaExclusao('Seiko 5', 'Seiko 5')).toBe(true);
    expect(nomeConfirmaExclusao('  Seiko 5  ', 'Seiko 5')).toBe(true);
    expect(nomeConfirmaExclusao('Seiko', 'Seiko 5')).toBe(false);
    expect(nomeConfirmaExclusao('', 'Seiko 5')).toBe(false);
    expect(nomeConfirmaExclusao('Seiko 5', '')).toBe(false);
  });
});

describe('mensagemExclusao', () => {
  it('informa sucesso sem aviso quando todas as fotos foram removidas', () => {
    const msg = mensagemExclusao('Seiko 5', { excluido: true, imagensRemovidas: 2, imagensComFalha: 0 });
    expect(msg).toBe('"Seiko 5" excluído definitivamente.');
    expect(msg).not.toContain('storage');
  });

  it('avisa quando alguma foto não pôde ser removida do storage', () => {
    const msg = mensagemExclusao('Seiko 5', { excluido: true, imagensRemovidas: 1, imagensComFalha: 2 });
    expect(msg).toContain('"Seiko 5" excluído definitivamente.');
    expect(msg).toContain('2 foto(s) não puderam ser removidas do storage');
  });
});

describe('mensagemErroExclusao', () => {
  it('mostra a mensagem objetiva da API no 409', () => {
    const err = Object.assign(new Error('Relógio possui pedidos vinculados e não pode ser excluído.'), { status: 409 });
    expect(mensagemErroExclusao(err)).toBe('Relógio possui pedidos vinculados e não pode ser excluído.');
  });

  it('usa um fallback quando o erro não traz mensagem', () => {
    expect(mensagemErroExclusao({ status: 404 })).toContain('Não foi possível excluir');
  });
});
