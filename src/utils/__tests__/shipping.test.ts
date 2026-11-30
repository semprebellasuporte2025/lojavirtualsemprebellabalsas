import { describe, it, expect } from 'vitest';
import { buildShippingOptions } from '../shipping';

describe('buildShippingOptions', () => {
  it('calcula PAC e SEDEX para CEP 78645000 (Vila Rica - MT) abaixo de R$ 499', () => {
    const result = buildShippingOptions(
      '78645000',
      {
        cep: '78645-000',
        logradouro: '',
        bairro: '',
        localidade: 'Vila Rica',
        uf: 'MT',
      },
      {
        peso: 0.5,
        comprimento: 20,
        altura: 5,
        largura: 15,
        valorTotal: 199.9,
      }
    );

    expect(result.success).toBe(true);
    expect(result.freteGratis).toBe(false);
    expect(result.opcoesFrete).toHaveLength(2);
    expect(result.opcoesFrete.map((o) => o.nome)).toEqual(['SEDEX', 'PAC']);
    expect(result.opcoesFrete[0].valor).toBeGreaterThan(0);
    expect(result.opcoesFrete[1].valor).toBeGreaterThan(0);
  });

  it('retorna frete grátis para Balsas - MA', () => {
    const result = buildShippingOptions(
      '65800000',
      {
        localidade: 'Balsas',
        uf: 'MA',
      },
      { valorTotal: 100 }
    );

    expect(result.freteGratis).toBe(true);
    expect(result.opcoesFrete).toHaveLength(1);
    expect(result.opcoesFrete[0].valor).toBe(0);
    expect(result.opcoesFrete[0].nome).toBe('Entrega Grátis');
  });

  it('retorna frete grátis quando valorTotal >= 499', () => {
    const result = buildShippingOptions(
      '78645000',
      {
        localidade: 'Vila Rica',
        uf: 'MT',
      },
      { valorTotal: 499 }
    );

    expect(result.freteGratis).toBe(true);
    expect(result.opcoesFrete[0].valor).toBe(0);
  });
});
