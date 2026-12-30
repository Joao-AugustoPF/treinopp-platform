import type { CamposEndereco } from '../../features/academias/gestao-regras';

export const camposViaCep = ['logradouro', 'bairro', 'cidade', 'estado'] as const;
export type EnderecoViaCep = Pick<CamposEndereco, (typeof camposViaCep)[number]>;

export function interpretarViaCep(
  dados: unknown
):
  | { estado: 'encontrado'; endereco: EnderecoViaCep }
  | { estado: 'incompleto'; endereco: EnderecoViaCep }
  | { estado: 'naoEncontrado' | 'invalido' } {
  if (!dados || typeof dados !== 'object') return { estado: 'invalido' };
  const d = dados as Record<string, unknown>;
  if (d.erro === true || d.erro === 'true') return { estado: 'naoEncontrado' };
  if (!/^\d{5}-?\d{3}$/.test(String(d.cep ?? ''))) return { estado: 'invalido' };
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const endereco = {
    logradouro: texto(d.logradouro),
    bairro: texto(d.bairro),
    cidade: texto(d.localidade),
    estado: texto(d.uf).toUpperCase(),
  };
  if (!endereco.cidade || !/^[A-Z]{2}$/.test(endereco.estado)) return { estado: 'invalido' };
  return { estado: endereco.logradouro && endereco.bairro ? 'encontrado' : 'incompleto', endereco };
}

export function mesclarViaCep(
  atual: CamposEndereco,
  encontrado: EnderecoViaCep,
  manuais: readonly (keyof EnderecoViaCep)[] = []
) {
  const endereco = { ...atual };
  const conflitos: (typeof camposViaCep)[number][] = [];
  const preenchidos: (typeof camposViaCep)[number][] = [];
  for (const campo of camposViaCep) {
    if (!encontrado[campo]) continue;
    if (manuais.includes(campo) && atual[campo] !== encontrado[campo]) {
      conflitos.push(campo);
      continue;
    }
    if (atual[campo] && atual[campo] !== encontrado[campo]) conflitos.push(campo);
    else if (!atual[campo]) {
      endereco[campo] = encontrado[campo];
      preenchidos.push(campo);
    }
  }
  return { endereco, conflitos, preenchidos };
}
