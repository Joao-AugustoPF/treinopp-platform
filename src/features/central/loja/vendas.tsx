import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  TextField,
  Typography,
  IconButton,
  Autocomplete,
  LinearProgress,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';

import { useAuthContext } from 'src/auth/hooks';

import { ResumoProduto } from './produto';
import { Erro, Paginas } from '../gestao/consulta';
import { PessoaLoja, nomePessoaLoja } from './pessoas';
import { VazioCentral, JanelaCentral } from '../layout';
import { dataLoja, moedaLoja, subtotalVenda, opcoesPessoasLoja } from './regras';
import {
  GradeLoja,
  StatusLoja,
  paginaLoja,
  useListaLoja,
  useEquipeLoja,
  ConfirmarLoja,
  type AcaoLoja,
  type ContextoLoja,
  useTreinadoresLoja,
} from './apoio';

type Produto = Api['ProdutoLoja'];
type Venda = Api['VendaLoja'];

export function NovaVenda({
  ctx,
  produtos,
  inicial,
  acao,
  fechar,
  concluir,
}: {
  ctx: ContextoLoja;
  produtos: Produto[];
  inicial?: number;
  acao: AcaoLoja;
  fechar: () => void;
  concluir: () => void;
}) {
  const { account } = useAuthContext();
  const [id, setId] = useState(inicial);
  const [quantidade, alterar] = useState('1');
  const [responsavel, setResponsavel] = useState<string>();
  const [treinador, setTreinador] = useState('');
  const equipe = useEquipeLoja(ctx);
  const treinadores = useTreinadoresLoja(ctx);
  const vendedores = opcoesPessoasLoja(equipe.data ?? [], [], 'vendedor');
  const proprio = vendedores.find((v) => v.id === account?.id);
  const vendedor = responsavel ?? (proprio ? String(proprio.id) : '');
  const produto = produtos.find((p) => p.id === id);
  const subtotal = subtotalVenda(produto, quantidade);
  const valido =
    !!subtotal &&
    !equipe.error &&
    vendedores.some((v) => v.id === Number(vendedor)) &&
    (!treinador ||
      (!treinadores.error &&
        treinadores.data?.some((t) => t.status === 'ativo' && t.id === Number(treinador))));
  const max = Math.min(1000000, produto?.saldo ?? 0);
  async function registrar() {
    if (!valido || !produto) return;
    const ok = await acao.executar(
      '/vendas',
      {
        produtoId: produto.id,
        quantidade: Number(quantidade),
        vendedorId: Number(vendedor),
        ...(treinador ? { treinadorId: Number(treinador) } : {}),
      },
      'POST',
      true,
      'Venda registrada.'
    );
    if (ok) concluir();
  }
  return (
    <JanelaCentral
      titulo="Nova venda"
      icone="solar:tag-price-bold-duotone"
      fechar={fechar}
      ocupado={acao.ocupado}
      alterado={id !== inicial || quantidade !== '1' || !!treinador || responsavel !== undefined}
      acao={
        <Button
          variant="contained"
          color="primary"
          disabled={!valido}
          loading={acao.ocupado}
          onClick={registrar}
        >
          Registrar venda
        </Button>
      }
    >
      <Autocomplete
        options={produtos}
        value={produto ?? null}
        getOptionKey={(p) => p.id}
        getOptionLabel={(p) => p.nome}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        getOptionDisabled={(p) => !p.saldo}
        onChange={(_, p) => {
          setId(p?.id);
          alterar('1');
        }}
        noOptionsText="Produto não encontrado"
        renderOption={(props, p) => {
          const { key, ...resto } = props;
          return (
            <li key={key} {...resto}>
              <Box sx={{ overflowWrap: 'anywhere' }}>
                <Typography variant="subtitle2">{p.nome}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {moedaLoja(p.precoCentavos)} · {p.saldo ? p.saldo + ' un.' : 'Esgotado'}
                </Typography>
              </Box>
            </li>
          );
        }}
        renderInput={(params) => (
          <TextField {...params} autoFocus={!inicial} label="Produto" required />
        )}
      />
      {produto && (
        <>
          <ResumoProduto produto={produto} />
          <Stack direction="row" sx={{ gap: 1, alignItems: 'center' }}>
            <IconButton
              aria-label="Diminuir quantidade"
              disabled={Number(quantidade) <= 1 || !subtotal}
              onClick={() => alterar(String(Number(quantidade) - 1))}
            >
              <Box component="span" sx={{ width: 23, lineHeight: 1 }}>
                −
              </Box>
            </IconButton>
            <TextField
              required
              fullWidth
              label="Quantidade"
              value={quantidade}
              onChange={(e) => alterar(e.target.value)}
              slotProps={{ htmlInput: { inputMode: 'numeric' } }}
              error={!!quantidade && subtotal === null}
              helperText={
                quantidade && !subtotal
                  ? Number(quantidade) > produto.saldo
                    ? 'Quantidade acima do estoque.'
                    : 'Use um número inteiro entre 1 e ' + max + '.'
                  : undefined
              }
            />
            <IconButton
              aria-label="Aumentar quantidade"
              disabled={!subtotal || Number(quantidade) >= max}
              onClick={() => alterar(String(Number(quantidade) + 1))}
            >
              <Iconify icon="mingcute:add-line" />
            </IconButton>
          </Stack>
        </>
      )}
      {equipe.error && <Erro erro={equipe.error} repetir={equipe.mutate} />}
      {treinadores.error && <Erro erro={treinadores.error} repetir={treinadores.mutate} />}
      {equipe.data && !vendedores.length && (
        <Alert severity="warning">Nenhum vendedor disponível na equipe.</Alert>
      )}
      <GradeLoja>
        <PessoaLoja
          equipe={equipe.data ?? []}
          treinadores={treinadores.data ?? []}
          tipo="vendedor"
          valor={vendedor}
          mudar={setResponsavel}
        />
        <PessoaLoja
          equipe={equipe.data ?? []}
          treinadores={treinadores.data ?? []}
          tipo="treinador"
          valor={treinador}
          mudar={setTreinador}
          opcional
        />
      </GradeLoja>
      <Stack
        role="status"
        direction="row"
        sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
      >
        <Typography variant="subtitle1">Total da venda</Typography>
        <Typography variant="h5">{subtotal ? moedaLoja(subtotal) : '—'}</Typography>
      </Stack>
      {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
    </JanelaCentral>
  );
}

export function HistoricoVendas({
  ctx,
  acao,
  page,
  mudar,
  podeVender,
}: {
  ctx: ContextoLoja;
  acao: AcaoLoja;
  page: number;
  mudar: (p: number) => void;
  podeVender: boolean;
}) {
  const [estorno, selecionar] = useState<Venda>();
  const [motivo, editar] = useState('');
  const { data, error, mutate } = useListaLoja<Api['PaginaVendasLoja']>(
    ctx,
    '/vendas' + paginaLoja(page)
  );
  const equipe = useEquipeLoja(ctx);
  const treinadores = useTreinadoresLoja(ctx);
  const nome = (tipo: string, id: number) =>
    nomePessoaLoja(equipe.data ?? [], tipo, id, treinadores.data ?? []);
  const longo = Array.from(motivo.trim()).length > 500;
  function fechar() {
    selecionar(undefined);
    editar('');
  }
  async function estornar() {
    if (!estorno || !motivo.trim() || longo) return;
    const ok = await acao.executar(
      '/vendas/' + estorno.id + '/estorno',
      { motivo: motivo.trim() },
      'POST',
      false,
      'Venda estornada. Estoque atualizado.'
    );
    if (ok) fechar();
  }
  if (error) return <Erro erro={error} repetir={mutate} />;
  if (!data) return <LinearProgress aria-label="Carregando vendas" />;
  return (
    <Card>
      {equipe.error && <Erro erro={equipe.error} repetir={equipe.mutate} />}
      {treinadores.error && <Erro erro={treinadores.error} repetir={treinadores.mutate} />}
      {!data.items.length && (
        <VazioCentral
          titulo="Nenhuma venda registrada"
          texto={
            podeVender
              ? 'As vendas e os estornos aparecem aqui.'
              : 'Dê entrada em um produto para vender.'
          }
          icone="solar:history-bold"
        />
      )}
      {data.items.map((v) => (
        <Box
          component="article"
          key={v.id}
          sx={{
            p: 2.5,
            display: 'grid',
            alignItems: 'center',
            gap: 1.5,
            gridTemplateColumns: {
              xs: 'minmax(0,1fr) auto',
              md: 'minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) 112px 40px',
            },
            overflowWrap: 'anywhere',
            '&+article': { borderTop: 1, borderColor: 'divider' },
          }}
        >
          <Box>
            <Typography variant="subtitle2">{v.produtoNome}</Typography>
            <Typography color="text.secondary" variant="caption">
              #{v.id} · {dataLoja(v.realizadaEm, ctx.fuso)}
            </Typography>
          </Box>
          <Box sx={{ gridRow: { xs: 2, md: 1 }, gridColumn: { xs: 1, md: 2 } }}>
            <Typography variant="body2">{nome('vendedor', v.vendedorId)}</Typography>
            {v.treinadorId && (
              <Typography variant="caption" color="text.secondary">
                Treinador · {nome('treinador', v.treinadorId)}
              </Typography>
            )}
          </Box>
          <Box sx={{ textAlign: 'right', gridColumn: { xs: 2, md: 3 }, gridRow: 1 }}>
            <Typography variant="subtitle2">{moedaLoja(v.valorCentavos)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {v.quantidade} × {moedaLoja(v.unitarioCentavos)}
            </Typography>
          </Box>
          <Box sx={{ textAlign: 'right' }}>
            <StatusLoja status={v.estornadaEm ? 'estornada' : 'realizada'} />
          </Box>
          {v.estornadaEm ? (
            <Typography variant="body2" sx={{ gridColumn: '1/-1' }} color="text.secondary">
              Estorno · {dataLoja(v.estornadaEm, ctx.fuso)} · {v.motivoEstorno}
            </Typography>
          ) : (
            <Box sx={{ gridColumn: { xs: '1/-1', md: 'auto' }, justifySelf: 'end' }}>
              <MenuAcoes
                nome={'Opções da venda ' + v.id}
                opcoes={[
                  {
                    rotulo: 'Estornar venda',
                    icone: 'solar:restart-bold',
                    perigo: true,
                    executar: () => {
                      acao.limpar();
                      selecionar(v);
                    },
                  },
                ]}
              />
            </Box>
          )}
        </Box>
      ))}
      <Paginas page={page} total={data.total} mudar={mudar} />
      <ConfirmarLoja
        aberto={!!estorno}
        perigo
        ocupado={acao.ocupado}
        titulo="Estornar venda?"
        rotulo="Estornar venda"
        confirmavel={!!motivo.trim() && !longo}
        fechar={fechar}
        confirmar={estornar}
      >
        {estorno && (
          <Stack spacing={2}>
            <Typography variant="subtitle1">
              #{estorno.id} · {estorno.produtoNome} · {moedaLoja(estorno.valorCentavos)}
            </Typography>
            <Typography variant="body2">
              O estoque será reposto em {estorno.quantidade} un.
            </Typography>
            <TextField
              label="Motivo do estorno"
              required
              value={motivo}
              onChange={(e) => editar(e.target.value)}
              error={longo}
              helperText={longo ? 'Use até 500 caracteres.' : undefined}
            />
            {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
          </Stack>
        )}
      </ConfirmarLoja>
    </Card>
  );
}
