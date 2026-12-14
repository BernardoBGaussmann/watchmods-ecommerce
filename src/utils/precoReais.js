// "7.000" / "7.000.000" -> só dígitos; os grupos depois do 1º têm 3 dígitos
function milharValido(parte) {
  const grupos = parte.split('.');
  return grupos.length === 1
    ? /^\d+$/.test(grupos[0])
    : /^\d{1,3}$/.test(grupos[0]) && grupos.slice(1).every((g) => /^\d{3}$/.test(g));
}

// Converte para centavos (inteiro) por string, sem float; null se inválido
function paraCentavos(texto) {
  const s = String(texto ?? '').trim().replace(/^R\$\s*/i, '');
  if (!/^\d(?:[\d.,]*\d)?$/.test(s)) return null;

  let inteiro = s;
  let decimal = '00';
  if (s.includes(',')) {
    const partes = s.split(',');
    if (partes.length !== 2 || !/^\d{1,2}$/.test(partes[1]) || !milharValido(partes[0])) return null;
    [inteiro, decimal] = partes;
    inteiro = inteiro.replaceAll('.', '');
  } else if (s.includes('.')) {
    const ultimo = s.slice(s.lastIndexOf('.') + 1);
    if (s.indexOf('.') === s.lastIndexOf('.') && ultimo.length <= 2) {
      [inteiro, decimal] = s.split('.');
    } else if (!milharValido(s)) {
      return null;
    }
    inteiro = inteiro.replaceAll('.', '');
  }
  return Number(BigInt(inteiro + decimal.padEnd(2, '0')));
}

export function precoReaisToCents(texto) {
  const centavos = paraCentavos(texto);
  return centavos > 0 ? centavos : null;
}

const INTEIRO = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });

function formatarInteiro(digitos) {
  return INTEIRO.format(Number(digitos.replace(/^0+(?=\d)/, '') || '0'));
}

// Máscara ao vivo para digitação sequencial (anexando ao final): formata só o
// que já foi digitado, sem forçar ",00" no meio — senão o próximo dígito cai
// depois da vírgula formatada e a máscara apagaria o campo.
export function aplicarMascaraPreco(textoDigitado) {
  const s = String(textoDigitado ?? '').replace(/[^0-9.,]/g, '');
  if (!s) return '';

   if (s.includes(',')) {
    const i = s.indexOf(',');
    const inteiros = s.slice(0, i).replaceAll('.', '').replace(/\D/g, '');
    const decimais = s.slice(i + 1).replace(/\D/g, '').slice(0, 2);
    return `${formatarInteiro(inteiros)},${decimais}`;
  }
  if (s.includes('.')) {
    if (s.endsWith('.')) return formatarInteiro(s.replaceAll('.', ''));
    const grupos = s.split('.');
    const ultimo = grupos[grupos.length - 1];
    if (ultimo.length <= 2) return `${formatarInteiro(grupos.slice(0, -1).join(''))},${ultimo}`;
    return formatarInteiro(s.replaceAll('.', ''));
  }
  return formatarInteiro(s);
}
