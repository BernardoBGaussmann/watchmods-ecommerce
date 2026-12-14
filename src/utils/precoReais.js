const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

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

export function aplicarMascaraPreco(textoDigitado) {
  const s = String(textoDigitado ?? '').replace(/[^0-9.,]/g, '').replace(/[.,]+$/, '');
  if (!s) return '';
  const centavos = paraCentavos(s);
  return centavos == null ? '' : BRL.format(centavos / 100);
}
