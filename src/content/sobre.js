/**
 * Conteúdo da página /sobre.
 *
 * PROPOSTA: este é um rascunho de posicionamento para o usuário revisar.
 * Não há números, prêmios, endereços nem datas aqui de propósito: complete
 * só o que for verdade e puder ser confirmado.
 */
export const SOBRE = {
  eyebrow: 'Sobre a WatchModsBR',
  titulo: 'O tempo, feito à mão',
  lead:
    'A WatchModsBR monta relógios mecânicos customizados: peças escolhidas uma a uma, com acabamento artesanal e o seu gosto no centro da escolha.',
  aside: 'Feito para durar mais que a moda.',
  citacao:
    'Um relógio não mede só as horas. Ele guarda o momento em que você decidiu fazer algo do seu jeito.',
  secoes: [
    {
      id: 'historia',
      titulo: 'Nossa história',
      paragrafos: [
        'A WatchModsBR nasceu do gosto por relógios mecânicos e da vontade de montar peças que não existem prontas nas vitrines. Em vez de vender um modelo fechado, escolhemos cada componente e montamos o conjunto.',
        'O resultado é um relógio com a sua cara: caixa, mostrador, ponteiros e pulseira combinados para o seu pulso, e não para um catálogo genérico.'
      ]
    },
    {
      id: 'proposta',
      titulo: 'O que fazemos',
      paragrafos: [
        'Trabalhamos com movimentos mecânicos, aquele tipo de relógio que se dá corda ou se move com o seu braço, sem pilha. Cada peça passa por montagem, ajuste e conferência antes de chegar até você.',
        'Também recebemos um relógio que você já tem para dar outro acabamento: trocar a pulseira, o mostrador ou detalhes que mudam a personalidade da peça.'
      ]
    },
    {
      id: 'valores',
      titulo: 'No que acreditamos',
      paragrafos: [
        'Acreditamos em explicar o que é feito, sem prometer o que não dá para entregar. Preferimos conversar sobre o seu relógio antes de fechar qualquer pedido.',
        'E acreditamos que um relógio bom é aquele que você usa todos os dias e ainda para para olhar de vez em quando.'
      ]
    }
  ],
  chamada: {
    titulo: 'Pronto para encontrar o seu?',
    texto: 'Veja a coleção disponível ou comece escolhendo uma marca.',
    acoes: [
      { label: 'Ver relógios', to: '/relogios' },
      { label: 'Explorar marcas', to: '/marcas' }
    ]
  }
};
