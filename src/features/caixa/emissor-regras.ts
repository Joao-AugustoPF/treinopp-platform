import { z } from 'zod';

const texto = (limite: number) =>
  z
    .string()
    .trim()
    .min(1, 'Preencha este campo.')
    .max(limite, 'Use até ' + limite + ' caracteres.');
const digitos = (n: number) =>
  z.string().regex(new RegExp('^[0-9]{' + n + '}$'), 'Informe ' + n + ' dígitos.');
const opcional = (n: number) => z.union([digitos(n), z.literal('')]);

export function documentoFiscal(valor: string) {
  return valor.toUpperCase().replace(/[.\s/-]/g, '');
}

export function exibirDocumento(valor: string) {
  const d = documentoFiscal(valor);
  if (/^\d{11}$/.test(d)) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return d.replace(
    /^([A-Z0-9]{2})([A-Z0-9]{3})([A-Z0-9]{3})([A-Z0-9]{4})(\d{2})$/,
    '$1.$2.$3/$4-$5'
  );
}

export const identificarPrestador = z.object({
  nome: texto(150),
  documento: z
    .string()
    .transform(documentoFiscal)
    .pipe(
      z.string().regex(/^(?:[0-9]{11}|[A-Z0-9]{12}[0-9]{2})$/, 'Informe o CPF ou CNPJ do titular.')
    ),
  inscricaoMunicipal: z.string().trim().max(15, 'Use até 15 caracteres.'),
  cep: digitos(8),
  municipio: digitos(7),
  logradouro: texto(255),
  numero: texto(60),
  bairro: texto(60),
});

const ibs = z.object({
  indFinal: z.enum(['0', '1'], { errorMap: () => ({ message: 'Escolha uma opção.' }) }),
  cIndOp: digitos(6),
  indDest: z.literal('0'),
  CST: digitos(3),
  cClassTrib: digitos(6),
});

export const configurarTributos = z
  .object({
    layout: z.enum(['1.01', 'NT009'], { errorMap: () => ({ message: 'Selecione o layout.' }) }),
    opSimpNac: z.enum(['1', '2', '3'], {
      errorMap: () => ({ message: 'Informe o enquadramento.' }),
    }),
    regEspTrib: digitos(1),
    cTribNac: digitos(6),
    cTribMun: opcional(3),
    cNBS: opcional(9),
    serie: z.string().regex(/^\d{1,5}$/, 'Use de 1 a 5 dígitos.'),
    primeiroNumero: z
      .string()
      .regex(/^\d{1,15}$/, 'Use até 15 dígitos.')
      .transform(Number)
      .pipe(z.number().positive('Informe um número positivo.')),
    retido: z
      .enum(['sim', 'nao'], { errorMap: () => ({ message: 'Informe a retenção.' }) })
      .transform((v) => v === 'sim'),
    aliquotaCentesimos: z
      .string()
      .regex(/^\d{1,3}([.,]\d{1,2})?$/, 'Exemplo válido 2,50')
      .transform((v) => Math.round(Number(v.replace(',', '.')) * 100))
      .pipe(z.number().max(10000, 'Informe até 100%.')),
    ibsCbs: ibs.optional(),
  })
  .superRefine((dados, ctx) => {
    if (dados.opSimpNac === '2' && dados.retido)
      ctx.addIssue({
        code: 'custom',
        path: ['retido'],
        message: 'O emissor não aceita retenção nesta modalidade.',
      });
    if (dados.opSimpNac === '2' && dados.ibsCbs)
      ctx.addIssue({
        code: 'custom',
        path: ['ibsCbs'],
        message: 'O emissor não aceita IBS/CBS nesta modalidade.',
      });
    if (dados.aliquotaCentesimos > 0 && dados.opSimpNac !== '1' && !dados.retido)
      ctx.addIssue({
        code: 'custom',
        path: ['aliquotaCentesimos'],
        message:
          'O emissor não envia alíquota neste enquadramento sem retenção. Confira com a contabilidade.',
      });
  });

export const limiteCertificado = 512 * 1024;
export function erroCertificado(arquivo: Pick<File, 'name' | 'size'> | null) {
  if (!arquivo || !arquivo.size || !/\.(pfx|p12)$/i.test(arquivo.name))
    return 'Selecione um certificado A1 em formato .pfx ou .p12.';
  if (arquivo.size > limiteCertificado) return 'O arquivo deve ter até 512 KB.';
  return '';
}
