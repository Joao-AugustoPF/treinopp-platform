'use client';

import type { Api } from 'src/lib/treinopp';

import { useState, useEffect } from 'react';

import {
  Stack,
  Alert,
  Button,
  MenuItem,
  Checkbox,
  TextField,
  Typography,
  FormControlLabel,
} from '@mui/material';

import { CampoData } from 'src/components/campos-br/campo-data';

import { PessoaLoja, nomePessoaLoja } from './pessoas';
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
  SecaoLoja,
  GradeLoja,
  StatusLoja,
  EstadoLoja,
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
  const [acerto, setAcerto] = useState<number | null>(null);
  const acao = useAcaoLoja(ctx);
  const equipe = useEquipeLoja(ctx);
  const treinadores = useTreinadoresLoja(ctx);
  const config = useListaLoja<Api['ConfiguracaoComissoesLoja']>(ctx, '/comissoes/configuracao');
  const vendas = useListaLoja<Api['PaginaVendasLoja']>(
    ctx,
    tipo === 'venda' ? '/vendas' + paginaLoja(paginaOrigem) : null
  );
  const pagamentos = useListaLoja<Api['PaginaRecebimentosComissionaveis']>(
    ctx,
    tipo === 'pagamento' ? '/recebimentos-comissionaveis' + paginaLoja(paginaOrigem) : null
  );
  const intervaloValido = periodoLojaValido(inicio, fim, inicioInvalido, fimInvalido);
  const consulta = consultaComissoes({ page, pessoaTipo, pessoaId, status, inicio, fim });
  const comissoes = useListaLoja<Api['ListaComissoesLoja']>(
    ctx,
    intervaloValido ? '/comissoes?' + consulta : null
  );
  useEffect(() => {
    if (config.data) {
      setPVendedor(reaisDigitados(config.data.vendedorPontos));
      setPTreinador(reaisDigitados(config.data.treinadorPontos));
    }
  }, [config.data]);
  const pv = decimalCentavos(pVendedor);
  const pt = decimalCentavos(pTreinador);
  const percentuaisValidos = pv !== null && pt !== null && pv + pt <= 10000;
  const venda = vendas.data?.items.find((v) => String(v.id) === origem);
  const atribuivel = percentualAtribuivel(vendedor, treinador, config.data);

  async function salvarConfig() {
    if (pv === null || pt === null || !percentuaisValidos) return;
    await acao.executar(
      '/comissoes/configuracao',
      { vendedorPontos: pv, treinadorPontos: pt },
      'PUT'
    );
  }
  async function atribuir() {
    if (!origem || !atribuivel) return;
    const ok = await acao.executar('/comissoes', {
      tipo,
      origemId: Number(origem),
      ...(vendedor ? { vendedorId: Number(vendedor) } : {}),
      ...(treinador ? { treinadorId: Number(treinador) } : {}),
    });
    if (ok) {
      setOrigem('');
      setVendedor('');
      setTreinador('');
      setPage(0);
    }
  }
  async function acertar() {
    if (!acerto) return;
    const ok = await acao.executar('/comissoes/' + acerto + '/acerto', { confirmado: true });
    if (ok) setAcerto(null);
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
  return (
    <Stack spacing={3}>
      <MensagemLoja acao={acao} />
      <SecaoLoja titulo="Percentuais de comissão">
        {config.error && <Alert severity="error">Não foi possível carregar os percentuais.</Alert>}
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
        <Button
          variant="outlined"
          sx={{ alignSelf: 'flex-end' }}
          disabled={acao.ocupado || !percentuaisValidos}
          onClick={salvarConfig}
        >
          Salvar percentuais
        </Button>
      </SecaoLoja>
      <SecaoLoja titulo="Atribuir comissão a recebimento">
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
          {(tipo === 'venda' ? vendas.error : pagamentos.error) && (
            <Alert severity="error">Não foi possível consultar os recebimentos.</Alert>
          )}
          <TextField
            select
            label="Recebimento"
            value={origem}
            onChange={(e) => selecionarOrigem(e.target.value)}
          >
            <MenuItem value="">Selecione</MenuItem>
            {tipo === 'venda'
              ? vendas.data?.items
                  ?.filter((v) => !v.estornadaEm)
                  .map((v) => (
                    <MenuItem key={v.id} value={String(v.id)}>
                      Venda #{v.id} · {moedaLoja(v.valorCentavos)} ·{' '}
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
        <Button
          variant="contained"
          color="primary"
          sx={{ alignSelf: 'flex-end' }}
          disabled={acao.ocupado || !origem || !atribuivel}
          onClick={atribuir}
        >
          Atribuir comissão
        </Button>
      </SecaoLoja>
      <SecaoLoja titulo="Comissões por período">
        <GradeLoja>
          <TextField
            select
            label="Tipo de pessoa"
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
            label="De"
            value={inicio}
            onInvalido={setInicioInvalido}
            onChange={(v) => {
              setInicio(v);
              setPage(0);
            }}
          />
          <CampoData
            label="Até"
            value={fim}
            onInvalido={setFimInvalido}
            onChange={(v) => {
              setFim(v);
              setPage(0);
            }}
          />
        </GradeLoja>
        {!intervaloValido && (
          <Alert severity="warning">
            Informe datas válidas e uma data inicial até a data final.
          </Alert>
        )}
        {intervaloValido && (
          <EstadoLoja
            loading={!comissoes.data && !comissoes.error}
            error={comissoes.error}
            repetir={() => {
              void comissoes.mutate();
            }}
            vazio={!!comissoes.data && !comissoes.data.items.length}
          />
        )}
        {intervaloValido &&
          comissoes.data?.totais.map((t) => (
            <Typography key={[t.pessoaTipo, t.pessoaId, t.status].join(':')} variant="body2">
              {nomePessoaLoja(equipe.data ?? [], t.pessoaTipo, t.pessoaId, treinadores.data ?? [])}{' '}
              · {t.status} · {moedaLoja(t.valorCentavos)}
            </Typography>
          ))}
        {intervaloValido &&
          comissoes.data?.items.map((c) => (
            <Stack key={c.id} spacing={0.75} sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
              <StatusLoja status={c.status} />
              <Typography variant="subtitle2">
                {nomePessoaLoja(
                  equipe.data ?? [],
                  c.pessoaTipo,
                  c.pessoaId,
                  treinadores.data ?? []
                )}{' '}
                · {moedaLoja(c.valorCentavos)}
              </Typography>
              <Typography color="text.secondary" variant="body2">
                {c.tipo} #{c.origemId} · {dataLoja(c.realizadaEm, ctx.fuso)}
              </Typography>
              {c.status === 'pendente' && (
                <Button
                  variant="soft"
                  color="primary"
                  sx={{ alignSelf: 'flex-start' }}
                  onClick={() => setAcerto(c.id)}
                >
                  Marcar acerto interno
                </Button>
              )}
            </Stack>
          ))}
        {intervaloValido && (
          <PaginacaoLoja page={page} total={comissoes.data?.total ?? 0} mudar={setPage} />
        )}
      </SecaoLoja>
      <ConfirmarLoja
        aberto={acerto !== null}
        titulo="Confirmar acerto interno"
        ocupado={acao.ocupado}
        fechar={() => setAcerto(null)}
        confirmar={() => {
          void acertar();
        }}
      >
        <Stack spacing={2}>
          <Typography>Confirme o registro do acerto interno desta comissão.</Typography>
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </Stack>
      </ConfirmarLoja>
    </Stack>
  );
}
