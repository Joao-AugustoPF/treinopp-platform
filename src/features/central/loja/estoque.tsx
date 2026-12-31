'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { Box, Card, Stack, Button, ButtonBase, Typography, LinearProgress } from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';

import { Erro, Paginas } from '../gestao/consulta';
import { NovaVenda, HistoricoVendas } from './vendas';
import { BuscaCentral, VazioCentral } from '../layout';
import { Vitrine, Miniatura, sugestoes } from './ilustracao';
import { moedaLoja, filtrarProdutos, type FiltroProduto } from './regras';
import { AjusteProduto, CadastroProduto, MovimentosProduto } from './produto';
import { useAcaoLoja, MensagemLoja, useProdutosLoja, type ContextoLoja } from './apoio';

type Produto = Api['ProdutoLoja'];
type Janela =
  | { tipo: 'cadastro'; produto?: Produto; sugestao?: string }
  | { tipo: 'ajuste'; produto: Produto; novo?: boolean }
  | { tipo: 'historico'; produto: Produto }
  | { tipo: 'venda'; produto?: Produto };

const filtros = [
  ['todos', 'Todos'],
  ['disponiveis', 'Em estoque'],
  ['esgotados', 'Esgotados'],
] as const;
const colunas = {
  xs: 'minmax(0,1fr) auto',
  md: 'minmax(0,1fr) minmax(115px,0.42fr) minmax(110px,0.4fr) 176px',
};

export function EstoqueLoja({ ctx }: { ctx: ContextoLoja }) {
  const params = useSearchParams();
  const vendas = params.get('visao') === 'vendas';
  const [page, setPage] = useState(0);
  const [vendaPage, setVendaPage] = useState(0);
  const [busca, buscar] = useState('');
  const [filtro, filtrar] = useState<FiltroProduto>('todos');
  const [janela, mostrar] = useState<Janela>();
  const acao = useAcaoLoja(ctx);
  const { data, error, mutate, isValidating } = useProdutosLoja(ctx);
  const completo = data ?? [];
  const produtos = filtrarProdutos(completo, busca, filtro);
  const pagina = Math.min(page, Math.max(0, Math.ceil(produtos.itens.length / 10) - 1));
  const podeVender = !error && completo.some((p) => p.saldo > 0);
  function abrir(proxima: Janela) {
    acao.limpar();
    mostrar(proxima);
  }
  function fechar() {
    mostrar(undefined);
  }
  function limpar() {
    filtrar('todos');
    buscar('');
    setPage(0);
  }
  function alternar() {
    acao.limpar();
    window.history.pushState(null, '', vendas ? '?aba=estoque' : '?aba=estoque&visao=vendas');
  }
  function novo(sugestao?: string) {
    abrir({ tipo: 'cadastro', sugestao });
  }
  const atual = janela?.produto;
  const alvo = atual && (completo.find((p) => p.id === atual.id) ?? atual);
  return (
    <Stack spacing={2.5}>
      {!janela && <MensagemLoja acao={acao} />}
      <Box
        sx={{
          display: 'grid',
          alignItems: 'center',
          gridTemplateColumns: { xs: 'minmax(0,1fr) auto', md: 'minmax(0,1fr) auto auto' },
          rowGap: 1.5,
          columnGap: 1.25,
        }}
      >
        <Typography component="h2" variant="h6">
          {vendas ? 'Histórico de vendas' : 'Produtos e estoque'}
        </Typography>
        <Button
          color="inherit"
          onClick={alternar}
          aria-label={vendas ? 'Produtos' : 'Histórico de vendas'}
          startIcon={
            <Iconify icon={vendas ? 'solar:alt-arrow-left-linear' : 'solar:history-bold'} />
          }
        >
          {vendas ? (
            'Produtos'
          ) : (
            <>
              <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                Histórico de vendas
              </Box>
              <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                Vendas
              </Box>
            </>
          )}
        </Button>
        {(podeVender || (!vendas && !!data?.length)) && (
          <Stack
            direction="row"
            sx={{
              gridColumn: { xs: '1/-1', md: 'auto' },
              gap: 1.25,
              justifyContent: 'flex-end',
              '& .MuiButton-root': { flex: { xs: 1, sm: 'none' } },
            }}
          >
            {!vendas && !!data?.length && (
              <Button
                variant={podeVender ? 'outlined' : 'contained'}
                color={podeVender ? 'inherit' : 'primary'}
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => novo()}
              >
                Novo produto
              </Button>
            )}
            {podeVender && (
              <Button
                variant="contained"
                color="primary"
                onClick={() => abrir({ tipo: 'venda' })}
                startIcon={<Iconify icon="solar:tag-price-bold-duotone" />}
              >
                Nova venda
              </Button>
            )}
          </Stack>
        )}
      </Box>
      {error && <Erro erro={error} repetir={mutate} />}
      {vendas ? (
        <HistoricoVendas
          ctx={ctx}
          acao={acao}
          page={vendaPage}
          mudar={setVendaPage}
          podeVender={podeVender}
        />
      ) : (
        !error &&
        (!data ? (
          <LinearProgress aria-label="Carregando produtos" />
        ) : !data.length ? (
          <PrimeiroProduto novo={novo} />
        ) : (
          <Card aria-busy={isValidating}>
            <Stack
              direction={{ xs: 'column', md: 'row' }}
              sx={{
                gap: 1.5,
                p: { xs: 1.5, sm: 2.5 },
                alignItems: { md: 'center' },
                justifyContent: 'space-between',
              }}
            >
              <BuscaCentral
                rotulo="Buscar produto"
                valor={busca}
                mudar={(s) => {
                  buscar(s);
                  setPage(0);
                }}
              />
              <Stack
                role="group"
                aria-label="Filtrar estoque"
                direction="row"
                sx={{
                  gap: { xs: 0.25, sm: 0.75 },
                  '& .MuiButton-root': {
                    minWidth: 0,
                    flex: { xs: '1 1 0', sm: 'none' },
                    flexDirection: { xs: 'column-reverse', sm: 'row' },
                    fontSize: { xs: 12, sm: 14 },
                    lineHeight: { xs: 1.35, sm: 1.7 },
                    px: { xs: 0.5, sm: 1 },
                  },
                }}
              >
                {filtros.map(([chave, nome]) => (
                  <Button
                    key={chave}
                    aria-pressed={chave === filtro}
                    color={chave === filtro ? 'primary' : 'inherit'}
                    variant={chave === filtro ? 'soft' : 'text'}
                    onClick={() => {
                      filtrar(chave);
                      setPage(0);
                    }}
                    sx={{ gap: 0.75, minHeight: 38, px: 1 }}
                  >
                    {nome}
                    <Label
                      variant="soft"
                      color={chave === 'esgotados' && produtos[chave] ? 'warning' : 'default'}
                    >
                      {produtos[chave]}
                    </Label>
                  </Button>
                ))}
              </Stack>
            </Stack>
            {!produtos.itens.length ? (
              <VazioCentral titulo="Nenhum produto neste filtro" icone="solar:magnifier-linear">
                <Button onClick={limpar}>Limpar filtros</Button>
              </VazioCentral>
            ) : (
              <>
                <Box
                  aria-hidden
                  sx={{
                    display: { xs: 'none', md: 'grid' },
                    gridTemplateColumns: colunas,
                    gap: 2,
                    bgcolor: 'background.neutral',
                    color: 'text.secondary',
                    typography: 'subtitle2',
                    px: 2.5,
                    py: 1.5,
                  }}
                >
                  <span>Produto</span>
                  <span>Preço unitário</span>
                  <span>Estoque</span>
                  <Box sx={{ textAlign: 'right' }}>Ações</Box>
                </Box>
                {produtos.itens.slice(pagina * 10, pagina * 10 + 10).map((p) => (
                  <Linha key={p.id} produto={p} abrir={abrir} />
                ))}
                <Paginas page={pagina} total={produtos.itens.length} mudar={setPage} />
              </>
            )}
          </Card>
        ))
      )}
      {janela?.tipo === 'cadastro' && (
        <CadastroProduto
          produto={janela.produto}
          sugestao={janela.sugestao}
          acao={acao}
          fechar={fechar}
          entrada={(produto) => {
            limpar();
            abrir({ tipo: 'ajuste', produto, novo: true });
          }}
        />
      )}
      {janela?.tipo === 'ajuste' && alvo && (
        <AjusteProduto novo={!!janela.novo} produto={alvo} acao={acao} fechar={fechar} />
      )}
      {janela?.tipo === 'historico' && alvo && (
        <MovimentosProduto
          produto={alvo}
          ctx={ctx}
          fechar={fechar}
          ajustar={() => abrir({ tipo: 'ajuste', produto: alvo })}
        />
      )}
      {janela?.tipo === 'venda' && (
        <NovaVenda
          inicial={alvo?.id}
          produtos={completo}
          ctx={ctx}
          acao={acao}
          fechar={fechar}
          concluir={() => {
            setVendaPage(0);
            fechar();
          }}
        />
      )}
    </Stack>
  );
}

function PrimeiroProduto({ novo }: { novo: (nome?: string) => void }) {
  return (
    <Stack spacing={3}>
      <Card
        sx={(theme) => ({
          p: { xs: 3, sm: 4, md: 5 },
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: { xs: 1.5, sm: 2 },
          flexDirection: { xs: 'column-reverse', sm: 'row' },
          backgroundImage:
            'linear-gradient(110deg, transparent 10%, rgba(' +
            theme.vars.palette.primary.mainChannel +
            ' / 0.10))',
        })}
      >
        <Stack
          sx={{
            gap: 1,
            alignItems: { xs: 'center', sm: 'flex-start' },
            textAlign: { xs: 'center', sm: 'left' },
          }}
        >
          <Typography component="h3" variant="h4">
            Cadastre seu primeiro produto
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Defina o preço e a quantidade em estoque para começar a vender.
          </Typography>
          <Button
            variant="contained"
            size="large"
            color="primary"
            sx={{ mt: 1.5 }}
            startIcon={<Iconify icon="mingcute:add-line" />}
            onClick={() => novo()}
          >
            Novo produto
          </Button>
        </Stack>
        <Vitrine />
      </Card>
      <Box>
        <Typography variant="subtitle1" component="h3" sx={{ mb: 1.5 }}>
          Cadastro rápido
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gap: 1.5,
            gridTemplateColumns: { xs: 'repeat(2,minmax(0,1fr))', md: 'repeat(4,minmax(0,1fr))' },
          }}
        >
          {sugestoes.map(([chave, nome, valor]) => (
            <ButtonBase
              key={chave}
              onClick={() => novo(valor)}
              aria-label={'Cadastrar ' + valor}
              sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                p: { xs: 1.5, sm: 2 },
                gap: 1.5,
                justifyContent: 'flex-start',
                flexDirection: { xs: 'column', sm: 'row' },
                textAlign: { sm: 'left' },
                bgcolor: 'background.paper',
                typography: 'subtitle2',
                '&:hover,&.Mui-focusVisible': {
                  borderColor: 'primary.main',
                  color: 'primary.main',
                  bgcolor: 'action.hover',
                },
              }}
            >
              <Miniatura nome={nome} />
              {nome}
              <Iconify
                icon="mingcute:add-line"
                width={18}
                sx={{
                  ml: 'auto',
                  display: { xs: 'none', sm: 'inline-flex' },
                  color: 'text.secondary',
                }}
              />
            </ButtonBase>
          ))}
        </Box>
      </Box>
    </Stack>
  );
}

function Linha({ produto: p, abrir }: { produto: Produto; abrir: (janela: Janela) => void }) {
  const historico = () => abrir({ tipo: 'historico', produto: p });
  const ajustar = () => abrir({ tipo: 'ajuste', produto: p });
  return (
    <Box
      component="article"
      aria-label={p.nome}
      sx={{
        display: 'grid',
        gridTemplateColumns: colunas,
        alignItems: 'center',
        px: { xs: 2, md: 2.5 },
        py: 1.5,
        gap: { xs: 1, md: 2 },
        borderBottom: '1px dashed',
        borderColor: 'divider',
        '&:last-child': { border: 0 },
        '&:hover': { bgcolor: 'action.hover' },
      }}
    >
      <ButtonBase
        onClick={historico}
        aria-label={'Movimentações de ' + p.nome}
        sx={{
          gap: 1.5,
          gridColumn: { xs: '1/-1', md: 'auto' },
          minWidth: 0,
          justifySelf: 'start',
          textAlign: 'left',
          borderRadius: 1,
          '&:hover,&.Mui-focusVisible': { color: 'primary.main', textDecoration: 'underline' },
        }}
      >
        <Miniatura nome={p.nome} />
        <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          <Typography variant="subtitle2">{p.nome}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ display: { md: 'none' } }}>
            {moedaLoja(p.precoCentavos)}
          </Typography>
        </Box>
      </ButtonBase>
      <Typography
        variant="body2"
        sx={{ display: { xs: 'none', md: 'block' }, fontVariantNumeric: 'tabular-nums' }}
      >
        {moedaLoja(p.precoCentavos)}
      </Typography>
      <Box>
        <Label color={p.saldo ? 'success' : 'warning'}>
          {p.saldo ? p.saldo + ' un.' : 'Esgotado'}
        </Label>
      </Box>
      <Stack direction="row" sx={{ gap: 1, justifyContent: 'flex-end', alignItems: 'center' }}>
        {p.saldo ? (
          <Button
            color="primary"
            variant="soft"
            onClick={() => abrir({ tipo: 'venda', produto: p })}
          >
            Vender
          </Button>
        ) : (
          <Button color="primary" variant="soft" onClick={ajustar}>
            Dar entrada
          </Button>
        )}
        <MenuAcoes
          nome={'Opções de ' + p.nome}
          opcoes={[
            { rotulo: 'Ajustar estoque', icone: 'solar:archive-down-linear', executar: ajustar },
            { rotulo: 'Movimentações', icone: 'solar:history-bold', executar: historico },
            {
              rotulo: 'Editar produto',
              icone: 'solar:pen-2-linear',
              executar: () => abrir({ tipo: 'cadastro', produto: p }),
            },
          ]}
        />
      </Stack>
    </Box>
  );
}
