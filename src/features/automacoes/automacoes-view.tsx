'use client';

import useSWR from 'swr';
import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

import {
  Box,
  Tab,
  Tabs,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Divider,
  MenuItem,
  TextField,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';
import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CampoBR } from 'src/components/campos-br/campo-br';
import { formatarTelefone } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { RegrasAutomacao } from './regras-view';
import { CabecalhoAtendimento } from '../canais/cabecalho';
import {
  baseAutomacao,
  consultarAlunos,
  salvarConsentimento,
  consultarConsentimento,
} from './dados';
import {
  nomes,
  dataNoFuso,
  podeExecutar,
  alunoIdValido,
  descricaoEnvio,
  chaveConsentimento,
  podeRevisarConsentimento,
  type EscolhaConsentimento,
} from './regras';

export function AutomacoesView() {
  const { account, selection, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const permitido = !!academia && selection?.role === 'OWNER';
  const espaco = useEspacoAtual(permitido);
  const params = useSearchParams();
  const aluno = alunoIdValido(params.get('alunoId'));
  return (
    <DashboardContent>
      <Stack spacing={3}>
        <CabecalhoAtendimento automacoes />
        {!permitido ? (
          <Alert severity="warning">Acesso exclusivo do proprietário.</Alert>
        ) : !espaco.data ? (
          espaco.error ? (
            <Alert
              severity="error"
              action={<Button onClick={() => void espaco.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(espaco.error)}
            </Alert>
          ) : (
            <Typography>Carregando espaço...</Typography>
          )
        ) : (
          <Conteudo
            key={[account?.id, academia, selection?.role].join(':')}
            academia={Number(academia)}
            contexto={[account?.id, academia, selection?.role].join(':')}
            fuso={espaco.data.fuso}
            aluno={aluno}
          />
        )}
      </Stack>
    </DashboardContent>
  );
}

function Conteudo({
  academia,
  contexto,
  fuso,
  aluno,
}: {
  academia: number;
  contexto: string;
  fuso: string;
  aluno: number | null;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const secoes = [
    { id: 'regras', titulo: 'Regras', icone: 'solar:settings-bold-duotone' },
    {
      id: 'consentimentos',
      titulo: 'Consentimentos',
      icone: 'solar:users-group-rounded-bold-duotone',
    },
    { id: 'envios', titulo: 'Envios', icone: 'solar:chat-round-dots-bold-duotone' },
  ];
  const aba =
    secoes.find((s) => s.id === params.get('aba'))?.id ?? (aluno ? 'consentimentos' : 'regras');
  const canal = useSWR([contexto, baseAutomacao(academia)], ([, path]) =>
    request<Api['CanalWhatsApp']>(path)
  );
  return (
    <Stack spacing={2.5}>
      <Tabs
        aria-label="Automações"
        value={aba}
        onChange={(_, valor: string) => {
          const proxima = new URLSearchParams(params.toString());
          proxima.set('aba', valor);
          router.replace('/atendimento/automacao/?' + proxima.toString(), { scroll: false });
        }}
        sx={{
          borderBottom: 1,
          borderColor: 'divider',
          '& .MuiTab-root': { minWidth: 0 },
          '& .MuiTab-root svg': { display: { xs: 'none', sm: 'inline-flex' } },
        }}
      >
        {secoes.map((s) => (
          <Tab
            key={s.id}
            value={s.id}
            id={'aba-' + s.id}
            aria-controls={'painel-' + s.id}
            label={s.titulo}
            icon={<Iconify icon={s.icone} />}
            iconPosition="start"
          />
        ))}
      </Tabs>
      <Box
        role="tabpanel"
        id="painel-regras"
        aria-labelledby="aba-regras"
        hidden={aba !== 'regras'}
      >
        <Stack spacing={2}>
          {canal.error ? (
            <Alert
              severity="error"
              action={<Button onClick={() => void canal.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(canal.error)}
            </Alert>
          ) : !canal.data ? (
            <Typography>Consultando canal...</Typography>
          ) : (
            <>
              <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                <Label
                  color={canal.data.conectado ? 'success' : 'warning'}
                  startIcon={
                    <Iconify
                      icon={canal.data.conectado ? 'eva:checkmark-fill' : 'solar:close-circle-bold'}
                      width={16}
                    />
                  }
                >
                  {canal.data.conectado ? 'Conectado' : 'Desconectado'}
                </Label>
                <Typography variant="body2" color="text.secondary">
                  {canal.data.provedor === 'oficial'
                    ? 'Cloud API oficial'
                    : canal.data.provedor === 'evolution'
                      ? 'Evolution'
                      : 'WhatsApp'}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ ml: 'auto' }}>
                  {fuso}
                </Typography>
              </Stack>
              <RegrasAutomacao
                academia={academia}
                oficial={canal.data.provedor === 'oficial'}
                contexto={contexto}
              />
            </>
          )}
        </Stack>
      </Box>
      <Box
        role="tabpanel"
        id="painel-consentimentos"
        aria-labelledby="aba-consentimentos"
        hidden={aba !== 'consentimentos'}
      >
        <Consentimentos
          key={aluno ?? 'lista'}
          academia={academia}
          contexto={contexto}
          aluno={aluno}
          fuso={fuso}
        />
      </Box>
      <Box
        role="tabpanel"
        id="painel-envios"
        aria-labelledby="aba-envios"
        hidden={aba !== 'envios'}
      >
        <Historico academia={academia} contexto={contexto} fuso={fuso} />
      </Box>
    </Stack>
  );
}

function Consentimentos({
  academia,
  contexto,
  aluno,
  fuso,
}: {
  academia: number;
  contexto: string;
  aluno: number | null;
  fuso: string;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState('');
  const [pagina, setPagina] = useState(0);
  const lista = useSWR(!aluno ? [contexto, 'alunos', busca, pagina] : null, () =>
    consultarAlunos(academia, busca, pagina)
  );
  if (aluno)
    return (
      <Stack spacing={2}>
        <Button
          sx={{ alignSelf: 'flex-start' }}
          startIcon={<Iconify icon="solar:alt-arrow-left-linear" />}
          onClick={() => router.push('/atendimento/automacao/?aba=consentimentos')}
        >
          Alunos
        </Button>
        <Consentimento
          key={aluno}
          academia={academia}
          contexto={contexto}
          aluno={aluno}
          fuso={fuso}
        />
      </Stack>
    );
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <TextField
            label="Buscar aluno pelo nome"
            fullWidth
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(0);
            }}
          />
          {lista.error ? (
            <Alert
              severity="error"
              action={<Button onClick={() => void lista.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(lista.error)}
            </Alert>
          ) : !lista.data ? (
            <Typography>Consultando alunos...</Typography>
          ) : (
            <>
              {!lista.data.items.length && <Typography>Nenhum aluno encontrado.</Typography>}
              {lista.data.items.map((a) => (
                <Button
                  key={a.id}
                  sx={{
                    justifyContent: 'space-between',
                    px: 1.5,
                    py: 1.25,
                    textAlign: 'left',
                    gap: 1,
                    overflowWrap: 'anywhere',
                    borderBottom: 1,
                    borderColor: 'divider',
                  }}
                  endIcon={<Iconify icon="solar:alt-arrow-right-linear" />}
                  onClick={() => router.push('/atendimento/automacao/?alunoId=' + a.id)}
                >
                  <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
                    <Iconify
                      icon="solar:user-id-bold-duotone"
                      sx={{ color: 'primary.main' }}
                      width={25}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="subtitle2">{a.nome}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {formatarTelefone(a.telefone)}
                      </Typography>
                    </Box>
                  </Stack>
                </Button>
              ))}
              <Stack
                direction="row"
                spacing={1}
                sx={{ display: pagina || lista.data.total > 20 ? 'flex' : 'none' }}
              >
                <Button disabled={!pagina} onClick={() => setPagina((p) => p - 1)}>
                  Anterior
                </Button>
                <Button
                  disabled={(pagina + 1) * 20 >= lista.data.total}
                  onClick={() => setPagina((p) => p + 1)}
                >
                  Próxima
                </Button>
              </Stack>
            </>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

const canais = ['presencial', 'site', 'aplicativo', 'whatsapp', 'outro'] as const;

function Consentimento({
  academia,
  contexto,
  aluno,
  fuso,
}: {
  academia: number;
  contexto: string;
  aluno: number;
  fuso: string;
}) {
  const dados = useSWR([contexto, 'consentimento', aluno], () =>
    consultarConsentimento(academia, aluno)
  );
  const cadastro = useSWR([contexto, 'aluno', aluno], () =>
    request<Api['Aluno']>(academyPath(academia, '/alunos/' + aluno))
  );
  if (dados.error || cadastro.error)
    return (
      <Alert
        severity="error"
        action={
          <Button
            onClick={() => {
              void dados.mutate();
              void cadastro.mutate();
            }}
          >
            Tentar novamente
          </Button>
        }
      >
        Não foi possível consultar o aluno.
      </Alert>
    );
  if (!dados.data || !cadastro.data) return <Typography>Consultando consentimento...</Typography>;
  return (
    <FormularioConsentimento
      key={chaveConsentimento(aluno, cadastro.data.telefone)}
      academia={academia}
      aluno={aluno}
      cadastro={cadastro.data}
      consentimento={dados.data}
      fuso={fuso}
      atualizar={async () => {
        await dados.mutate();
      }}
    />
  );
}

function FormularioConsentimento({
  academia,
  aluno,
  cadastro,
  consentimento: c,
  fuso,
  atualizar,
}: {
  academia: number;
  aluno: number;
  cadastro: Api['Aluno'];
  consentimento: Api['ConsentimentoWhatsApp'];
  fuso: string;
  atualizar: () => Promise<void>;
}) {
  const [escolha, setEscolha] = useState<EscolhaConsentimento>('');
  const [canal, setCanal] = useState<Api['EntradaConsentimentoWhatsApp']['canal']>('presencial');
  const [telefone, setTelefone] = useState('');
  const [prova, setProva] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const atual = telefoneAluno(cadastro.telefone);
  const autorizado = escolha === 'autorizar';
  const valido = podeRevisarConsentimento(escolha, telefone, atual, prova, ocupado);
  function editar() {
    setSucesso('');
    setErro('');
  }
  async function salvar() {
    if (!confirmar || !valido) return;
    setOcupado(true);
    setErro('');
    setSucesso('');
    try {
      await salvarConsentimento(academia, aluno, {
        autorizado,
        canal,
        telefone,
        comprovante: prova.trim(),
      });
      setProva('');
      setTelefone('');
      setEscolha('');
      setCanal('presencial');
      setConfirmar(false);
      setSucesso('Registro atualizado.');
      await atualizar();
    } catch (e) {
      setErro(errorMessage(e));
      setConfirmar(false);
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Box sx={{ flex: 1, minWidth: 140, overflowWrap: 'anywhere' }}>
              <Typography component="h2" variant="h6">
                {cadastro.nome}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatarTelefone(cadastro.telefone)}
              </Typography>
            </Box>
            <Label color={c.autorizado ? 'success' : 'warning'}>
              {c.autorizado ? 'Autorizado' : 'Envio bloqueado'}
            </Label>
            <Button
              component={RouterLink}
              href={'/atendimento/?alunoId=' + aluno}
              startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
            >
              Conversar
            </Button>
          </Stack>
          {(c.telefone || c.canal || c.comprovante || c.registradoEm) && (
            <Box
              component="details"
              sx={{
                typography: 'body2',
                overflowWrap: 'anywhere',
                '& summary': { cursor: 'pointer', typography: 'subtitle2' },
              }}
            >
              <summary>
                Último registro{c.registradoEm && ' · ' + dataNoFuso(c.registradoEm, fuso)}
              </summary>
              <Typography variant="body2" sx={{ mt: 1 }}>
                Telefone · {c.telefone ? formatarTelefone(c.telefone) : 'Nenhum'}
              </Typography>
              <Typography variant="body2">Canal · {c.canal ?? 'Não informado'}</Typography>
              <Typography variant="body2">
                Comprovante · {c.comprovante ?? 'Não informado'}
              </Typography>
            </Box>
          )}
          <Divider sx={{ borderStyle: 'dashed' }} />
          <TextField
            select
            fullWidth
            label="Ação de consentimento"
            value={escolha}
            disabled={ocupado}
            onChange={(e) => {
              const valor = e.target.value;
              if (valor === '' || valor === 'autorizar' || valor === 'revogar') {
                setEscolha(valor);
                editar();
              }
            }}
          >
            <MenuItem value="">Selecione uma ação</MenuItem>
            <MenuItem value="autorizar">Registrar nova autorização</MenuItem>
            <MenuItem value="revogar">Revogar consentimento</MenuItem>
          </TextField>
          {!!escolha && (
            <>
              {autorizado && (
                <Alert severity="warning">
                  A autorização pode reativar envios bloqueados. Confirme com o aluno.
                </Alert>
              )}
              <CampoBR
                tipo="telefone"
                fullWidth
                label="Confirme o telefone com DDI"
                helperText="Ex. +5511999999999"
                value={telefone}
                disabled={ocupado}
                onChange={(valor) => {
                  setTelefone(valor);
                  editar();
                }}
              />
              <TextField
                select
                fullWidth
                label="Canal do registro"
                value={canal}
                disabled={ocupado}
                onChange={(e) => {
                  const valor = canais.find((v) => v === e.target.value);
                  if (valor) {
                    setCanal(valor);
                    editar();
                  }
                }}
              >
                {canais.map((v) => (
                  <MenuItem key={v} value={v}>
                    {v}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                label={
                  escolha === 'revogar'
                    ? 'Justificativa da revogação'
                    : 'Comprovante da autorização'
                }
                disabled={ocupado || !escolha}
                value={prova}
                slotProps={{ htmlInput: { maxLength: autorizado ? 500 : 490 } }}
                onChange={(e) => {
                  setProva(e.target.value);
                  editar();
                }}
              />
            </>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
          {sucesso && <Alert severity="success">{sucesso}</Alert>}
          {!!escolha && (
            <Button
              variant="contained"
              sx={{ alignSelf: 'flex-end' }}
              disabled={!valido}
              onClick={() => setConfirmar(true)}
            >
              Revisar registro
            </Button>
          )}
          <Dialog open={confirmar} onClose={() => !ocupado && setConfirmar(false)}>
            <DialogTitle>
              {autorizado ? 'Confirmar nova autorização?' : 'Confirmar revogação?'}
            </DialogTitle>
            <DialogContent>
              {cadastro.nome} · {formatarTelefone(telefone)}.{' '}
              {autorizado
                ? 'O aluno autorizou explicitamente? Isso pode reativar envios bloqueados.'
                : 'Revogar o consentimento com a justificativa informada?'}
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setConfirmar(false)}>
                Cancelar
              </Button>
              <Button
                variant="contained"
                color="primary"
                disabled={ocupado}
                onClick={() => void salvar()}
              >
                Confirmar
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </CardContent>
    </Card>
  );
}

function telefoneAluno(valor: string) {
  if (/[^+\d ()\-.]/.test(valor)) return '';
  const numeros = valor.replace(/\D/g, '');
  return (
    '+' + (!valor.trim().startsWith('+') && [10, 11].includes(numeros.length) ? '55' : '') + numeros
  );
}

function Historico({
  academia,
  contexto,
  fuso,
}: {
  academia: number;
  contexto: string;
  fuso: string;
}) {
  const [pagina, setPagina] = useState(0);
  const [filtro, setFiltro] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState('');
  const [erro, setErro] = useState('');
  const historico = useSWR([contexto, 'envios', pagina], () =>
    request<Api['PaginaEnviosAutomacaoWhatsApp']>(
      baseAutomacao(academia) + '/automacao/envios?pageSize=20&page=' + pagina
    )
  );
  const previa = useSWR(
    confirmar ? [contexto, 'previa-rodada'] : null,
    () => request<Api['PreviaAutomacao']>(baseAutomacao(academia) + '/automacao/previa'),
    { dedupingInterval: 0, shouldRetryOnError: false }
  );
  async function executar() {
    if (!podeExecutar(confirmar, ocupado)) return;
    setOcupado(true);
    setErro('');
    setAviso('');
    try {
      const r = await request<Api['ResultadoAutomacaoWhatsApp']>(
        baseAutomacao(academia) + '/automacao/executar',
        { method: 'POST' }
      );
      setAviso('Processados · ' + r.processados);
    } catch (e) {
      setErro(errorMessage(e) + ' Confira o histórico antes de executar outra rodada.');
    } finally {
      setOcupado(false);
      setConfirmar(false);
      await historico.mutate();
    }
  }
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
          >
            <Typography component="h2" variant="h6">
              Histórico
            </Typography>
            <Button
              startIcon={<Iconify icon="mingcute:refresh-1-line" />}
              onClick={() => void historico.mutate()}
            >
              Atualizar
            </Button>
          </Stack>
          <TextField
            select
            fullWidth
            label="Estado nesta página"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
          >
            {['', 'pendente', 'enviada', 'falha', 'incerta', 'cancelada'].map((v) => (
              <MenuItem key={v} value={v}>
                {v || 'Todos'}
              </MenuItem>
            ))}
          </TextField>
          {historico.error ? (
            <Alert
              severity="error"
              action={<Button onClick={() => void historico.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(historico.error)}
            </Alert>
          ) : !historico.data ? (
            <Typography>Consultando histórico...</Typography>
          ) : (
            <>
              {historico.data.items
                .filter((e) => !filtro || e.situacao === filtro)
                .map((e) => (
                  <Stack
                    key={e.id}
                    spacing={0.5}
                    sx={{ borderBottom: 1, borderColor: 'divider', pb: 2 }}
                  >
                    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
                      <Typography variant="subtitle2">
                        Aluno {e.alunoId} · {nomes[e.motivo]}
                      </Typography>
                      <Label
                        color={
                          e.situacao === 'enviada'
                            ? 'success'
                            : e.situacao === 'falha'
                              ? 'error'
                              : e.situacao === 'incerta'
                                ? 'warning'
                                : 'default'
                        }
                      >
                        {descricaoEnvio(e.situacao)}
                      </Label>
                    </Stack>
                    <Typography variant="caption" color="text.secondary">
                      {dataNoFuso(e.criadoEm, fuso)}
                    </Typography>
                  </Stack>
                ))}
              {!historico.data.items.some((e) => !filtro || e.situacao === filtro) && (
                <Typography>Nenhum envio nesta página.</Typography>
              )}
              <Stack
                direction="row"
                spacing={1}
                useFlexGap
                sx={{
                  flexWrap: 'wrap',
                  display: pagina || historico.data.total > 20 ? 'flex' : 'none',
                }}
              >
                <Button disabled={!pagina} onClick={() => setPagina((p) => p - 1)}>
                  Anterior
                </Button>
                <Button
                  disabled={(pagina + 1) * 20 >= historico.data.total}
                  onClick={() => setPagina((p) => p + 1)}
                >
                  Próxima
                </Button>
              </Stack>
            </>
          )}
          <Divider sx={{ borderStyle: 'dashed' }} />
          {historico.data?.items.some((e) => e.situacao === 'incerta') && (
            <Typography variant="body2" color="text.secondary">
              Confira envios incertos no WhatsApp. A tela não repete o envio.
            </Typography>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
          {aviso && <Alert severity="info">{aviso}</Alert>}
          <Button
            variant="outlined"
            color="warning"
            sx={{ alignSelf: 'flex-start' }}
            disabled={ocupado}
            onClick={() => setConfirmar(true)}
          >
            Executar rodada manual
          </Button>
          <Dialog open={confirmar} onClose={() => !ocupado && setConfirmar(false)}>
            <DialogTitle>Confirmar envio real?</DialogTitle>
            <DialogContent>
              <Stack spacing={2}>
                <Typography>
                  Prévia sem envio. Considera horário, regras, canal e consentimento.
                </Typography>
                {previa.error ? (
                  <Alert
                    severity="error"
                    action={<Button onClick={() => void previa.mutate()}>Tentar novamente</Button>}
                  >
                    Não foi possível conferir a lista.
                  </Alert>
                ) : !previa.data || previa.isValidating ? (
                  <Typography role="status">Conferindo contatos…</Typography>
                ) : (
                  <Stack spacing={1} sx={{ bgcolor: 'action.hover', p: 2, borderRadius: 1.5 }}>
                    <Typography variant="subtitle2">Mensagens elegíveis agora</Typography>
                    <Typography variant="body2">Inatividade · {previa.data.inatividade}</Typography>
                    <Typography variant="body2">Vencimento · {previa.data.vencimento}</Typography>
                    <Typography variant="body2">Atraso · {previa.data.atraso}</Typography>
                  </Stack>
                )}
                <Alert severity="warning">
                  Confirmar pode enviar mensagens reais. Até 25 itens serão revalidados e
                  processados, incluindo a fila.
                </Alert>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setConfirmar(false)}>
                Cancelar
              </Button>
              <Button
                variant="contained"
                color="warning"
                disabled={ocupado || !!previa.error || previa.isValidating || !previa.data}
                onClick={() => void executar()}
              >
                Confirmar rodada
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </CardContent>
    </Card>
  );
}
