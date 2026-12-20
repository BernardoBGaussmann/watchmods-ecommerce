// schemas/relogios.js
// JSON Schema para resposta GET /relogios e GET /relogios/:id

export const relogiosResponseSchema = {
  type: 'object',
  properties: {
    relogios: {
      type: 'array',
      items: {
        type: 'object',
        required: ['id', 'name', 'caseSize', 'price', 'imageUrl', 'stock', 'featured'],
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          caseSize: { type: ['string', 'null'] },
          caseSizeMm: { type: ['number', 'null'] },
          caseSizeMmAll: { type: 'array', items: { type: 'number' } },
          createdAt: { type: ['string', 'null'] },
          price: { type: 'integer', minimum: 0 },
          imageUrl: { type: ['string', 'null'] },
          images: { type: 'array', items: { type: 'string' } },
          stock: { type: 'integer', minimum: 0 },
          featured: { type: 'boolean' },
          description: { type: ['string', 'null'] },
          movement: { type: ['string', 'null'] },
          brandId: { type: ['string', 'null'] },
          model: { type: ['string', 'null'] },
          reference: { type: ['string', 'null'] },
          size: { type: ['string', 'null'] },
          line: { type: ['string', 'null'] },
          styles: { type: 'array', items: { type: 'string' } },
          functions: { type: 'array', items: { type: 'string' } },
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
          }
        }
      }
    }
  },
  required: ['relogios']
};

export const relogioResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    caseSize: { type: ['string', 'null'] },
    caseSizeMm: { type: ['number', 'null'] },
    caseSizeMmAll: { type: 'array', items: { type: 'number' } },
    createdAt: { type: ['string', 'null'] },
    price: { type: 'integer', minimum: 0 },
    imageUrl: { type: ['string', 'null'] },
    images: { type: 'array', items: { type: 'string' } },
    stock: { type: 'integer', minimum: 0 },
    featured: { type: 'boolean' },
    description: { type: ['string', 'null'] },
    movement: { type: ['string', 'null'] },
    brandId: { type: ['string', 'null'] },
    model: { type: ['string', 'null'] },
    reference: { type: ['string', 'null'] },
    size: { type: ['string', 'null'] },
    line: { type: ['string', 'null'] },
    styles: { type: 'array', items: { type: 'string' } },
    functions: { type: 'array', items: { type: 'string' } },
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
    }
  },
  required: ['id', 'name', 'caseSize', 'price', 'imageUrl', 'stock', 'featured']
};