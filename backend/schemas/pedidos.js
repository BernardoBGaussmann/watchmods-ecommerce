// schemas/pedidos.js
// JSON Schemas para POST /pedidos (request + response)

export const pedidoRequestSchema = {
  type: 'object',
  required: ['itens', 'cliente', 'endereco', 'pagamento'],
  additionalProperties: false,
  properties: {
    itens: {
      type: 'array',
      minItems: 1,
      maxItems: 50,
      items: {
        type: 'object',
        required: ['id', 'quantity'],
        additionalProperties: false,
        properties: {
          id: { type: 'string', minLength: 1, maxLength: 64 },
          quantity: { type: 'integer', minimum: 1, maximum: 999 }
        }
      }
    },
    cliente: {
      type: 'object',
      required: ['nome', 'email', 'whatsapp'],
      additionalProperties: false,
      properties: {
        nome: { type: 'string', minLength: 2, maxLength: 120 },
        email: { type: 'string', format: 'email', maxLength: 254 },
        whatsapp: { type: 'string', minLength: 10, maxLength: 20 }
      }
    },
    endereco: {
      type: 'object',
      required: ['cep', 'rua', 'numero', 'bairro', 'cidade', 'estado'],
      additionalProperties: false,
      properties: {
        cep: { type: 'string', pattern: '^\\d{8}$', maxLength: 8 },
        rua: { type: 'string', minLength: 2, maxLength: 120 },
        numero: { type: 'string', minLength: 1, maxLength: 20 },
        complemento: { type: 'string', maxLength: 120 },
        bairro: { type: 'string', minLength: 2, maxLength: 80 },
        cidade: { type: 'string', minLength: 2, maxLength: 80 },
        estado: { type: 'string', pattern: '^[A-Z]{2}$' }
      }
    },
    pagamento: {
      type: 'object',
      required: ['metodo'],
      additionalProperties: false,
      properties: {
        metodo: { type: 'string', enum: ['pix', 'credito'] },
        parcelas: { type: 'integer', minimum: 1, maximum: 12 }
      },
      // crédito exige parcelas; no pix o campo é ignorado (forçado a 1 no service)
      if: { properties: { metodo: { const: 'credito' } } },
      then: { required: ['parcelas'] }
    }
  }
};

export const pedidoResponseSchema = {
  type: 'object',
  properties: {
    pedidoId: { type: 'string' },
    status: { type: 'string', enum: ['aguardando_pagamento', 'confirmado', 'pago', 'cancelado', 'devolvido', 'enviado', 'entregue'] },
    accessToken: { type: 'string' },
    total: { type: 'integer', minimum: 0 },
    itens: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name', 'quantity', 'precoUnitario', 'totalItem'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          quantity: { type: 'integer' },
          precoUnitario: { type: 'integer' },
          totalItem: { type: 'integer' }
        }
      }
    },
    parcelamento: {
      type: 'object',
      properties: {
        metodo: { type: 'string', enum: ['pix', 'credito'] },
        parcelas: { type: 'integer' },
        valorParcela: { type: ['integer', 'null'] },
        valorUltimaParcela: { type: ['integer', 'null'] },
        totalComJuros: { type: 'integer' }
      }
    },
    cliente: {
      type: 'object',
      properties: {
        nome: { type: 'string' },
        email: { type: 'string' },
        whatsapp: { type: 'string' }
      }
    },
    endereco: {
      type: 'object',
      properties: {
        cep: { type: 'string' },
        rua: { type: 'string' },
        numero: { type: 'string' },
        complemento: { type: 'string' },
        bairro: { type: 'string' },
        cidade: { type: 'string' },
        estado: { type: 'string' }
      }
    },
    envio: {
      type: 'object',
      properties: {
        previsaoEntrega: { type: ['string', 'null'] },
        observacao: { type: ['string', 'null'] },
        enviadoEm: { type: ['string', 'null'] },
        entregueEm: { type: ['string', 'null'] }
      }
    },
    timeline: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          status: { type: 'string' },
          criadoEm: { type: 'string' },
          motivo: { type: ['string', 'null'] }
        }
      }
    },
    criadoEm: { type: 'string', format: 'date-time' }
  },
  required: ['pedidoId', 'status', 'total', 'itens', 'parcelamento', 'cliente', 'endereco', 'criadoEm']
};

// Resposta pública do GET /pedidos/:id: sem e-mail, WhatsApp, token ou endereço completo
const { accessToken: _token, ...propsSemToken } = pedidoResponseSchema.properties;
export const pedidoPublicoSchema = {
  ...pedidoResponseSchema,
  properties: {
    ...propsSemToken,
    cliente: { type: 'object', required: ['nome'], properties: { nome: { type: 'string' } } },
    endereco: { type: 'object', required: ['cidade', 'estado'], properties: { cidade: { type: 'string' }, estado: { type: 'string' } } }
  }
};

// GET /me/pedidos — resumo do histórico do cliente logado
export const pedidosListaSchema = {
  type: 'object',
  required: ['pedidos'],
  properties: {
    pedidos: {
      type: 'array',
      items: {
        type: 'object',
        required: ['pedidoId', 'status', 'total', 'criadoEm', 'itens'],
        properties: {
          pedidoId: { type: 'string' },
          status: { type: 'string' },
          total: { type: 'integer', minimum: 0 },
          criadoEm: { type: 'string', format: 'date-time' },
          itens: { type: 'integer', minimum: 0 }
        }
      }
    }
  }
};
