'use client';

import type { Api } from 'src/lib/treinopp';

import dynamic from 'next/dynamic';
import { useRef, useState } from 'react';
import useSWR, { useSWRConfig } from 'swr';
import { useSearchParams } from 'next/navigation';

import {
  Box,
  Tab,
  Card,
  Tabs,
  Alert,
  Stack,
  Button,
  Dialog,
  TextField,
  Typography,
  Pagination,
  CardContent,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';
import { useEspacoAtual } from 'src/features/academias/use-espaco-atual';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { CampoData } from 'src/components/campos-br/campo-data';
import { normalizarReais } from 'src/components/campos-br/reais';
import { CampoReais } from 'src/components/campos-br/campo-reais';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { mensagemFinanceira } from '../financeiro/erros';
import { ControleFinanceiroAcademia } from '../financeiro/controle-academia';
import { dataCivilNoFuso, formatarDataCivil } from '../gym-plans/financeiro-regras';
import { criarDespesa, consultarCaixa, cancelarDespesa, consultarDespesas } from './caixa-dados';
import {
  moeda,
  consultaMes,
  dadosDespesa,
  tamanhoPagina,
  centavosDeTexto,
  TentativaDespesa,
} from './caixa-regras';

const FiscalView = dynamic(() => import('./fiscal-view').then((mod) => mod.FiscalView), {
  loading: () => <CircularProgress size={24} aria-label="Carregando" />,
});

const colunasDespesas =
  'minmax(0, 2fr) minmax(90px, 1fr) minmax(90px, 1fr) minmax(90px, 1fr) minmax(120px, 1fr)';

export function CaixaView() {
  const { account, selection } = useAuthContext();
  const conta = String(account?.id ?? '');
  const academia = String(selection?.academyId ?? '');
  const papel = selection?.role;
  const permitido = !!account && !!selection && papel === 'OWNER';
  const { data, error, isLoading, mutate } = useEspacoAtual(permitido);
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading="Financeiro"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Financeiro' }]}
        sx={{ mb: 3 }}
      />
      {!permitido && (
        <Alert severity="warning">O caixa está disponível para administradores da academia.</Alert>
      )}
      {permitido && isLoading && <CircularProgress />}
      {permitido && error && (
        <Alert severity="error" action={<Button onClick={() => mutate()}>Tentar novamente</Button>}>
          {mensagemFinanceira(error)}
        </Alert>
      )}
      {permitido && data && (
        <CaixaAcademia
          key={[conta, academia, papel].join(':')}
          conta={conta}
          academia={academia}
          papel={papel!}
          fuso={data.fuso}
        />
      )}
    </DashboardContent>
  );
}

function CaixaAcademia({
  conta,
  academia,
  papel,
  fuso,
}: {
  conta: string;
  academia: string;
  papel: string;
  fuso: string;
}) {
  const hoje = dataCivilNoFuso(new Date(), fuso);
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const busca = useSearchParams();
  const aba = busca.get('aba') === 'fiscal' ? 'fiscal' : 'caixa';
  function setAba(nova: 'caixa' | 'fiscal') {
    const url = new URL(window.location.href);
    if (nova === 'fiscal') url.searchParams.set('aba', 'fiscal');
    else url.searchParams.delete('aba');
    window.history.replaceState(null, '', url);
  }
  return (
    <Stack spacing={3}>
      <Box>
        <Tabs
          value={aba}
          onChange={(_, v: 'caixa' | 'fiscal') => setAba(v)}
          aria-label="Áreas financeiras"
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            borderBottom: 1,
            borderColor: 'divider',
            px: { xs: 2, sm: 3 },
            '& .MuiTabs-list': { gap: { xs: '20px', sm: '28px' } },
            '& .MuiTab-root': {
              minHeight: 48,
              textTransform: 'none',
              fontWeight: 600,
              px: 0,
              gap: 1,
            },
            '& .MuiTab-iconWrapper': { m: 0 },
            '& .MuiTab-root.Mui-selected, & .MuiTabs-indicator': { color: '#1c5ebe' },
            '[data-color-scheme="dark"] & .MuiTab-root.Mui-selected, [data-color-scheme="dark"] & .MuiTabs-indicator':
              { color: '#78adff' },
            '& .MuiTabs-indicator': { height: 3, borderRadius: 2, bgcolor: 'currentColor' },
          }}
        >
          <Tab
            value="caixa"
            id="financeiro-tab-caixa"
            aria-controls="financeiro-painel-caixa"
            label="Caixa"
            icon={<Iconify aria-hidden icon="solar:dollar-minimalistic-bold" width={18} />}
            iconPosition="start"
          />
          <Tab
            value="fiscal"
            id="financeiro-tab-fiscal"
            aria-controls="financeiro-painel-fiscal"
            label="Fiscal"
            icon={<Iconify aria-hidden icon="solar:document-text-bold-duotone" width={18} />}
            iconPosition="start"
          />
        </Tabs>
      </Box>
      <Stack
        spacing={3}
        role="tabpanel"
        id="financeiro-painel-caixa"
        aria-labelledby="financeiro-tab-caixa"
        hidden={aba !== 'caixa'}
        sx={{ display: aba === 'caixa' ? 'flex' : 'none' }}
      >
        {aba === 'caixa' ? (
          <>
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', gap: 2 }}
            >
              <Typography variant="h5">Caixa da academia</Typography>
              <CampoData
                tipo="mes"
                label="Mês do caixa"
                value={mes}
                onChange={(valor) => {
                  try {
                    consultaMes(valor);
                    setMes(valor);
                  } catch {
                    /* Mantém o mês válido. */
                  }
                }}
                sx={{ width: { xs: '100%', sm: 240 } }}
              />
            </Stack>
            <MovimentosCaixa
              key={mes}
              conta={conta}
              academia={academia}
              papel={papel}
              mes={mes}
              hoje={hoje}
            />
            <ControleFinanceiroAcademia />
            <Card>
              <CardContent>
                <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
                  <Typography variant="h6">Pagamentos por aluno</Typography>
                  <Typography variant="body2" color="text.secondary">
                    Abra o cadastro do aluno e selecione a aba Mensalidades para consultar cobranças
                    e pagamentos.
                  </Typography>
                  <Button component={RouterLink} href="/aluno/list/" variant="outlined">
                    Consultar alunos
                  </Button>
                </Stack>
              </CardContent>
            </Card>
          </>
        ) : null}
      </Stack>
      <Stack
        role="tabpanel"
        id="financeiro-painel-fiscal"
        aria-labelledby="financeiro-tab-fiscal"
        hidden={aba !== 'fiscal'}
        sx={{ display: aba === 'fiscal' ? 'flex' : 'none' }}
      >
        {aba === 'fiscal' && <FiscalView conta={conta} academia={academia} papel={papel} />}
      </Stack>
    </Stack>
  );
}

function MovimentosCaixa({
  conta,
  academia,
  papel,
  mes,
  hoje,
}: {
  conta: string;
  academia: string;
  papel: string;
  mes: string;
  hoje: string;
}) {
  const { mutate: invalidar } = useSWRConfig();
  const [pagina, setPagina] = useState(0);
  const [nova, setNova] = useState(false);
  const [cancelar, setCancelar] = useState<Api['Despesa'] | null>(null);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [avisoAtualizacao, setAvisoAtualizacao] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const resumo = useSWR(['caixa-resumo', conta, academia, papel, mes], () =>
    consultarCaixa(academia, mes)
  );
  const despesas = useSWR(['caixa-despesas', conta, academia, papel, mes, pagina], () =>
    consultarDespesas(academia, mes, pagina)
  );
  async function atualizar() {
    try {
      await invalidar(
        (k) =>
          Array.isArray(k) &&
          (k[0] === 'caixa-resumo' || k[0] === 'caixa-despesas') &&
          k[1] === conta &&
          k[2] === academia &&
          k[3] === papel &&
          k[4] === mes
      );
      setAvisoAtualizacao('');
    } catch (e) {
      setAvisoAtualizacao('Não foi possível atualizar o caixa. ' + mensagemFinanceira(e));
    }
  }
  async function excluir() {
    if (!cancelar || trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      await cancelarDespesa(academia, cancelar.id);
      setCancelar(null);
      setMensagem('Despesa cancelada.');
      await atualizar();
    } catch (e) {
      setErro(mensagemFinanceira(e));
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  const dados = resumo.data;
  const totais = dados
    ? ([
        ['Recebimentos', dados.recebimentosCentavos],
        ['Estornos', dados.estornosCentavos],
        ['Despesas', dados.despesasCentavos],
        ['A receber', dados.aReceberCentavos],
        ['Vencidos', dados.vencidosCentavos],
      ] as const)
    : [];
  return (
    <>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="h6">Resumo mensal</Typography>
            {resumo.isLoading && <CircularProgress size={24} />}
            {resumo.error && (
              <Alert
                severity="error"
                action={<Button onClick={() => resumo.mutate()}>Repetir</Button>}
              >
                {mensagemFinanceira(resumo.error)}
              </Alert>
            )}
            {dados && (
              <Box
                sx={{
                  p: { xs: 2, sm: 3 },
                  borderRadius: 2,
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                }}
              >
                <Typography variant="subtitle2">Saldo líquido</Typography>
                <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>
                  {moeda(dados.saldoLiquidoCentavos)}
                </Typography>
              </Box>
            )}
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: {
                  xs: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))',
                  sm: 'repeat(2, minmax(0, 1fr))',
                  lg: 'repeat(5, minmax(0, 1fr))',
                },
                gap: 2,
              }}
            >
              {totais.map(([titulo, valor]) => (
                <Box
                  key={titulo}
                  sx={{ p: 2, border: 1, borderColor: 'divider', borderRadius: 2, minWidth: 0 }}
                >
                  <Typography variant="body2" color="text.secondary">
                    {titulo}
                  </Typography>
                  <Typography variant="h6" sx={{ overflowWrap: 'anywhere' }}>
                    {moeda(valor)}
                  </Typography>
                </Box>
              ))}
            </Box>
            <Typography variant="caption" color="text.secondary">
              Recebimentos e estornos pela data do movimento. Pendências pelo vencimento no mês.
            </Typography>
          </Stack>
        </CardContent>
      </Card>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Stack
              direction="row"
              sx={{
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 1,
              }}
            >
              <Box>
                <Typography variant="h6">Movimentações de despesas</Typography>
                <Typography variant="body2" color="text.secondary">
                  Despesas do mês selecionado
                </Typography>
              </Box>
              <Button
                variant="contained"
                startIcon={<Iconify icon="solar:add-linear" />}
                onClick={() => {
                  setMensagem('');
                  setErro('');
                  setNova(true);
                }}
              >
                Nova despesa
              </Button>
            </Stack>
            {mensagem && <Alert severity="success">{mensagem}</Alert>}
            {avisoAtualizacao && <Alert severity="warning">{avisoAtualizacao}</Alert>}
            {erro && !cancelar && <Alert severity="error">{erro}</Alert>}
            {despesas.isLoading && <CircularProgress size={24} />}
            {despesas.error && (
              <Alert
                severity="error"
                action={<Button onClick={() => despesas.mutate()}>Repetir</Button>}
              >
                {mensagemFinanceira(despesas.error)}
              </Alert>
            )}
            {despesas.data?.items.length === 0 && (
              <EmptyContent
                filled
                title="Nenhuma despesa neste mês."
                description="As despesas registradas aparecerão aqui."
                sx={{ py: 3 }}
              />
            )}
            {!!despesas.data?.items.length && (
              <Box
                sx={{
                  display: { xs: 'none', lg: 'grid' },
                  gridTemplateColumns: colunasDespesas,
                  gap: 2,
                  px: 2,
                  py: 1,
                  bgcolor: 'action.hover',
                  borderRadius: 1,
                }}
              >
                {['Descrição e categoria', 'Data', 'Situação', 'Valor', 'Ação'].map((titulo) => (
                  <Typography key={titulo} variant="caption" color="text.secondary">
                    {titulo}
                  </Typography>
                ))}
              </Box>
            )}
            {despesas.data?.items.map((d) => (
              <Box
                key={d.id}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: colunasDespesas },
                  gap: { xs: 1, lg: 2 },
                  alignItems: 'center',
                  borderBottom: 1,
                  borderColor: 'divider',
                  px: { xs: 0, lg: 2 },
                  py: 1.5,
                  minWidth: 0,
                  overflowWrap: 'anywhere',
                }}
              >
                <Box>
                  <Typography variant="subtitle2">{d.descricao}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {d.categoria}
                  </Typography>
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {formatarDataCivil(d.data)}
                </Typography>
                <Box>
                  <Label color={d.canceladaEm ? 'default' : 'success'}>
                    {d.canceladaEm ? 'Cancelada' : 'Registrada'}
                  </Label>
                </Box>
                <Typography variant="subtitle2">{moeda(d.valorCentavos)}</Typography>
                <Box
                  sx={{
                    minWidth: 0,
                  }}
                >
                  {!d.canceladaEm && (
                    <Button
                      color="error"
                      size="small"
                      onClick={() => {
                        setErro('');
                        setMensagem('');
                        setCancelar(d);
                      }}
                    >
                      Cancelar despesa
                    </Button>
                  )}
                </Box>
              </Box>
            ))}
            {!!despesas.data && despesas.data.total > tamanhoPagina && (
              <Pagination
                aria-label="Páginas de despesas"
                size="small"
                page={pagina + 1}
                count={Math.ceil(despesas.data.total / tamanhoPagina)}
                onChange={(_, p) => setPagina(p - 1)}
              />
            )}
          </Stack>
        </CardContent>
      </Card>
      <DespesaDialog
        aberto={nova}
        academia={academia}
        mes={mes}
        hoje={hoje}
        fechar={() => setNova(false)}
        salvar={async () => {
          setNova(false);
          setMensagem('Despesa registrada.');
          setPagina(0);
          await atualizar();
        }}
      />
      <Dialog
        open={!!cancelar}
        onClose={() => !ocupado && setCancelar(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Cancelar despesa?</DialogTitle>
        <DialogContent>
          {erro && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {erro}
            </Alert>
          )}
          {cancelar && (
            <Typography variant="subtitle2" sx={{ overflowWrap: 'anywhere', mb: 1 }}>
              {cancelar.descricao} · {moeda(cancelar.valorCentavos)}
            </Typography>
          )}
          <Typography>O registro será preservado e deixará de compor o saldo.</Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupado} onClick={() => setCancelar(null)}>
            Voltar
          </Button>
          <Button disabled={ocupado} color="error" variant="contained" onClick={excluir}>
            Confirmar cancelamento
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function DespesaDialog({
  aberto,
  academia,
  mes,
  hoje,
  fechar,
  salvar,
}: {
  aberto: boolean;
  academia: string;
  mes: string;
  hoje: string;
  fechar: () => void;
  salvar: () => Promise<void>;
}) {
  const [data, setData] = useState(hoje.startsWith(mes) ? hoje : mes + '-01');
  const [categoria, setCategoria] = useState('');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [valorInvalido, setValorInvalido] = useState(false);
  const campoValor = useRef<HTMLInputElement>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const tentativa = useRef(new TentativaDespesa());
  async function confirmar() {
    if (trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      const valorNormalizado = normalizarReais(valor);
      try {
        centavosDeTexto(valorNormalizado);
      } catch {
        setValorInvalido(true);
        campoValor.current?.focus();
        return;
      }
      const dados = dadosDespesa(data, categoria, descricao, valorNormalizado);
      if (!dados.data.startsWith(mes + '-'))
        throw new Error('A data deve pertencer ao mês selecionado no caixa.');
      const chave = tentativa.current.chave(dados, () => crypto.randomUUID());
      await criarDespesa(academia, dados, chave);
      tentativa.current.concluir();
      setCategoria('');
      setDescricao('');
      setValor('');
      setValorInvalido(false);
      await salvar();
    } catch (e) {
      setErro(mensagemFinanceira(e));
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  return (
    <Dialog open={aberto} onClose={() => !ocupado && fechar()} fullWidth maxWidth="xs">
      <DialogTitle>Nova despesa</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            Informe os dados da despesa do mês selecionado.
          </Typography>
          {erro && <Alert severity="error">{erro}</Alert>}
          {valorInvalido && (
            <Alert severity="error">Informe um valor positivo com até duas casas decimais.</Alert>
          )}
          <CampoData
            label="Data"
            value={data}
            onChange={setData}
            helperText="Use uma data do mês selecionado."
          />
          <TextField
            label="Categoria"
            value={categoria}
            onChange={(e) => setCategoria(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 100 } }}
          />
          <TextField
            label="Descrição"
            value={descricao}
            onChange={(e) => setDescricao(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
          />
          <CampoReais
            label="Valor em reais"
            value={valor}
            inputRef={campoValor}
            error={valorInvalido}
            onChange={(texto) => {
              setValor(texto);
              setValorInvalido(false);
            }}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button disabled={ocupado} onClick={fechar}>
          Cancelar
        </Button>
        <Button variant="contained" disabled={ocupado} onClick={confirmar}>
          Registrar despesa
        </Button>
      </DialogActions>
    </Dialog>
  );
}
