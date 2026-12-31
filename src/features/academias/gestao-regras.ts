import type { Api } from 'src/lib/treinopp';

export type Endereco = NonNullable<Api['Perfil']['endereco']>;
export type CamposEndereco = Required<Endereco>;

export const enderecoVazio: CamposEndereco = {
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  estado: '',
  cep: '',
};

export function enderecoCampos(endereco?: Endereco | null): CamposEndereco {
  return { ...enderecoVazio, ...endereco };
}

export function validarEndereco(endereco: CamposEndereco): string | null {
  if (endereco.estado && !/^[A-Z]{2}$/.test(endereco.estado.trim()))
    return 'Informe a UF com duas letras.';
  if (endereco.cep && !/^\d{5}-?\d{3}$/.test(endereco.cep.trim())) return 'Informe um CEP válido.';
  const limites: Record<keyof CamposEndereco, number> = {
    logradouro: 160,
    numero: 20,
    complemento: 120,
    bairro: 100,
    cidade: 100,
    estado: 2,
    cep: 10,
  };
  if (
    (Object.keys(limites) as (keyof CamposEndereco)[]).some(
      (k) => endereco[k].trim().length > limites[k]
    )
  ) {
    return 'Um campo do endereço excede o tamanho permitido.';
  }
  return null;
}

export function enderecoApi(endereco: CamposEndereco): Endereco | null {
  const result: Endereco = {};
  for (const key of Object.keys(enderecoVazio) as (keyof CamposEndereco)[]) {
    const value = endereco[key].trim();
    if (value) result[key] = key === 'estado' ? value.toUpperCase() : value;
  }
  return Object.keys(result).length ? result : null;
}

export function podeAdministrar(selection: { role: string; academyId: number } | null, id: number) {
  return !!selection && selection.academyId === id && selection.role === 'OWNER';
}

export function coordenada(value: string, limite: number): number | undefined {
  if (!value.trim()) return undefined;
  const normal = value.trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normal)) throw new Error('Coordenada inválida.');
  const numero = Number(normal);
  if (!Number.isFinite(numero) || Math.abs(numero) > limite)
    throw new Error('Coordenada fora do intervalo permitido.');
  return numero;
}

export function validarFuso(fuso: string) {
  try {
    if (!fuso.trim()) return false;
    new Intl.DateTimeFormat('pt-BR', { timeZone: fuso.trim() });
    return true;
  } catch {
    return false;
  }
}

export function telefoneValido(value: string) {
  return (
    !value ||
    (value.length <= 40 && /^[+\d\s().-]+$/.test(value) && value.replace(/\D/g, '').length >= 10)
  );
}

export function conviteEquipe(
  papel: 'recepcao' | 'treinador',
  treinadorId?: number
): Api['ConviteEquipe'] {
  if (papel === 'recepcao') return { papel };
  if (!Number.isSafeInteger(treinadorId) || Number(treinadorId) < 1) {
    throw new Error('Selecione um treinador disponível.');
  }
  return { papel, treinadorId };
}

export function mensagemGestao(error: unknown) {
  if (error && typeof error === 'object' && 'status' in error) {
    switch (error.status) {
      case 401:
        return 'Sua sessão expirou. Entre novamente.';
      case 403:
        return 'Você não tem permissão para esta operação.';
      case 404:
        return 'O recurso não foi encontrado nesta academia.';
      case 409:
        return 'Os dados mudaram ou há um conflito. Atualize e tente novamente.';
      case 503:
        return 'Serviço indisponível. Tente novamente em instantes.';
      default:
        break;
    }
  }
  return error instanceof Error ? error.message : 'Não foi possível concluir a operação.';
}

export function validarNomePerfil(nome: string) {
  if (!nome.trim() || nome.trim().length > 120) return 'Informe um nome de até 120 caracteres.';
  return null;
}

export function validarPerfil(
  nome: string,
  telefone: string,
  nascimento: string,
  endereco: CamposEndereco
) {
  const erroNome = validarNomePerfil(nome);
  if (erroNome) return erroNome;
  if (!telefoneValido(telefone.trim())) return 'Informe um telefone válido.';
  if (nascimento) {
    const date = new Date(nascimento + 'T00:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(nascimento) ||
      Number.isNaN(date.getTime()) ||
      date.toISOString().slice(0, 10) !== nascimento ||
      date.getTime() > Date.now()
    )
      return 'Informe uma data de nascimento válida.';
  }
  return validarEndereco(endereco);
}

export function alteracaoDadosPerfil(
  perfil: Api['Perfil'],
  nome: string,
  telefone: string,
  nascimento: string,
  endereco: CamposEndereco,
  editarCadastro: boolean
): Api['AlteracaoPerfil'] {
  const patch: Api['AlteracaoPerfil'] = {};
  if (nome.trim() !== perfil.nome) patch.nome = nome.trim();
  if (editarCadastro) {
    if (telefone.trim() && telefone.trim() !== (perfil.telefone || ''))
      patch.telefone = telefone.trim();
    if (nascimento && nascimento !== (perfil.dataNascimento || ''))
      patch.dataNascimento = nascimento;
    const atual = enderecoApi(enderecoCampos(perfil.endereco));
    const proximo = enderecoApi(endereco);
    if (JSON.stringify(atual) !== JSON.stringify(proximo)) patch.endereco = proximo;
  }
  return patch;
}

export function alteracaoPreferencias(
  perfil: Api['Perfil'],
  preferencias: Partial<Api['PreferenciasPerfil']>,
  privacidade: Partial<Api['PrivacidadePerfil']>
): Api['AlteracaoPerfil'] {
  const patch: Api['AlteracaoPerfil'] = {};
  const pref = Object.fromEntries(
    Object.entries(preferencias).filter(
      ([key, value]) => value !== perfil.preferencias[key as keyof Api['PreferenciasPerfil']]
    )
  );
  const priv = Object.fromEntries(
    Object.entries(privacidade).filter(
      ([key, value]) => value !== perfil.privacidade[key as keyof Api['PrivacidadePerfil']]
    )
  );
  if (Object.keys(pref).length) patch.preferencias = pref;
  if (Object.keys(priv).length) patch.privacidade = priv;
  return patch;
}

export function identificarMembro(membro: { usuarioId: number; nome?: string }) {
  const nome = membro.nome?.trim();
  return nome
    ? nome + ' · conta #' + membro.usuarioId
    : 'Conta #' + membro.usuarioId + ' (nome indisponível)';
}

export function nomeInicialPerfil(nomePerfil?: string | null, nomeConta?: string | null) {
  return nomePerfil?.trim() || nomeConta?.trim() || '';
}
