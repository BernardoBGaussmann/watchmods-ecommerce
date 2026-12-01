// utils/installments.js
// Fonte única das taxas e cálculos de parcelamento do backend (valores em centavos)

// Acréscimo total sobre o valor Pix (crédito 1x a 12x)
export const INSTALLMENT_RATES = {
  1: 3.16, 2: 4.51, 3: 5.29, 4: 6.07, 5: 6.85, 6: 7.63,
  7: 8.41, 8: 9.20, 9: 9.98, 10: 10.76, 11: 11.54, 12: 12.32
};

/** Total com juros em centavos; sem taxa válida retorna o preço base */
export function calculateTotalWithInstallments(pixPrice, installments) {
  const rate = INSTALLMENT_RATES[installments];
  return rate ? Math.round(pixPrice * (1 + rate / 100)) : pixPrice;
}

/** Parcelas em centavos; a última absorve o arredondamento para somar exatamente o total */
export function splitInstallments(total, installments) {
  const valorParcela = Math.round(total / installments);
  return { valorParcela, valorUltimaParcela: total - valorParcela * (installments - 1) };
}

export function calculateInstallmentAmount(totalWithInterest, installments) {
  return splitInstallments(totalWithInterest, installments).valorParcela;
}

/** Opções de parcelamento (1x a 12x) para exibição */
export function calculateInstallments(pixPrice) {
  return Object.entries(INSTALLMENT_RATES).map(([n, rate]) => {
    const installments = Number(n);
    const totalAmount = Math.round(pixPrice * (1 + rate / 100));
    const { valorParcela, valorUltimaParcela } = splitInstallments(totalAmount, installments);
    return { installments, totalAmount, installmentAmount: valorParcela, valorUltimaParcela };
  });
}
