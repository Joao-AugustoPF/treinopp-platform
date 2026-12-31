'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import { Box, Stack, Alert, Button, MenuItem, TextField, Typography } from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CampoReais } from 'src/components/campos-br/campo-reais';

import { PessoaLoja, nomePessoaLoja } from './pessoas';
import { dataLoja, moedaLoja, reaisDigitados, decimalCentavos, inteiroPositivo } from './regras';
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
  useProdutosLoja,
  useTreinadoresLoja,
} from './apoio';

import type { ContextoLoja } from './apoio';

export function EstoqueLoja({ ctx }: { ctx: ContextoLoja }) {
  const [page, setPage] = useState(0);
  const [busca, setBusca] = useState('');
  const [nome, setNome] = useState('');
  const [preco, setPreco] = useState('');
  const [editando, setEditando] = useState<number | 'novo' | null>(null);
  const ajuste = useRef<HTMLInputElement>(null);
  const [produto, setProduto] = useState('');
  const [tipo, setTipo] = useState('entrada');
  const [quantidade, setQuantidade] = useState('');
  const [motivo, setMotivo] = useState('');
  const [movPage, setMovPage] = useState(0);
  const [vendaPage, setVendaPage] = useState(0);
  const [vProduto, setVProduto] = useState('');
  const [vQuantidade, setVQuantidade] = useState('');
  const [vendedor, setVendedor] = useState('');
  const [treinador, setTreinador] = useState('');
  const [estorno, setEstorno] = useState<number | null>(null);
  const [motivoEstorno, setMotivoEstorno] = useState('');
  const acao = useAcaoLoja(ctx);
  const buscaValida = Array.from(busca.trim()).length <= 160;
  const produtos = useListaLoja<Api['PaginaProdutosLoja']>(
    ctx,
    buscaValida ? '/produtos' + paginaLoja(page) + '&q=' + encodeURIComponent(busca) : null
  );
  const todos = useProdutosLoja(ctx);
  const equipe = useEquipeLoja(ctx);
  const treinadores = useTreinadoresLoja(ctx);
  const movimentos = useListaLoja<Api['PaginaMovimentosLoja']>(
    ctx,
    produto ? '/produtos/' + produto + '/movimentacoes' + paginaLoja(movPage) : null
  );
  const vendas = useListaLoja<Api['PaginaVendasLoja']>(ctx, '/vendas' + paginaLoja(vendaPage));
  const centavos = decimalCentavos(preco);
  const unidades = inteiroPositivo(quantidade);
  const unidadesVenda = inteiroPositivo(vQuantidade);
  const selecionado = todos.data?.find((p) => String(p.id) === vProduto);
  const produtoAjuste = todos.data?.find((p) => String(p.id) === produto);
  const nomeValido = !!nome.trim() && Array.from(nome.trim()).length <= 160;
  const precoValido = centavos !== null && centavos > 0 && centavos <= 1000000000;
  const ajusteValido =
    !!produtoAjuste &&
    !!unidades &&
    unidades <= 1000000000 &&
    !!motivo.trim() &&
    Array.from(motivo.trim()).length <= 500 &&
    (tipo === 'entrada'
      ? produtoAjuste.saldo + unidades <= 1000000000
      : unidades <= produtoAjuste.saldo);
  const vendaValida =
    !!selecionado &&
    !!unidadesVenda &&
    unidadesVenda <= 1000000 &&
    unidadesVenda <= selecionado.saldo &&
    !!vendedor;

  async function salvarProduto() {
    if (!editando || !nomeValido || !precoValido || !centavos) return;
    const ok = await acao.executar(
      editando !== 'novo' ? '/produtos/' + editando : '/produtos',
      { nome: nome.trim(), precoCentavos: centavos },
      editando !== 'novo' ? 'PUT' : 'POST'
    );
    if (ok) {
      setNome('');
      setPreco('');
      setEditando(null);
    }
  }
  async function ajustar() {
    if (!produto || !unidades || !ajusteValido) return;
    const ok = await acao.executar(
      '/produtos/' + produto + '/movimentacoes',
      { variacao: tipo === 'entrada' ? unidades : -unidades, motivo: motivo.trim() },
      'POST',
      true
    );
    if (ok) {
      setQuantidade('');
      setMotivo('');
      setMovPage(0);
    }
  }
  async function vender() {
    if (!vProduto || !unidadesVenda || !vendedor || !vendaValida) return;
    const ok = await acao.executar(
      '/vendas',
      {
        produtoId: Number(vProduto),
        quantidade: unidadesVenda,
        vendedorId: Number(vendedor),
        ...(treinador ? { treinadorId: Number(treinador) } : {}),
      },
      'POST',
      true
    );
    if (ok) {
      setVQuantidade('');
      setVendaPage(0);
    }
  }
  async function estornar() {
    if (!estorno || !motivoEstorno.trim()) return;
    const ok = await acao.executar('/vendas/' + estorno + '/estorno', {
      motivo: motivoEstorno.trim(),
    });
    if (ok) {
      setEstorno(null);
      setMotivoEstorno('');
    }
  }

  return (
    <Stack spacing={3}>
      <MensagemLoja acao={acao} />
      <SecaoLoja
        titulo="Produtos e estoque"
        acao={
          !editando && (
            <Button
              variant="outlined"
              startIcon={<Iconify icon="mingcute:add-line" />}
              onClick={() => setEditando('novo')}
            >
              Novo produto
            </Button>
          )
        }
      >
        {editando && (
          <Stack spacing={2} sx={{ bgcolor: 'background.neutral', borderRadius: 1.5, p: 2 }}>
            <Typography variant="subtitle1">
              {editando === 'novo' ? 'Novo produto' : 'Editar produto'}
            </Typography>
            <GradeLoja>
              <TextField
                autoFocus
                label="Nome do produto"
                value={nome}
                error={Array.from(nome.trim()).length > 160}
                helperText={
                  Array.from(nome.trim()).length > 160 ? 'Use até 160 caracteres.' : undefined
                }
                onChange={(e) => setNome(e.target.value)}
              />
              <CampoReais label="Preço de venda" value={preco} onChange={setPreco} />
            </GradeLoja>
            {preco !== '' && !precoValido && (
              <Alert severity="warning">Informe um preço entre R$ 0,01 e R$ 10.000.000,00.</Alert>
            )}
            <Stack direction="row" spacing={1} sx={{ justifyContent: 'flex-end' }}>
              <Button
                disabled={acao.ocupado}
                onClick={() => {
                  setEditando(null);
                  setNome('');
                  setPreco('');
                }}
              >
                Cancelar
              </Button>
              <Button
                variant="contained"
                color="primary"
                disabled={acao.ocupado || !nomeValido || !precoValido}
                onClick={salvarProduto}
              >
                Salvar produto
              </Button>
            </Stack>
          </Stack>
        )}
        <TextField
          label="Buscar produto"
          value={busca}
          error={!buscaValida}
          helperText={!buscaValida ? 'Use até 160 caracteres.' : undefined}
          onChange={(e) => {
            setBusca(e.target.value);
            setPage(0);
          }}
        />
        {buscaValida && (
          <EstadoLoja
            loading={!produtos.data && !produtos.error}
            error={produtos.error}
            repetir={() => {
              void produtos.mutate();
            }}
            vazio={!!produtos.data && !produtos.data.items.length}
          />
        )}
        {buscaValida &&
          produtos.data?.items.map((p) => (
            <Stack
              key={p.id}
              direction={{ xs: 'column', sm: 'row' }}
              spacing={1}
              sx={{
                alignItems: { sm: 'center' },
                justifyContent: 'space-between',
                pt: 1.5,
                borderTop: 1,
                borderColor: 'divider',
              }}
            >
              <Stack
                direction="row"
                spacing={2}
                sx={{ alignItems: 'center', justifyContent: 'space-between', flex: 1 }}
              >
                <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Typography variant="subtitle2">{p.nome}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {moedaLoja(p.precoCentavos)}
                  </Typography>
                </Box>
                <Label color={p.saldo > 0 ? 'success' : 'warning'}>Saldo {p.saldo}</Label>
              </Stack>
              <Stack
                direction="row"
                spacing={1}
                sx={{ pl: { sm: 2 }, justifyContent: 'space-between' }}
              >
                <Button
                  disabled={!!editando}
                  color="inherit"
                  startIcon={<Iconify icon="solar:pen-2-linear" />}
                  onClick={() => {
                    setEditando(p.id);
                    setNome(p.nome);
                    setPreco(reaisDigitados(p.precoCentavos));
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="soft"
                  color="primary"
                  startIcon={<Iconify icon="solar:history-bold" />}
                  onClick={() => {
                    setProduto(String(p.id));
                    setMovPage(0);
                    ajuste.current?.focus();
                  }}
                >
                  Movimentações
                </Button>
              </Stack>
            </Stack>
          ))}
        {buscaValida && (
          <PaginacaoLoja page={page} total={produtos.data?.total ?? 0} mudar={setPage} />
        )}
      </SecaoLoja>
      <SecaoLoja titulo="Ajustar estoque">
        <GradeLoja>
          <TextField
            select
            label="Produto"
            value={produto}
            onChange={(e) => {
              setProduto(e.target.value);
              setMovPage(0);
            }}
          >
            <MenuItem value="">Selecione</MenuItem>
            {todos.data?.map((p) => (
              <MenuItem key={p.id} value={String(p.id)}>
                {p.nome} · {p.saldo} em estoque
              </MenuItem>
            ))}
          </TextField>
          {todos.error && <Alert severity="error">Não foi possível carregar os produtos.</Alert>}
          <TextField
            select
            label="Tipo de ajuste"
            value={tipo}
            onChange={(e) => setTipo(e.target.value)}
          >
            <MenuItem value="entrada">Entrada</MenuItem>
            <MenuItem value="saida">Saída</MenuItem>
          </TextField>
          <TextField
            inputRef={ajuste}
            label="Quantidade"
            value={quantidade}
            onChange={(e) => setQuantidade(e.target.value)}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          <TextField
            label="Motivo do ajuste"
            value={motivo}
            error={Array.from(motivo.trim()).length > 500}
            helperText={
              Array.from(motivo.trim()).length > 500 ? 'Use até 500 caracteres.' : undefined
            }
            onChange={(e) => setMotivo(e.target.value)}
          />
        </GradeLoja>
        {produtoAjuste && unidades && tipo === 'saida' && unidades > produtoAjuste.saldo && (
          <Alert severity="warning">A saída supera o saldo disponível.</Alert>
        )}
        <Button
          variant="outlined"
          sx={{ alignSelf: 'flex-end' }}
          disabled={acao.ocupado || !ajusteValido}
          onClick={ajustar}
        >
          Registrar ajuste
        </Button>
        {produto && (
          <>
            <Typography variant="subtitle1">Histórico de movimentações</Typography>
            <EstadoLoja
              loading={!movimentos.data && !movimentos.error}
              error={movimentos.error}
              repetir={() => {
                void movimentos.mutate();
              }}
              vazio={!!movimentos.data && !movimentos.data.items.length}
            />
            {movimentos.data?.items.map((m) => (
              <Stack key={m.id} direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
                <Label color={m.variacao > 0 ? 'success' : 'warning'}>
                  {m.variacao > 0 ? '+' : ''}
                  {m.variacao}
                </Label>
                <Box sx={{ overflowWrap: 'anywhere' }}>
                  <Typography variant="subtitle2">{m.motivo}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {m.tipo} · {dataLoja(m.criadaEm, ctx.fuso)}
                  </Typography>
                </Box>
              </Stack>
            ))}
            <PaginacaoLoja page={movPage} total={movimentos.data?.total ?? 0} mudar={setMovPage} />
          </>
        )}
      </SecaoLoja>
      <SecaoLoja titulo="Registrar venda">
        <GradeLoja>
          <TextField
            select
            label="Produto da venda"
            value={vProduto}
            onChange={(e) => setVProduto(e.target.value)}
          >
            <MenuItem value="">Selecione</MenuItem>
            {todos.data?.map((p) => (
              <MenuItem key={p.id} value={String(p.id)}>
                {p.nome} · {moedaLoja(p.precoCentavos)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="Quantidade da venda"
            value={vQuantidade}
            onChange={(e) => setVQuantidade(e.target.value)}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          {selecionado && unidadesVenda && (
            <Typography>Subtotal {moedaLoja(selecionado.precoCentavos * unidadesVenda)}</Typography>
          )}
          {equipe.error && <Alert severity="error">Não foi possível carregar a equipe.</Alert>}
          {treinadores.error && (
            <Alert severity="error">Não foi possível carregar os treinadores.</Alert>
          )}
          <PessoaLoja
            equipe={equipe.data ?? []}
            treinadores={treinadores.data ?? []}
            tipo="vendedor"
            valor={vendedor}
            mudar={setVendedor}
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
        {selecionado && unidadesVenda && unidadesVenda > selecionado.saldo && (
          <Alert severity="warning">A quantidade supera o saldo disponível.</Alert>
        )}
        <Button
          variant="contained"
          color="primary"
          sx={{ alignSelf: 'flex-end' }}
          disabled={acao.ocupado || !vendaValida}
          onClick={vender}
        >
          Registrar venda
        </Button>
      </SecaoLoja>
      <SecaoLoja titulo="Histórico de vendas">
        <EstadoLoja
          loading={!vendas.data && !vendas.error}
          error={vendas.error}
          repetir={() => {
            void vendas.mutate();
          }}
          vazio={!!vendas.data && !vendas.data.items.length}
        />
        {vendas.data?.items.map((v) => (
          <Stack
            key={v.id}
            spacing={0.5}
            sx={{ borderTop: 1, borderColor: 'divider', pt: 2, overflowWrap: 'anywhere' }}
          >
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
            >
              <Typography variant="subtitle1">{v.produtoNome}</Typography>
              <StatusLoja status={v.estornadaEm ? 'estornada' : 'realizada'} />
            </Stack>
            <Typography variant="body2">
              {v.quantidade} × {moedaLoja(v.unitarioCentavos)} ·{' '}
              <strong>{moedaLoja(v.valorCentavos)}</strong>
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {dataLoja(v.realizadaEm, ctx.fuso)} ·{' '}
              {nomePessoaLoja(equipe.data ?? [], 'vendedor', v.vendedorId, treinadores.data ?? [])}
              {v.treinadorId
                ? ' · ' +
                  nomePessoaLoja(
                    equipe.data ?? [],
                    'treinador',
                    v.treinadorId,
                    treinadores.data ?? []
                  )
                : ''}
              {v.estornadaEm ? ' · Estornada: ' + v.motivoEstorno : ''}
            </Typography>
            {!v.estornadaEm && (
              <Button
                color="error"
                startIcon={<Iconify icon="solar:restart-bold" />}
                sx={{ alignSelf: 'flex-start' }}
                onClick={() => setEstorno(v.id)}
              >
                Estornar venda
              </Button>
            )}
          </Stack>
        ))}
        <PaginacaoLoja page={vendaPage} total={vendas.data?.total ?? 0} mudar={setVendaPage} />
      </SecaoLoja>
      <ConfirmarLoja
        aberto={estorno !== null}
        perigo
        titulo="Confirmar estorno"
        ocupado={acao.ocupado}
        confirmavel={!!motivoEstorno.trim() && motivoEstorno.trim().length <= 500}
        fechar={() => {
          setEstorno(null);
          setMotivoEstorno('');
        }}
        confirmar={() => {
          if (motivoEstorno.trim()) void estornar();
        }}
      >
        <Stack spacing={2}>
          <Typography>O estoque será reposto uma única vez. Informe o motivo.</Typography>
          <TextField
            label="Motivo do estorno"
            value={motivoEstorno}
            required
            error={motivoEstorno.trim().length > 500}
            helperText={
              !motivoEstorno.trim()
                ? 'Informe o motivo para confirmar o estorno.'
                : 'Até 500 caracteres.'
            }
            onChange={(e) => setMotivoEstorno(e.target.value)}
          />
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </Stack>
      </ConfirmarLoja>
    </Stack>
  );
}
