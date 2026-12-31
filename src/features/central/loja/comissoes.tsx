'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useEffect } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  MenuItem,
  Checkbox,
  TextField,
  Typography,
  LinearProgress,
  FormControlLabel,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { Erro } from '../gestao/consulta';
import { PessoaLoja, nomePessoaLoja } from './pessoas';
import { VazioCentral, JanelaCentral, CabecalhoCentral } from '../layout';
import {
  dataLoja,
  moedaLoja,
  reaisDigitados,
  decimalCentavos,
  consultaComissoes,
  periodoLojaValido,
  percentualAtribuivel,
} from './regras';
import {
  GradeLoja,
  StatusLoja,
  paginaLoja,
  useAcaoLoja,
  useListaLoja,
  MensagemLoja,
  useEquipeLoja,
  PaginacaoLoja,
  ConfirmarLoja,
  useTreinadoresLoja,
} from './apoio';

import type { ContextoLoja } from './apoio';

export function ComissoesLoja({ ctx }: { ctx: ContextoLoja }) {
  const [janela, abrir] = useState<'config' | 'atribuir'>();
  const [filtrando, expandir] = useState(false);
  const [pVendedor, setPVendedor] = useState('');
  const [pTreinador, setPTreinador] = useState('');
  const [tipo, setTipo] = useState<'venda' | 'pagamento'>('pagamento');
  const [origem, setOrigem] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [treinador, setTreinador] = useState('');
  const [pessoaTipo, setPessoaTipo] = useState('');
  const [pessoaId, setPessoaId] = useState('');
  const [status, setStatus] = useState('');
  const [inicio, setInicio] = useState('');
  const [fim, setFim] = useState('');
  const [page, setPage] = useState(0);
  const [paginaOrigem, setPaginaOrigem] = useState(0);
  const [inicioInvalido, setInicioInvalido] = useState(false);
  const [fimInvalido, setFimInvalido] = useState(false);
  const [acerto, setAcerto] = useState<Api['ComissaoLoja']>();
  const acao = useAcaoLoja(ctx);
  const equipe = useEquipeLoja(ctx);
  const treinadores = useTreinadoresLoja(ctx);
  const config = useListaLoja<Api['ConfiguracaoComissoesLoja']>(ctx, '/comissoes/configuracao');
  const vendas = useListaLoja<Api['PaginaVendasLoja']>(
    ctx,
    janela === 'atribuir' && tipo === 'venda' ? '/vendas' + paginaLoja(paginaOrigem) : null
  );
  const pagamentos = useListaLoja<Api['PaginaRecebimentosComissionaveis']>(
    ctx,
    janela === 'atribuir' && tipo === 'pagamento'
      ? '/recebimentos-comissionaveis' + paginaLoja(paginaOrigem)
      : null
  );
  const intervaloValido = periodoLojaValido(inicio, fim, inicioInvalido, fimInvalido);
  const consulta = consultaComissoes({ page, pessoaTipo, pessoaId, status, inicio, fim });
  const comissoes = useListaLoja<Api['ListaComissoesLoja']>(
    ctx,
    intervaloValido ? '/comissoes?' + consulta : null
  );
  useEffect(() => {
    if (config.data && janela !== 'config') {
      setPVendedor(reaisDigitados(config.data.vendedorPontos));
      setPTreinador(reaisDigitados(config.data.treinadorPontos));
    }
  }, [config.data, janela]);
  const pv = decimalCentavos(pVendedor);
  const pt = decimalCentavos(pTreinador);
  const percentuaisValidos = pv !== null && pt !== null && pv + pt <= 10000;
  const venda = vendas.data?.items.find((v) => String(v.id) === origem);
  const atribuivel = percentualAtribuivel(vendedor, treinador, config.data);

  async function salvarConfig() {
    if (pv === null || pt === null || !percentuaisValidos) return;
    const ok = await acao.executar(
      '/comissoes/configuracao',
      { vendedorPontos: pv, treinadorPontos: pt },
      'PUT',
      false,
      'Percentuais salvos.'
    );
    if (ok) abrir(undefined);
  }
  async function atribuir() {
    if (!origem || !atribuivel || !disponivel || fonte.error || config.error) return;
    const ok = await acao.executar('/comissoes', {
      tipo,
      origemId: Number(origem),
      ...(vendedor ? { vendedorId: Number(vendedor) } : {}),
      ...(treinador ? { treinadorId: Number(treinador) } : {}),
    });
    if (ok) {
      abrir(undefined);
      setOrigem('');
      setVendedor('');
      setTreinador('');
      setPage(0);
    }
  }
  async function acertar() {
    if (!acerto) return;
    const ok = await acao.executar('/comissoes/' + acerto.id + '/acerto', { confirmado: true });
    if (ok) setAcerto(undefined);
  }
  function selecionarOrigem(id: string) {
    setOrigem(id);
    const v = vendas.data?.items.find((item) => String(item.id) === id);
    setVendedor(tipo === 'venda' && v && config.data?.vendedorPontos ? String(v.vendedorId) : '');
    setTreinador(
      tipo === 'venda' && v?.treinadorId && config.data?.treinadorPontos
        ? String(v.treinadorId)
        : ''
    );
  }
  const configurado = config.data && !!(config.data.vendedorPontos || config.data.treinadorPontos);
  const taxasAlteradas =
    !!config.data && (pv !== config.data.vendedorPontos || pt !== config.data.treinadorPontos);
  const escolherTaxas = () => {
    acao.limpar();
    abrir('config');
  };
  const filtroAtivo = !!(inicio || fim || status || pessoaTipo || inicioInvalido || fimInvalido);
  const fonte = tipo === 'venda' ? vendas : pagamentos;
  const disponivel =
    tipo === 'venda'
      ? venda && !venda.estornadaEm
      : pagamentos.data?.items.some((p) => String(p.id) === origem);
  const opcoes =
    tipo === 'venda'
      ? vendas.data?.items.some((v) => !v.estornadaEm)
      : pagamentos.data?.items.length;
  const nome = (p: Api['ComissaoLoja'] | Api['TotalComissaoLoja']) =>
    nomePessoaLoja(equipe.data ?? [], p.pessoaTipo, p.pessoaId, treinadores.data ?? []);
  const lista = intervaloValido && !comissoes.error ? comissoes.data : undefined;
  return (
    <Stack spacing={2.5}>
      {!janela && !acerto && <MensagemLoja acao={acao} />}
      <CabecalhoCentral
        titulo="Comissões"
        detalhe={
          config.data &&
          'Vendedor ' +
            reaisDigitados(config.data.vendedorPontos) +
            '% · Treinador ' +
            reaisDigitados(config.data.treinadorPontos) +
            '%'
        }
      >
        {config.data && !config.error && (
          <>
            <Button
              startIcon={<Iconify icon="solar:settings-bold-duotone" />}
              color={configurado ? 'inherit' : 'primary'}
              variant={configurado ? 'outlined' : 'contained'}
              onClick={escolherTaxas}
            >
              {configurado ? 'Percentuais' : 'Configurar percentuais'}
            </Button>
            {configurado && (
              <Button
                color="primary"
                variant="contained"
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => {
                  acao.limpar();
                  setOrigem('');
                  setTreinador('');
                  setVendedor('');
                  setPaginaOrigem(0);
                  abrir('atribuir');
                }}
              >
                Atribuir comissão
              </Button>
            )}
          </>
        )}
      </CabecalhoCentral>
      {config.error && <Erro erro={config.error} repetir={config.mutate} />}
      {janela === 'config' && (
        <JanelaCentral
          titulo="Percentuais de comissão"
          icone="solar:settings-bold-duotone"
          ocupado={acao.ocupado}
          alterado={taxasAlteradas}
          fechar={() => abrir(undefined)}
          acao={
            <Button
              variant="contained"
              color="primary"
              loading={acao.ocupado}
              disabled={!percentuaisValidos || !taxasAlteradas}
              onClick={salvarConfig}
            >
              Salvar percentuais
            </Button>
          }
        >
          <GradeLoja>
            <TextField
              label="Vendedor (%)"
              value={pVendedor}
              onChange={(e) => setPVendedor(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
            <TextField
              label="Treinador (%)"
              value={pTreinador}
              onChange={(e) => setPTreinador(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'decimal' } }}
            />
          </GradeLoja>
          {pv !== null && pt !== null && pv + pt > 10000 && (
            <Alert severity="warning">A soma não pode superar 100%.</Alert>
          )}
          {((pVendedor !== '' && pv === null) || (pTreinador !== '' && pt === null)) && (
            <Alert severity="warning">
              Informe percentuais de 0 a 100 com até duas casas decimais.
            </Alert>
          )}
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </JanelaCentral>
      )}
      {janela === 'atribuir' && (
        <JanelaCentral
          titulo="Atribuir comissão"
          icone="solar:dollar-minimalistic-bold"
          ocupado={acao.ocupado}
          alterado={!!origem || !!treinador || !!vendedor}
          fechar={() => abrir(undefined)}
          acao={
            <Button
              variant="contained"
              color="primary"
              loading={acao.ocupado}
              disabled={!disponivel || !atribuivel || !!fonte.error || !!config.error}
              onClick={atribuir}
            >
              Atribuir comissão
            </Button>
          }
        >
          <GradeLoja>
            <TextField
              select
              label="Origem"
              value={tipo}
              onChange={(e) => {
                setTipo(e.target.value as 'venda' | 'pagamento');
                setOrigem('');
                setPaginaOrigem(0);
                setVendedor('');
                setTreinador('');
              }}
            >
              <MenuItem value="pagamento">Mensalidade paga</MenuItem>
              <MenuItem value="venda">Venda de produto</MenuItem>
            </TextField>

            <TextField
              select
              label="Recebimento"
              disabled={!opcoes}
              value={origem}
              onChange={(e) => selecionarOrigem(e.target.value)}
            >
              <MenuItem value="">Selecione</MenuItem>
              {tipo === 'venda'
                ? vendas.data?.items
                    ?.filter((v) => !v.estornadaEm)
                    .map((v) => (
                      <MenuItem key={v.id} value={String(v.id)}>
                        {v.produtoNome} · #{v.id} · {moedaLoja(v.valorCentavos)} ·{' '}
                        {dataLoja(v.realizadaEm, ctx.fuso)}
                      </MenuItem>
                    ))
                : pagamentos.data?.items.map((p) => (
                    <MenuItem key={p.id} value={String(p.id)}>
                      Pagamento #{p.id} · {moedaLoja(p.valorCentavos)} ·{' '}
                      {dataLoja(p.pagoEm, ctx.fuso)}
                    </MenuItem>
                  ))}
            </TextField>
          </GradeLoja>
          {fonte.error ? (
            <Erro erro={fonte.error} repetir={fonte.mutate} />
          ) : !fonte.data ? (
            <LinearProgress aria-label="Buscando recebimentos" />
          ) : !opcoes ? (
            <Typography variant="body2">Nenhum recebimento disponível nesta página.</Typography>
          ) : null}
          <PaginacaoLoja
            page={paginaOrigem}
            total={(tipo === 'venda' ? vendas.data?.total : pagamentos.data?.total) ?? 0}
            mudar={(p) => {
              setPaginaOrigem(p);
              setOrigem('');
              setVendedor('');
              setTreinador('');
            }}
          />
          {equipe.error && <Alert severity="error">Não foi possível carregar a equipe.</Alert>}
          {tipo === 'venda' && venda ? (
            <Stack>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={!!vendedor}
                    disabled={!config.data?.vendedorPontos}
                    onChange={(e) => setVendedor(e.target.checked ? String(venda.vendedorId) : '')}
                  />
                }
                label={
                  'Vendedor · ' +
                  nomePessoaLoja(
                    equipe.data ?? [],
                    'vendedor',
                    venda.vendedorId,
                    treinadores.data ?? []
                  )
                }
              />
              {venda.treinadorId && (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={!!treinador}
                      disabled={!config.data?.treinadorPontos}
                      onChange={(e) =>
                        setTreinador(e.target.checked ? String(venda.treinadorId) : '')
                      }
                    />
                  }
                  label={
                    'Treinador · ' +
                    nomePessoaLoja(
                      equipe.data ?? [],
                      'treinador',
                      venda.treinadorId,
                      treinadores.data ?? []
                    )
                  }
                />
              )}
            </Stack>
          ) : tipo === 'pagamento' ? (
            <>
              <PessoaLoja
                equipe={equipe.data ?? []}
                treinadores={treinadores.data ?? []}
                tipo="vendedor"
                valor={vendedor}
                mudar={setVendedor}
                opcional
              />
              <PessoaLoja
                equipe={equipe.data ?? []}
                treinadores={treinadores.data ?? []}
                tipo="treinador"
                valor={treinador}
                mudar={setTreinador}
                opcional
              />
            </>
          ) : null}
          {treinadores.error && (
            <Alert severity="error">Não foi possível carregar os treinadores.</Alert>
          )}
          {((!!vendedor && !config.data?.vendedorPontos) ||
            (!!treinador && !config.data?.treinadorPontos)) && (
            <Alert severity="warning">
              Configure um percentual maior que zero para cada pessoa selecionada.
            </Alert>
          )}
          {config.data && !config.data.vendedorPontos && !config.data.treinadorPontos && (
            <Alert severity="info">Configure os percentuais antes de atribuir uma comissão.</Alert>
          )}
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </JanelaCentral>
      )}
      <Card>
        <Stack sx={{ p: 2.5, gap: 2 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography component="h3" variant="subtitle1" sx={{ mr: 'auto' }}>
              Lançamentos{lista ? ' (' + lista.total + ')' : ''}
            </Typography>
            {filtroAtivo && (
              <Button
                color="inherit"
                onClick={() => {
                  setInicio('');
                  setFim('');
                  setFimInvalido(false);
                  setInicioInvalido(false);
                  setPessoaTipo('');
                  setPessoaId('');
                  setStatus('');
                  setPage(0);
                  expandir(false);
                }}
              >
                Limpar
              </Button>
            )}
            <Button
              aria-expanded={filtrando || !intervaloValido}
              color={filtroAtivo ? 'primary' : 'inherit'}
              variant={filtroAtivo ? 'soft' : 'outlined'}
              startIcon={<Iconify icon="mingcute:filter-line" />}
              onClick={() => expandir(!filtrando)}
            >
              Filtros{filtroAtivo ? ' ativos' : ''}
            </Button>
          </Stack>
          {(filtrando || !intervaloValido) && (
            <Box
              sx={{
                display: 'grid',
                gap: 1.5,
                gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,182px),1fr))',
              }}
            >
              <TextField
                select
                label="Tipo de pessoa"
                size="small"
                value={pessoaTipo}
                onChange={(e) => {
                  setPessoaTipo(e.target.value);
                  setPessoaId('');
                  setPage(0);
                }}
              >
                <MenuItem value="">Todas</MenuItem>
                <MenuItem value="vendedor">Vendedores</MenuItem>
                <MenuItem value="treinador">Treinadores</MenuItem>
              </TextField>
              {pessoaTipo && (
                <PessoaLoja
                  equipe={equipe.data ?? []}
                  treinadores={treinadores.data ?? []}
                  tipo={pessoaTipo as 'vendedor' | 'treinador'}
                  filtro
                  valor={pessoaId}
                  mudar={(v) => {
                    setPessoaId(v);
                    setPage(0);
                  }}
                  opcional
                />
              )}
              <TextField
                select
                label="Status"
                size="small"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(0);
                }}
              >
                <MenuItem value="">Todos</MenuItem>
                <MenuItem value="pendente">Pendente</MenuItem>
                <MenuItem value="acertada">Acertada</MenuItem>
                <MenuItem value="estornada">Estornada</MenuItem>
              </TextField>
              <CampoData
                size="small"
                label="De"
                value={inicio}
                onInvalido={setInicioInvalido}
                onChange={(v) => {
                  setInicio(v);
                  setPage(0);
                }}
              />
              <CampoData
                size="small"
                label="Até"
                value={fim}
                onInvalido={setFimInvalido}
                onChange={(v) => {
                  setFim(v);
                  setPage(0);
                }}
              />
            </Box>
          )}
          {!intervaloValido && <Alert severity="warning">Confira o intervalo de datas.</Alert>}
          {intervaloValido &&
            (comissoes.error ? (
              <Erro erro={comissoes.error} repetir={comissoes.mutate} />
            ) : !lista ? (
              <LinearProgress aria-label="Carregando comissões" />
            ) : null)}
          {lista && !lista.items.length && (
            <VazioCentral
              titulo={filtroAtivo ? 'Nenhuma comissão neste filtro' : 'Nenhuma comissão registrada'}
              texto={
                configurado
                  ? 'Atribua uma comissão a uma venda ou mensalidade paga.'
                  : 'Defina os percentuais para começar.'
              }
              icone="solar:dollar-minimalistic-bold"
            />
          )}
          {lista && !!lista.totais.length && (
            <>
              <Box
                sx={{
                  display: 'grid',
                  gap: 1.5,
                  gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,190px),1fr))',
                }}
              >
                {(['pendente', 'acertada', 'estornada'] as const).map((s) => (
                  <Box
                    key={s}
                    sx={{
                      p: 2,
                      bgcolor: 'background.neutral',
                      borderRadius: 1.5,
                      overflowWrap: 'anywhere',
                    }}
                  >
                    <StatusLoja status={s} />
                    <Typography variant="h5" sx={{ mt: 1 }}>
                      {moedaLoja(
                        lista.totais
                          .filter((t) => t.status === s)
                          .reduce((valor, t) => valor + t.valorCentavos, 0)
                      )}
                    </Typography>
                  </Box>
                ))}
              </Box>
              <Box
                component="details"
                sx={{
                  '& summary': { cursor: 'pointer', typography: 'subtitle2' },
                  overflowWrap: 'anywhere',
                }}
              >
                <summary>Totais por pessoa</summary>
                {lista.totais.map((t) => (
                  <Stack
                    direction="row"
                    key={[t.pessoaTipo, t.pessoaId, t.status].join(':')}
                    sx={{ py: 1, gap: 1, flexWrap: 'wrap', alignItems: 'center' }}
                  >
                    <Typography variant="body2" sx={{ mr: 'auto' }}>
                      {nome(t)} · {t.pessoaTipo}
                    </Typography>
                    <StatusLoja status={t.status} />
                    <Typography variant="subtitle2">{moedaLoja(t.valorCentavos)}</Typography>
                  </Stack>
                ))}
              </Box>
            </>
          )}
        </Stack>
        {lista?.items.map((c) => (
          <Box
            key={c.id}
            sx={{
              display: 'grid',
              alignItems: 'center',
              gridTemplateColumns: {
                xs: 'minmax(0,1fr) auto',
                md: 'minmax(0,1fr) 140px minmax(0,.65fr) 140px',
              },
              gap: 1.5,
              p: 2.5,
              borderTop: 1,
              borderColor: 'divider',
              overflowWrap: 'anywhere',
            }}
          >
            <Box>
              <Typography variant="subtitle2">
                {nome(c)} · {c.pessoaTipo}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {c.tipo === 'venda' ? 'Venda' : 'Pagamento'} #{c.origemId} ·{' '}
                {dataLoja(c.realizadaEm, ctx.fuso)}
              </Typography>
            </Box>
            <Box>
              <StatusLoja status={c.status} />
            </Box>
            <Box>
              <Typography variant="subtitle1">{moedaLoja(c.valorCentavos)}</Typography>
              <Typography variant="caption" color="text.secondary">
                {reaisDigitados(c.pontos)}% de {moedaLoja(c.baseCentavos)}
              </Typography>
            </Box>
            {c.status === 'pendente' && (
              <Button
                variant="soft"
                color="primary"
                onClick={() => {
                  acao.limpar();
                  setAcerto(c);
                }}
              >
                Registrar acerto
              </Button>
            )}
          </Box>
        ))}
        {lista && <PaginacaoLoja page={page} total={lista.total} mudar={setPage} />}
      </Card>
      <ConfirmarLoja
        aberto={!!acerto}
        rotulo="Registrar acerto"
        titulo="Confirmar acerto interno"
        ocupado={acao.ocupado}
        fechar={() => setAcerto(undefined)}
        confirmar={() => {
          void acertar();
        }}
      >
        <Stack spacing={2}>
          {acerto && (
            <Typography variant="subtitle1">
              {nome(acerto)} · {moedaLoja(acerto.valorCentavos)}
            </Typography>
          )}
          <Typography variant="body2">Este registro é interno. Não transfere dinheiro.</Typography>
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </Stack>
      </ConfirmarLoja>
    </Stack>
  );
}
