export interface ShippingOption {
  codigo: string;
  nome: string;
  valor: number;
  prazoEntrega: number;
  descricao: string;
}

export interface ShippingAddress {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
}

export interface CalculateShippingParams {
  cepDestino: string;
  peso?: number;
  altura?: number;
  largura?: number;
  profundidade?: number;
  comprimento?: number;
  valorTotal?: number;
}

export interface ShippingCalculationResult {
  success: boolean;
  endereco: ShippingAddress;
  opcoesFrete: ShippingOption[];
  freteGratis: boolean;
}

interface ViaCepResponse {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean;
}

const REGIOES: Record<string, { multiplicador: number; base: number }> = {
  SP: { multiplicador: 1.0, base: 12 },
  RJ: { multiplicador: 1.1, base: 14 },
  MG: { multiplicador: 1.2, base: 16 },
  RS: { multiplicador: 1.5, base: 20 },
  SC: { multiplicador: 1.4, base: 18 },
  PR: { multiplicador: 1.3, base: 17 },
  GO: { multiplicador: 1.6, base: 22 },
  MT: { multiplicador: 1.8, base: 25 },
  MS: { multiplicador: 1.7, base: 24 },
  BA: { multiplicador: 1.9, base: 26 },
  PE: { multiplicador: 2.1, base: 28 },
  CE: { multiplicador: 2.2, base: 30 },
  RN: { multiplicador: 2.3, base: 31 },
  PB: { multiplicador: 2.4, base: 32 },
  AL: { multiplicador: 2.5, base: 33 },
  SE: { multiplicador: 2.6, base: 34 },
  PI: { multiplicador: 2.7, base: 35 },
  MA: { multiplicador: 2.8, base: 36 },
  TO: { multiplicador: 2.9, base: 37 },
  PA: { multiplicador: 3.0, base: 38 },
  AP: { multiplicador: 3.2, base: 40 },
  AM: { multiplicador: 3.1, base: 39 },
  RR: { multiplicador: 3.3, base: 42 },
  AC: { multiplicador: 3.4, base: 44 },
  RO: { multiplicador: 3.5, base: 45 },
  DF: { multiplicador: 1.5, base: 20 },
  ES: { multiplicador: 1.3, base: 17 },
};

/**
 * Calcula as opções de frete e prazo a partir dos dados retornados pelo ViaCEP.
 */
export function buildShippingOptions(
  cepLimpo: string,
  cepData: ViaCepResponse,
  params: Omit<CalculateShippingParams, 'cepDestino'> = {}
): ShippingCalculationResult {
  const peso = params.peso ?? 0.5;
  const altura = params.altura ?? 5;
  const largura = params.largura ?? 10;
  const profundidade = params.profundidade ?? params.comprimento ?? 5;
  const valorTotal = Number(params.valorTotal ?? 0);

  const localidade = cepData.localidade ?? '';
  const uf = cepData.uf ?? '';

  const isBalsasMA = localidade.toLowerCase() === 'balsas' && uf === 'MA';
  const isCepFreteGratis = cepLimpo === '65800000';
  const isFreteGratisPorValor = valorTotal >= 499;
  const freteGratis = isBalsasMA || isCepFreteGratis || isFreteGratisPorValor;

  let opcoesFrete: ShippingOption[];

  if (freteGratis) {
    let descricaoFrete = '1 dia útil - Frete Grátis';
    if (isBalsasMA) {
      descricaoFrete = '1 dia útil - Frete Grátis em Balsas';
    } else if (isCepFreteGratis) {
      descricaoFrete = '1 dia útil - Frete Grátis (CEP especial)';
    } else if (isFreteGratisPorValor) {
      descricaoFrete = '1 dia útil - Frete Grátis (pedido acima de R$ 499)';
    }

    opcoesFrete = [
      {
        codigo: 'GRATIS',
        nome: 'Entrega Grátis',
        valor: 0,
        prazoEntrega: 1,
        descricao: descricaoFrete,
      },
    ];
  } else {
    const regiao = REGIOES[uf] || { multiplicador: 2.0, base: 25 };
    const pesoFator = Math.max(peso, 0.3);
    const volumeFator = (profundidade * altura * largura) / 6000;
    const pesoFinal = Math.max(pesoFator, volumeFator);

    const valorPac = (regiao.base + pesoFinal * 8) * regiao.multiplicador;
    const prazosPac = Math.ceil(3 + regiao.multiplicador * 2);

    const valorSedex = valorPac * 1.8;
    const prazosSedex = Math.max(1, Math.ceil(prazosPac / 2));

    opcoesFrete = [
      {
        codigo: '04014',
        nome: 'SEDEX',
        valor: parseFloat(valorSedex.toFixed(2)),
        prazoEntrega: prazosSedex,
        descricao: `${prazosSedex} ${prazosSedex === 1 ? 'dia útil' : 'dias úteis'}`,
      },
      {
        codigo: '04510',
        nome: 'PAC',
        valor: parseFloat(valorPac.toFixed(2)),
        prazoEntrega: prazosPac,
        descricao: `${prazosPac} ${prazosPac === 1 ? 'dia útil' : 'dias úteis'}`,
      },
    ];

    if (['SP', 'RJ', 'MG'].includes(uf)) {
      opcoesFrete.unshift({
        codigo: '40215',
        nome: 'SEDEX 10',
        valor: parseFloat((valorSedex * 1.5).toFixed(2)),
        prazoEntrega: 1,
        descricao: '1 dia útil',
      });
    }

    opcoesFrete.sort((a, b) => a.prazoEntrega - b.prazoEntrega);
  }

  return {
    success: true,
    endereco: {
      cep: cepLimpo,
      logradouro: cepData.logradouro ?? '',
      bairro: cepData.bairro ?? '',
      localidade,
      uf,
    },
    opcoesFrete,
    freteGratis,
  };
}

/**
 * Consulta o CEP no ViaCEP e calcula as opções de frete e prazo.
 */
export async function calculateShipping(
  params: CalculateShippingParams
): Promise<ShippingCalculationResult> {
  const cepLimpo = params.cepDestino.replace(/\D/g, '');

  if (!cepLimpo || cepLimpo.length !== 8) {
    throw new Error('Por favor, digite um CEP válido com 8 dígitos');
  }

  const viaCepResponse = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
  if (!viaCepResponse.ok) {
    throw new Error('Erro ao consultar CEP');
  }

  let cepData: ViaCepResponse;
  try {
    cepData = (await viaCepResponse.json()) as ViaCepResponse;
  } catch {
    throw new Error('Resposta inválida do serviço de CEP');
  }

  if (cepData.erro) {
    throw new Error('CEP não encontrado');
  }

  return buildShippingOptions(cepLimpo, cepData, params);
}
