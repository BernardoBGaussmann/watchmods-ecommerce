/**
 * Conteúdo da página /sobre.
 * Texto aprovado pelo usuário.
 */
export const SOBRE = {
  eyebrow: 'Sobre a WatchModsBR',
  titulo: 'Da bancada para o código',
  lead:
    'A WatchModsBR foi um projeto real de relógios mecânicos modificados à mão, criado por mim. Hoje ela deu lugar à programação: não atuo mais com relógios, nem tenho uma loja em paralelo. Este site é o meu portfólio, onde reuni o catálogo e tudo o que aprendi em um projeto de desenvolvimento completo.',
  aside: 'Watch Mods vem de modificação: modificar ou melhorar um relógio, alterando uma característica original da peça.',
  citacao:
    'Um relógio não mede só as horas. Guarda o caminho que a gente percorreu até aprender a olhar para ele.',
  secoes: [
    {
      id: 'historia',
      titulo: 'De onde viemos',
      paragrafos: [
        'A WatchMods não nasceu como um projeto de estudo. Foi uma marca real, feita para criar relógios únicos e exclusivos: cada peça surgia de escolhas de caixa, mostrador, ponteiros e pulseira, com modificação e montagem feitas à mão.',
        'Era relojoaria de verdade, com a assinatura de quem escolhia cada detalhe e não se contentava com o que vinha pronto na vitrine.'
      ]
    },
    {
      id: 'proposta',
      titulo: 'O que mudou',
      paragrafos: [
        'Hoje a WatchMods não modifica mais relógios nem produz peças sob encomenda. O catálogo reúne relógios prontos, de marcas estabelecidas, sem alterações.',
        'A bancada deu lugar ao desenvolvimento. O que você vê aqui, do catálogo e dos filtros ao painel administrativo, é um projeto de software feito para mostrar o que sei construir, com o mesmo cuidado que eu tinha ao escolher cada peça.'
      ]
    },
    {
      id: 'valores',
      titulo: 'O que ficou',
      paragrafos: [
        'O que permanece é a curiosidade que deu origem à marca. Um relógio bom continua sendo aquele que você olha duas vezes, e agora há ainda mais motivos para aprender sobre ele antes de escolher.',
        'Sem mods, sem promessa de exclusividade: só informação clara para você encontrar a peça certa, do seu jeito.'
      ]
    }
  ],
  chamada: {
    titulo: 'Quer explorar?',
    texto: 'Veja o catálogo de relógios prontos ou conheça as marcas por trás de cada peça.',
    acoes: [
      { label: 'Ver relógios', to: '/relogios' },
      { label: 'Explorar marcas', to: '/marcas' }
    ]
  }
};
