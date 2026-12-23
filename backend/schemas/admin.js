// schemas/admin.js
// Contratos das rotas /api/admin/*

import { MOVEMENT_OPTIONS, STYLE_OPTIONS, FUNCTION_OPTIONS } from '../../shared/catalog.js';

const page = { type: 'integer', minimum: 1, default: 1 };
const limit = { type: 'integer', minimum: 1, maximum: 100, default: 20 };
const motivo = { type: 'string', minLength: 3, maxLength: 500 };
const pedidoId = { type: 'string', minLength: 1, maxLength: 128 };

export const erroSchema = {
  type: 'object',
  properties: {
    error: { type: 'string' },
    errors: { type: 'array', items: { type: 'string' } },
    requestId: { type: 'string' }
  }
};

export const adminMeSchema = {
  type: 'object',
  required: ['role', 'active'],
  properties: { role: { type: 'string' }, active: { type: 'boolean' } }
};

export const mfaStatusSchema = {
  type: 'object',
  required: ['enabled', 'pendingSetup'],
  properties: { enabled: { type: 'boolean' }, pendingSetup: { type: 'boolean' } }
};

export const mfaSetupStartSchema = {
  type: 'object',
  required: ['otpauthUrl', 'secret'],
  properties: { otpauthUrl: { type: 'string' }, secret: { type: 'string' } }
};

export const mfaCodeBodySchema = {
  type: 'object',
  required: ['code'],
  additionalProperties: false,
  properties: { code: { type: 'string', minLength: 6, maxLength: 32 } }
};

export const mfaConfirmSchema = {
  type: 'object',
  required: ['enabled', 'recoveryCodes', 'mfaToken'],
  properties: {
    enabled: { type: 'boolean' },
    recoveryCodes: { type: 'array', items: { type: 'string' } },
    mfaToken: { type: 'string' }
  }
};

export const mfaVerifySchema = {
  type: 'object',
  required: ['ok', 'mfaToken'],
  properties: {
    ok: { type: 'boolean' },
    mfaToken: { type: 'string' },
    recoveryCodeUsed: { type: 'boolean' }
  }
};

export const pedidoParamsSchema = {
  type: 'object',
  required: ['publicId'],
  additionalProperties: false,
  properties: { publicId: pedidoId }
};

export const pedidosQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    status: { type: 'string', enum: ['aguardando_pagamento', 'pago', 'confirmado', 'cancelado', 'devolvido', 'enviado', 'entregue'] },
    q: { type: 'string', maxLength: 120 },
    page,
    limit
  }
};

export const pedidosListaSchema = {
  type: 'object',
  required: ['pedidos', 'total', 'page', 'limit'],
  properties: {
    pedidos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['pedidoId', 'status', 'total', 'criadoEm', 'itens', 'clienteNome'],
        properties: {
          pedidoId: { type: 'string' },
          status: { type: 'string' },
          total: { type: 'integer' },
          criadoEm: { type: 'string' },
          itens: { type: 'integer' },
          clienteNome: { type: ['string', 'null'] },
          relogios: { type: ['string', 'null'] },
          images: { type: 'array', items: { type: 'string' } }
        }
      }
    },
    total: { type: 'integer' },
    page: { type: 'integer' },
    limit: { type: 'integer' }
  }
};

export const pedidoDetalheSchema = {
  type: 'object',
  additionalProperties: true,
  required: ['pedidoId', 'status', 'historico'],
  properties: {
    pedidoId: { type: 'string' },
    status: { type: 'string' },
    total: { type: 'integer' },
    criadoEm: { type: 'string' },
    itens: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: true,
        properties: {
          id: { type: 'string' },
          name: { type: ['string', 'null'] },
          quantity: { type: 'integer' },
          precoUnitario: { type: 'integer' },
          totalItem: { type: 'integer' },
          imageUrl: { type: ['string', 'null'] }
        }
      }
    },
    cliente: {
      type: 'object',
      additionalProperties: true,
      properties: {
        nome: { type: 'string' },
        email: { type: 'string' },
        whatsapp: { type: 'string' }
      }
    },
    endereco: {
      type: 'object',
      additionalProperties: true,
      properties: {
        cep: { type: 'string' },
        rua: { type: 'string' },
        numero: { type: 'string' },
        complemento: { type: ['string', 'null'] },
        bairro: { type: 'string' },
        cidade: { type: 'string' },
        estado: { type: 'string' }
      }
    },
    parcelamento: { type: 'object', additionalProperties: true },
    historico: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: true,
        required: ['de', 'para', 'estoqueDevolvido', 'criadoEm'],
        properties: {
          de: { type: 'string' },
          para: { type: 'string' },
          motivo: { type: ['string', 'null'] },
          estoqueDevolvido: { type: 'boolean' },
          adminUserId: { type: ['string', 'null'] },
          criadoEm: { type: 'string' }
        }
      }
    }
  }
};

export const cancelarBodySchema = {
  type: 'object',
  required: ['motivo', 'devolverEstoque'],
  additionalProperties: false,
  properties: { motivo, devolverEstoque: { type: 'boolean' } }
};

export const devolverBodySchema = {
  type: 'object',
  required: ['motivo', 'voltarAoEstoque'],
  additionalProperties: false,
  properties: { motivo, voltarAoEstoque: { type: 'boolean' } }
};

export const statusPedidoSchema = {
  type: 'object',
  required: ['pedidoId', 'status'],
  properties: {
    pedidoId: { type: 'string' },
    status: { type: 'string', enum: ['pago', 'cancelado', 'devolvido', 'enviado', 'entregue'] },
    estoqueDevolvido: { type: 'boolean' }
  }
};

export const enviarBodySchema = {
  type: 'object',
  required: ['previsaoEntrega'],
  additionalProperties: false,
  properties: {
    previsaoEntrega: { type: 'string', minLength: 2, maxLength: 120 },
    observacao: { type: 'string', maxLength: 500 }
  }
};

const relogioProps = {
  name: { type: 'string', minLength: 2, maxLength: 120 },
  description: { type: 'string', maxLength: 5000 },
  priceCents: { type: 'integer', minimum: 1, maximum: 100000000 },
  caseSize: { type: 'string', minLength: 1, maxLength: 60 },
  imageUrl: { type: 'string', pattern: '^(https://|data:image/)', maxLength: 4096 },
  images: { type: 'array', items: { type: 'string', pattern: '^(https://|data:image/)', maxLength: 4096 } },
  stock: { type: 'integer', minimum: 0, maximum: 1000000 },
  featured: { type: 'boolean' },
  movement: { type: ['string', 'null'], enum: [...MOVEMENT_OPTIONS, null] },
  brandId: { type: 'string', minLength: 1, maxLength: 64 },
  model: { type: 'string', minLength: 1, maxLength: 120 },
  internalCode: { type: ['string', 'null'], maxLength: 60 },
  reference: { type: ['string', 'null'], maxLength: 60 },
  size: { type: ['string', 'null'], maxLength: 60 },
  line: { type: ['string', 'null'], maxLength: 60 },
  styles: { type: 'array', items: { type: 'string', enum: STYLE_OPTIONS.map((o) => o.id) }, maxItems: STYLE_OPTIONS.length },
  functions: { type: 'array', items: { type: 'string', enum: FUNCTION_OPTIONS.map((o) => o.id) }, maxItems: FUNCTION_OPTIONS.length },
  specItems: {
    type: 'array',
    items: {
      type: 'object',
      required: ['block', 'label', 'value'],
      additionalProperties: false,
      properties: {
        block: { type: 'string', enum: ['GERAL', 'CAIXA', 'PROCEDENCIA', 'MOVIMENTO', 'MOSTRADOR_E_PULSEIRA'] },
        label: { type: 'string', minLength: 1, maxLength: 80 },
        value: { type: 'string', minLength: 1, maxLength: 200 },
        position: { type: 'integer', minimum: 0 }
      }
    }
  }
};

export const relogioCreateSchema = {
  type: 'object',
  required: ['name', 'priceCents', 'caseSize', 'stock', 'featured'],
  additionalProperties: false,
  properties: relogioProps
};

// Estoque muda só por /estoque (com motivo e stock_movements); patch não aceita stock.
const { stock: _stock, ...relogioPatchProps } = relogioProps;

export const relogioPatchSchema = {
  type: 'object',
  minProperties: 1,
  additionalProperties: false,
  properties: { ...relogioPatchProps, active: { type: 'boolean' } }
};

export const relogioParamsSchema = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string', minLength: 1, maxLength: 64 } }
};

export const relogiosQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: { includeInactive: { type: 'boolean', default: false }, page, limit }
};

export const estoqueBodySchema = {
  type: 'object',
  required: ['delta', 'motivo'],
  additionalProperties: false,
  properties: { delta: { type: 'integer', not: { const: 0 } }, motivo }
};

const relogioSchema = {
  type: 'object',
  additionalProperties: true,
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    description: { type: ['string', 'null'] },
    priceCents: { type: 'integer' },
    price: { type: 'integer' },
    caseSize: { type: 'string' },
    imageUrl: { type: ['string', 'null'] },
    images: { type: 'array', items: { type: 'string' } },
    stock: { type: 'integer' },
    featured: { type: 'boolean' },
    active: { type: 'boolean' },
    movement: { type: ['string', 'null'] },
    brandId: { type: ['string', 'null'] },
    model: { type: ['string', 'null'] },
    internalCode: { type: ['string', 'null'] },
    reference: { type: ['string', 'null'] },
    size: { type: ['string', 'null'] },
    line: { type: ['string', 'null'] },
    brand: {
      type: ['object', 'null'], additionalProperties: true,
      properties: {
        id: { type: 'string' }, name: { type: 'string' }, slug: { type: 'string' },
        logoUrl: { type: ['string', 'null'] }
      }
    },
    specItems: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          block: { type: 'string' },
          label: { type: 'string' },
          value: { type: 'string' },
          position: { type: 'integer' }
        }
      }
    },
    // Somente na listagem: true quando inativo e sem pedidos/movimentações
    podeExcluir: { type: 'boolean' },
    updatedAt: { type: 'string' }
  }
};

export const relogioEnvelopeSchema = {
  type: 'object',
  required: ['relogio'],
  properties: { relogio: relogioSchema }
};

export const relogiosListaSchema = {
  type: 'object',
  required: ['relogios', 'total', 'page', 'limit'],
  properties: {
    relogios: { type: 'array', items: relogioSchema },
    total: { type: 'integer' },
    page: { type: 'integer' },
    limit: { type: 'integer' }
  }
};

export const estoqueResponseSchema = {
  type: 'object',
  required: ['relogio', 'movimento'],
  properties: {
    relogio: relogioSchema,
    movimento: { type: 'object', additionalProperties: true }
  }
};

export const relogioExclusaoSchema = {
  type: 'object',
  required: ['id', 'excluido', 'imagensRemovidas', 'imagensComFalha'],
  properties: {
    id: { type: 'string' },
    excluido: { type: 'boolean' },
    imagensRemovidas: { type: 'integer' },
    imagensComFalha: { type: 'integer' }
  }
};

export const auditQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    action: { type: 'string', maxLength: 80 },
    entityType: { type: 'string', maxLength: 80 },
    page,
    limit
  }
};

export const dashboardSchema = {
  type: 'object',
  required: ['cards', 'precisaAcao'],
  properties: {
    cards: {
      type: 'object',
      required: ['aguardandoPagamento', 'pagos', 'canceladosOuDevolvidos', 'estoqueBaixo'],
      properties: {
        aguardandoPagamento: { type: 'integer' },
        pagos: { type: 'integer' },
        canceladosOuDevolvidos: { type: 'integer' },
        estoqueBaixo: { type: 'integer' }
      }
    },
    precisaAcao: {
      type: 'object',
      required: ['pedidosAguardando', 'relogiosEstoqueBaixo'],
      properties: {
        pedidosAguardando: {
          type: 'array',
          items: {
            type: 'object',
            required: ['pedidoId', 'clienteNome', 'total', 'criadoEm'],
            properties: {
              pedidoId: { type: 'string' },
              clienteNome: { type: ['string', 'null'] },
              total: { type: 'integer' },
              criadoEm: { type: 'string' },
              images: { type: 'array', items: { type: 'string' } }
            }
          }
        },
        relogiosEstoqueBaixo: {
          type: 'array',
          items: {
            type: 'object',
            required: ['id', 'name', 'stock'],
            properties: {
              id: { type: 'string' },
              name: { type: 'string' },
              stock: { type: 'integer' },
              imageUrl: { type: ['string', 'null'] }
            }
          }
        }
      }
    }
  }
};

export const auditListaSchema = {
  type: 'object',
  required: ['eventos', 'total', 'page', 'limit'],
  properties: {
    eventos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: true,
        properties: {
          imageUrl: { type: ['string', 'null'] },
          images: { type: 'array', items: { type: 'string' } }
        }
      }
    },
    total: { type: 'integer' },
    page: { type: 'integer' },
    limit: { type: 'integer' }
  }
};

const marcaNome = { type: 'string', minLength: 2, maxLength: 80 };
const logoSvg = { type: ['string', 'null'], maxLength: 700000 };
const marcaDescricao = { type: 'string', maxLength: 5000 };

export const marcaCreateSchema = {
  type: 'object',
  required: ['name'],
  additionalProperties: false,
  properties: { name: marcaNome, logoSvg, description: marcaDescricao }
};

export const marcaUpdateSchema = {
  type: 'object',
  minProperties: 1,
  additionalProperties: false,
  properties: { name: marcaNome, logoSvg, description: { ...marcaDescricao, type: ['string', 'null'] } }
};

export const marcaParamsSchema = {
  type: 'object',
  required: ['id'],
  additionalProperties: false,
  properties: { id: { type: 'string', minLength: 1, maxLength: 64 } }
};

const marcaSchema = {
  type: 'object',
  additionalProperties: true,
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    slug: { type: 'string' },
    logoUrl: { type: ['string', 'null'] },
    description: { type: ['string', 'null'] },
    watchCount: { type: 'integer' }
  }
};

export const marcasListaSchema = {
  type: 'object',
  required: ['marcas'],
  properties: { marcas: { type: 'array', items: marcaSchema } }
};

export const marcaEnvelopeSchema = {
  type: 'object',
  required: ['marca'],
  properties: { marca: marcaSchema }
};
