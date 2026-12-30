import type { FormEvent } from 'react';
import type { Api } from 'src/lib/treinopp';

import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Step,
  Stack,
  Alert,
  Button,
  Dialog,
  Stepper,
  MenuItem,
  Checkbox,
  StepLabel,
  TextField,
  Typography,
  ButtonBase,
  DialogTitle,
  DialogContent,
  DialogActions,
  useMediaQuery,
  FormControlLabel,
} from '@mui/material';

import { errorMessage } from 'src/lib/treinopp';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { interpretarViaCep } from 'src/components/campos-br/endereco';

import { cadastrarEmissor } from './caixa-dados';
import {
  erroCertificado,
  exibirDocumento,
  documentoFiscal,
  configurarTributos,
  identificarPrestador,
} from './emissor-regras';

type Props = {
  academia: string;
  anterior?: Api['PrestadorFiscal'];
  producao: boolean;
  fechar: () => void;
  salvo: () => void;
};

const etapas = ['Prestador', 'Dados fiscais', 'Certificado A1'];
const grade = {
  display: 'grid',
  gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))' },
  gap: 2,
};
const inteira = { gridColumn: '1/-1' };

function iniciar(p?: Api['PrestadorFiscal'], espaco?: Api['Academia']) {
  const endereco = p ?? espaco?.endereco;
  return {
    nome: p?.nome ?? '',
    documento: p?.documento ?? '',
    inscricaoMunicipal: p?.inscricaoMunicipal ?? '',
    cep: endereco?.cep?.replace(/\D/g, '') ?? '',
    logradouro: endereco?.logradouro ?? '',
    bairro: endereco?.bairro ?? '',
    numero: endereco?.numero ?? '',
    municipio: p?.municipio ?? '',
    opSimpNac: p?.opSimpNac ?? '',
    regEspTrib: p?.regEspTrib ?? '',
    cTribNac: p?.cTribNac ?? '',
    cTribMun: p?.cTribMun ?? '',
    cNBS: p?.cNBS ?? '',
    retido: p ? (p.retido ? 'sim' : 'nao') : '',
    aliquotaCentesimos: p ? (p.aliquotaCentesimos / 100).toFixed(2).replace('.', ',') : '',
    serie: p?.serie ?? '',
    primeiroNumero: String(p?.primeiroNumero ?? ''),
    layout: p?.layout ?? '',
    indFinal: p?.ibsCbs?.indFinal ?? '',
    cIndOp: p?.ibsCbs?.cIndOp ?? '',
    CST: p?.ibsCbs?.CST ?? '',
    cClassTrib: p?.ibsCbs?.cClassTrib ?? '',
  };
}

type Campos = ReturnType<typeof iniciar>;
type Chave = keyof Campos;
type Erros = Partial<Record<Chave | 'ibsCbs', string>>;

export function CadastroEmissor({ academia, anterior, producao, fechar, salvo }: Props) {
  const [confirmada, setConfirmada] = useState(false);
  const { data: espaco } = useEspacoAtual();
  const mobile = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [dados, setDados] = useState(() => iniciar(anterior, espaco));
  const [ibs, setIbs] = useState(!!anterior?.ibsCbs);
  const [etapa, setEtapa] = useState(0);
  const [erros, setErros] = useState<Erros>({});
  const [erro, setErro] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [senha, setSenha] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [alterado, setAlterado] = useState(false);
  const [descartar, setDescartar] = useState(false);
  const [buscaCep, setBuscaCep] = useState('');
  const [infoCep, setInfoCep] = useState('');
  const trava = useRef(false);
  const conteudo = useRef<HTMLDivElement>(null);
  const seletor = useRef<HTMLInputElement>(null);
  const automaticos = useRef<Partial<Campos>>({});
  const sair = () => {
    if (!trava.current) {
      if (alterado) setDescartar(true);
      else fechar();
    }
  };

  useEffect(() => {
    if (!buscaCep) return undefined;
    let ativo = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const espera = setTimeout(async () => {
      try {
        const resposta = await fetch('https://viacep.com.br/ws/' + buscaCep + '/json/', {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        });
        if (!resposta.ok) throw new Error('cep');
        const json = await resposta.json();
        const resultado = interpretarViaCep(json);
        if (!('endereco' in resultado) || String(json.cep).replace(/\D/g, '') !== buscaCep)
          throw new Error('cep');
        if (!ativo) return;
        const { logradouro, bairro, cidade, estado } = resultado.endereco;
        const municipio = /^\d{7}$/.test(json.ibge) ? String(json.ibge) : '';
        automaticos.current = { logradouro, bairro, municipio };
        setDados((atual) =>
          atual.cep === buscaCep
            ? {
                ...atual,
                logradouro: atual.logradouro || logradouro,
                bairro: atual.bairro || bairro,
                municipio: atual.municipio || municipio,
              }
            : atual
        );
        setErros((atuais) => ({
          ...atuais,
          ...(municipio && { municipio: undefined }),
          ...(logradouro && { logradouro: undefined }),
          ...(bairro && { bairro: undefined }),
        }));
        setInfoCep(cidade + ' · ' + estado + ' — confira o endereço e o código do município.');
      } catch {
        if (ativo)
          setInfoCep('Não foi possível consultar o CEP. Preencha o endereço e o código IBGE.');
      }
    }, 350);
    return () => {
      ativo = false;
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(espera);
    };
  }, [buscaCep]);

  function mudar(k: Chave, valor: string) {
    const novo = { ...dados, [k]: valor };
    if (k === 'cep' && valor !== dados.cep) {
      for (const chave of ['logradouro', 'bairro', 'municipio'] as const) {
        if (novo[chave] === automaticos.current[chave]) novo[chave] = '';
      }
      automaticos.current = {};
      const pronto = /^\d{8}$/.test(valor);
      setBuscaCep(pronto ? valor : '');
      setInfoCep(pronto ? 'Consultando CEP…' : '');
    }
    if (k === 'documento') novo.documento = documentoFiscal(valor);
    setDados(novo);
    setAlterado(true);
    setErros((atuais) => ({ ...atuais, [k]: undefined }));
  }

  function campo(
    k: Chave,
    label: string,
    opts: {
      lista?: Record<string, string>;
      largo?: boolean;
      opcional?: boolean;
      numero?: boolean;
      dica?: string;
    } = {}
  ) {
    return (
      <TextField
        name={k}
        fullWidth
        required={!opts.opcional}
        label={label}
        select={!!opts.lista}
        value={k === 'documento' ? exibirDocumento(dados.documento) : dados[k]}
        onChange={(e) => mudar(k, e.target.value)}
        sx={opts.largo ? inteira : undefined}
        error={!!erros[k]}
        helperText={erros[k] || opts.dica}
        slotProps={{
          htmlInput: {
            inputMode: opts.numero ? 'numeric' : k === 'aliquotaCentesimos' ? 'decimal' : undefined,
          },
        }}
      >
        {opts.lista &&
          Object.entries(opts.lista).map(([id, nome]) => (
            <MenuItem value={id} key={id}>
              {nome}
            </MenuItem>
          ))}
      </TextField>
    );
  }

  function ir(n: number) {
    setEtapa(n);
    setErro('');
    setErros({});
    setSenha('');
    requestAnimationFrame(() => {
      conteudo.current?.scrollTo(0, 0);
      conteudo.current?.querySelector<HTMLElement>('input:not([type="hidden"]),button')?.focus();
    });
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (trava.current) return;
    const prestador = identificarPrestador.safeParse(dados);
    const fiscal = configurarTributos.safeParse({
      ...dados,
      ibsCbs: ibs ? { ...dados, indDest: '0' } : undefined,
    });
    const falha = !prestador.success
      ? prestador.error
      : etapa > 0 && !fiscal.success
        ? fiscal.error
        : null;
    if (falha) {
      const problemas: Erros = {};
      for (const issue of falha.issues)
        problemas[issue.path.at(-1) as keyof Erros] ??= issue.message;
      setErros(problemas);
      setErro('Confira os campos destacados.');
      requestAnimationFrame(() =>
        conteudo.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      );
      return;
    }
    if (etapa < 2) {
      ir(etapa + 1);
      return;
    }
    if (!arquivo || erroCertificado(arquivo)) {
      setErro(erroCertificado(arquivo));
      return;
    }
    if (!senha) {
      setErro('Informe a senha do certificado.');
      return;
    }
    if (!prestador.success || !fiscal.success) return;
    if (producao && !confirmada) {
      setErro('Confirme o uso do certificado em produção.');
      return;
    }
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      await cadastrarEmissor(
        academia,
        { ...prestador.data, ...fiscal.data },
        arquivo,
        senha,
        producao && confirmada
      );
      salvo();
    } catch (err) {
      setErro(errorMessage(err));
    } finally {
      setSenha('');
      setOcupado(false);
      trava.current = false;
    }
  }

  return (
    <>
      <Dialog
        open
        onClose={sair}
        maxWidth="sm"
        fullWidth
        fullScreen={mobile}
        aria-labelledby="emissor-titulo"
      >
        <Box
          component="form"
          onSubmit={enviar}
          autoComplete="off"
          noValidate
          sx={{ display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 }}
        >
          <DialogTitle id="emissor-titulo" sx={{ pb: 2 }}>
            {anterior ? 'Atualizar emissor' : 'Configurar emissor'}
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              sx={{ display: 'block', mt: 0.5 }}
            >
              NFS-e Nacional · {producao ? 'Produção' : 'Homologação'}
            </Typography>
          </DialogTitle>
          <Stepper
            activeStep={etapa}
            alternativeLabel={mobile}
            sx={{ px: { xs: 1, sm: 2 }, pb: 2 }}
          >
            {etapas.map((t) => (
              <Step key={t}>
                <StepLabel>{t}</StepLabel>
              </Step>
            ))}
          </Stepper>
          <DialogContent dividers ref={conteudo} sx={{ p: { xs: 2, sm: 3 } }}>
            <Stack spacing={2.5}>
              {etapa === 0 && (
                <>
                  <Box>
                    <Typography variant="subtitle1">Quem emite a nota?</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Use os dados e o endereço do titular do certificado A1.
                    </Typography>
                  </Box>
                  <Box sx={grade}>
                    {campo('nome', 'Razão social ou nome completo', { largo: true })}
                    {campo('documento', 'CNPJ ou CPF')}
                    {campo('inscricaoMunicipal', 'Inscrição municipal', { opcional: true })}
                  </Box>
                  <Box sx={grade}>
                    <CampoBR
                      tipo="cep"
                      label="CEP"
                      name="cep"
                      required
                      fullWidth
                      value={dados.cep}
                      onChange={(v) => mudar('cep', v)}
                      error={!!erros.cep}
                      helperText={erros.cep}
                    />
                    {campo('municipio', 'Código IBGE do município', { numero: true })}
                    {infoCep && (
                      <Typography
                        role="status"
                        variant="caption"
                        color="text.secondary"
                        sx={inteira}
                      >
                        {infoCep}
                      </Typography>
                    )}
                    {campo('logradouro', 'Logradouro', { largo: true })}
                    {campo('numero', 'Número')}
                    {campo('bairro', 'Bairro')}
                  </Box>
                </>
              )}
              {etapa === 1 && (
                <>
                  <Box>
                    <Typography variant="subtitle1">Serviço e tributação</Typography>
                    <Typography variant="body2" color="text.secondary">
                      Confira o enquadramento, os códigos e a próxima numeração livre com a
                      contabilidade.
                    </Typography>
                  </Box>
                  <Box sx={grade}>
                    {campo('opSimpNac', 'Simples Nacional', {
                      lista: { '1': 'Não optante', '2': 'MEI', '3': 'ME ou EPP' },
                    })}
                    {campo('regEspTrib', 'Regime especial', {
                      numero: true,
                      dica: 'Código de 1 dígito',
                    })}
                    {campo('cTribNac', 'Tributação nacional', {
                      numero: true,
                      dica: 'Código de 6 dígitos',
                    })}
                    {campo('cTribMun', 'Tributação municipal', {
                      numero: true,
                      opcional: true,
                      dica: 'Se aplicável, 3 dígitos',
                    })}
                    {campo('retido', 'ISS retido?', { lista: { nao: 'Não', sim: 'Sim' } })}
                    {campo('aliquotaCentesimos', 'Alíquota de ISS (%)', {
                      dica: 'Use até duas casas decimais',
                    })}
                    {campo('cNBS', 'Código NBS', {
                      numero: true,
                      opcional: true,
                      dica: 'Se aplicável, 9 dígitos',
                    })}
                    {campo('layout', 'Layout da DPS', {
                      lista: { '1.01': '1.01', NT009: 'NT009' },
                    })}
                    {campo('serie', 'Série da DPS', { numero: true })}
                    {campo('primeiroNumero', 'Próximo número da DPS', { numero: true })}
                  </Box>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={ibs}
                        onChange={(e) => {
                          setIbs(e.target.checked);
                          setAlterado(true);
                        }}
                      />
                    }
                    label="Informar IBS e CBS para o próprio tomador"
                  />
                  {ibs && (
                    <Box sx={grade}>
                      {erros.ibsCbs && (
                        <Alert sx={inteira} severity="error">
                          {erros.ibsCbs}
                        </Alert>
                      )}
                      {campo('indFinal', 'Consumidor final', { lista: { '0': 'Não', '1': 'Sim' } })}
                      {campo('cIndOp', 'Código da operação', { numero: true })}
                      {campo('CST', 'CST', { numero: true })}
                      {campo('cClassTrib', 'Classificação tributária', { numero: true })}
                    </Box>
                  )}
                </>
              )}
              {etapa === 2 && (
                <>
                  <Box
                    sx={{
                      bgcolor: 'action.hover',
                      p: 2,
                      borderRadius: 1.5,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <Typography variant="subtitle2">{dados.nome}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {exibirDocumento(dados.documento)} · Série {dados.serie} · DPS{' '}
                      {dados.primeiroNumero}
                    </Typography>
                  </Box>
                  <input
                    hidden
                    ref={seletor}
                    type="file"
                    accept=".pfx,.p12,application/x-pkcs12"
                    aria-label="Arquivo do certificado A1"
                    onChange={(e) => {
                      const proximo = e.target.files?.[0] ?? null;
                      e.target.value = '';
                      setErro(erroCertificado(proximo));
                      setArquivo(erroCertificado(proximo) ? null : proximo);
                      setSenha('');
                      setAlterado(true);
                    }}
                  />
                  <ButtonBase
                    type="button"
                    onClick={() => seletor.current?.click()}
                    disabled={ocupado}
                    sx={{
                      border: 1,
                      borderStyle: 'dashed',
                      borderColor: 'primary.main',
                      borderRadius: 1.5,
                      flexDirection: 'column',
                      gap: 0.75,
                      p: 2.5,
                      color: 'primary.main',
                      bgcolor: 'action.hover',
                      '&.Mui-focusVisible': { outline: '2px solid currentColor' },
                    }}
                  >
                    <Iconify
                      icon={arquivo ? 'solar:check-circle-bold-duotone' : 'solar:upload-bold'}
                      width={32}
                    />
                    <Typography variant="subtitle2">
                      {arquivo ? 'Trocar certificado' : 'Selecionar certificado A1'}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ overflowWrap: 'anywhere', maxWidth: 1 }}
                    >
                      {arquivo ? arquivo.name : 'Arquivo .pfx ou .p12 de até 512 KB'}
                    </Typography>
                  </ButtonBase>
                  <TextField
                    label="Senha do certificado"
                    type="password"
                    required
                    value={senha}
                    autoComplete="new-password"
                    disabled={ocupado}
                    onChange={(e) => setSenha(e.target.value)}
                    helperText="A senha abre o arquivo e não fica salva no TreinOPP."
                  />
                  {producao && (
                    <Alert severity="warning">
                      <FormControlLabel
                        sx={{ m: 0 }}
                        control={
                          <Checkbox
                            checked={confirmada}
                            required
                            disabled={ocupado}
                            onChange={(_, v) => setConfirmada(v)}
                          />
                        }
                        label="Conferi os dados fiscais, a série e a numeração e autorizo este cadastro para produção."
                      />
                    </Alert>
                  )}
                  <Alert severity="info">
                    O certificado ficará criptografado. Salvar mantém a emissão desativada.
                    Selecione os planos e confirme a ativação em seguida.
                  </Alert>
                </>
              )}
              {erro && <Alert severity="error">{erro}</Alert>}
            </Stack>
          </DialogContent>
          <DialogActions
            sx={{
              flexWrap: 'wrap',
              gap: 1,
              px: { xs: 1.5, sm: 3 },
              '& > :not(style) ~ :not(style)': { ml: 0 },
            }}
          >
            <Button disabled={ocupado} onClick={sair} sx={{ mr: 'auto' }}>
              Cancelar
            </Button>
            {etapa > 0 && (
              <Button disabled={ocupado} onClick={() => ir(etapa - 1)}>
                Voltar
              </Button>
            )}
            <Button variant="contained" type="submit" color="primary" loading={ocupado}>
              {etapa === 2 ? 'Salvar emissor' : 'Continuar'}
            </Button>
          </DialogActions>
        </Box>
      </Dialog>
      <Dialog
        open={descartar}
        onClose={() => setDescartar(false)}
        aria-labelledby="descartar-emissor"
      >
        <DialogTitle id="descartar-emissor">Descartar o cadastro?</DialogTitle>
        <DialogContent>
          Os dados preenchidos e o arquivo selecionado serão descartados.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDescartar(false)}>Continuar editando</Button>
          <Button color="error" variant="contained" onClick={fechar}>
            Descartar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
