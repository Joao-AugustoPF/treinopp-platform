import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Chip,
  Stack,
  Alert,
  Button,
  Checkbox,
  TextField,
  Typography,
  ToggleButton,
  LinearProgress,
  FormControlLabel,
  ToggleButtonGroup,
} from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { CampoReais } from 'src/components/campos-br/campo-reais';

import { Erro, Paginas } from '../gestao/consulta';
import { Miniatura, sugestoes } from './ilustracao';
import { VazioCentral, JanelaCentral } from '../layout';
import { paginaLoja, useListaLoja, type AcaoLoja, type ContextoLoja } from './apoio';
import { dataLoja, moedaLoja, reaisDigitados, decimalCentavos, saldoAposAjuste } from './regras';

type Produto = Api['ProdutoLoja'];
type Props = { acao: AcaoLoja; fechar: () => void };

export function CadastroProduto({
  produto,
  sugestao = '',
  acao,
  fechar,
  entrada,
}: Props & { produto?: Produto; sugestao?: string; entrada: (p: Produto) => void }) {
  const inicial = produto?.nome ?? sugestao;
  const valor = produto ? reaisDigitados(produto.precoCentavos) : '';
  const [nome, mudarNome] = useState(inicial);
  const [preco, mudarPreco] = useState(valor);
  const [continuar, setContinuar] = useState(true);
  const centavos = decimalCentavos(preco);
  const nomeLongo = Array.from(nome.trim()).length > 160;
  const valido =
    nome.trim() && !nomeLongo && centavos !== null && centavos > 0 && centavos <= 1000000000;
  const mudou =
    nome.trim() !== inicial ||
    (preco !== valor && (centavos === null || centavos !== decimalCentavos(valor)));
  async function salvar() {
    if (!valido || !centavos || acao.ocupado) return;
    const body = { nome: nome.trim(), precoCentavos: centavos };
    const resposta = await acao.executar(
      produto ? '/produtos/' + produto.id : '/produtos',
      body,
      produto ? 'PUT' : 'POST',
      false,
      produto ? 'Produto atualizado.' : 'Produto cadastrado.'
    );
    if (!resposta) return;
    if (!produto && continuar && resposta.id) entrada({ ...body, id: resposta.id, saldo: 0 });
    else fechar();
  }
  return (
    <JanelaCentral
      titulo={produto ? 'Editar produto' : 'Novo produto'}
      icone="solar:tag-price-bold-duotone"
      ocupado={acao.ocupado}
      alterado={mudou}
      fechar={fechar}
      acao={
        <Button
          variant="contained"
          color="primary"
          loading={acao.ocupado}
          disabled={!valido || (!!produto && !mudou)}
          onClick={salvar}
        >
          {produto ? 'Salvar alterações' : continuar ? 'Salvar e dar entrada' : 'Cadastrar produto'}
        </Button>
      }
    >
      <TextField
        autoFocus={!sugestao}
        required
        fullWidth
        label="Nome do produto"
        value={nome}
        placeholder="Ex. Água mineral 500 ml"
        onChange={(e) => mudarNome(e.target.value)}
        error={nomeLongo}
        helperText={nomeLongo ? 'Use até 160 caracteres.' : undefined}
      />
      {!produto && !nome && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
          {sugestoes.map(([chave, rotulo, valorProduto]) => (
            <Chip
              variant="soft"
              key={chave}
              label={rotulo}
              onClick={() => mudarNome(valorProduto)}
            />
          ))}
        </Stack>
      )}
      <CampoReais
        label="Preço de venda"
        value={preco}
        onChange={mudarPreco}
        error={!!preco && (!centavos || centavos > 1000000000)}
      />
      {!!centavos && centavos > 1000000000 && (
        <Alert severity="warning">Preço máximo de R$ 10.000.000,00.</Alert>
      )}
      {!produto && (
        <FormControlLabel
          control={
            <Checkbox checked={continuar} onChange={(e) => setContinuar(e.target.checked)} />
          }
          label="Informar estoque inicial na próxima etapa"
        />
      )}
      {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
    </JanelaCentral>
  );
}

export function ResumoProduto({ produto }: { produto: Produto }) {
  return (
    <Stack
      direction="row"
      sx={{
        alignItems: 'center',
        gap: 1.5,
        bgcolor: 'background.neutral',
        p: 1.5,
        borderRadius: 1.5,
      }}
    >
      <Miniatura nome={produto.nome} />
      <Box sx={{ minWidth: 0, overflowWrap: 'anywhere', flex: 1 }}>
        <Typography variant="subtitle1">{produto.nome}</Typography>
        <Typography variant="body2" color="text.secondary">
          {moedaLoja(produto.precoCentavos)} por unidade
        </Typography>
      </Box>
      <Label color={produto.saldo ? 'success' : 'warning'}>{produto.saldo} un.</Label>
    </Stack>
  );
}

export function AjusteProduto({
  produto,
  novo,
  acao,
  fechar,
}: Props & { produto: Produto; novo: boolean }) {
  const [entrada, trocar] = useState(true);
  const [quantidade, alterar] = useState('');
  const inicial = novo ? 'Estoque inicial' : '';
  const [motivo, setMotivo] = useState(inicial);
  const proximo = saldoAposAjuste(produto.saldo, quantidade, entrada);
  const motivoLongo = Array.from(motivo.trim()).length > 500;
  const valido = proximo !== null && !!motivo.trim() && !motivoLongo;
  async function salvar() {
    if (!valido || proximo === null) return;
    const ok = await acao.executar(
      '/produtos/' + produto.id + '/movimentacoes',
      { variacao: proximo - produto.saldo, motivo: motivo.trim() },
      'POST',
      true,
      entrada ? 'Entrada registrada.' : 'Saída registrada.'
    );
    if (ok) fechar();
  }
  return (
    <JanelaCentral
      titulo={novo ? 'Estoque inicial' : 'Ajustar estoque'}
      icone="solar:archive-bold"
      ocupado={acao.ocupado}
      fechar={fechar}
      alterado={!!quantidade || motivo !== inicial}
      acao={
        <Button
          color="primary"
          variant="contained"
          disabled={!valido}
          loading={acao.ocupado}
          onClick={salvar}
        >
          {entrada ? 'Registrar entrada' : 'Registrar saída'}
        </Button>
      }
    >
      <ResumoProduto produto={produto} />
      {novo ? (
        <Typography variant="body2" color="text.secondary">
          Produto salvo. Você também pode dar entrada depois.
        </Typography>
      ) : (
        <ToggleButtonGroup
          fullWidth
          exclusive
          color="primary"
          aria-label="Tipo de ajuste"
          value={entrada ? 'entrada' : 'saida'}
          onChange={(_, v) => {
            if (v) trocar(v === 'entrada');
          }}
        >
          <ToggleButton value="entrada">
            <Iconify icon="solar:archive-down-linear" sx={{ mr: 1 }} />
            Entrada
          </ToggleButton>
          <ToggleButton value="saida" disabled={!produto.saldo}>
            <Iconify icon="solar:arrow-up-linear" sx={{ mr: 1 }} />
            Saída
          </ToggleButton>
        </ToggleButtonGroup>
      )}
      <TextField
        autoFocus
        required
        label="Quantidade"
        value={quantidade}
        onChange={(e) => alterar(e.target.value)}
        slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        error={!!quantidade && proximo === null}
        helperText={
          quantidade && proximo === null
            ? !entrada && Number(quantidade) > produto.saldo
              ? 'A saída supera o saldo disponível.'
              : 'Informe unidades inteiras dentro do limite de estoque.'
            : undefined
        }
      />
      <TextField
        label="Motivo do ajuste"
        required
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        placeholder={entrada ? 'Ex. Reposição do fornecedor' : 'Ex. Produto avariado'}
        error={motivoLongo}
        helperText={motivoLongo ? 'Use até 500 caracteres.' : undefined}
      />
      {proximo !== null && (
        <Stack
          direction="row"
          role="status"
          sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}
        >
          <Typography variant="subtitle2">Saldo previsto</Typography>
          <Typography variant="h6">
            {produto.saldo} → {proximo} un.
          </Typography>
        </Stack>
      )}
      {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
    </JanelaCentral>
  );
}

export function MovimentosProduto({
  produto,
  ctx,
  ajustar,
  fechar,
}: {
  produto: Produto;
  ctx: ContextoLoja;
  ajustar: () => void;
  fechar: () => void;
}) {
  const [page, mudar] = useState(0);
  const { data, error, mutate } = useListaLoja<Api['PaginaMovimentosLoja']>(
    ctx,
    '/produtos/' + produto.id + '/movimentacoes' + paginaLoja(page)
  );
  return (
    <JanelaCentral
      titulo="Movimentações"
      icone="solar:history-bold"
      fechar={fechar}
      acao={
        <Button variant="contained" color="primary" onClick={ajustar}>
          Ajustar estoque
        </Button>
      }
    >
      <ResumoProduto produto={produto} />
      {error ? (
        <Erro erro={error} repetir={mutate} />
      ) : !data ? (
        <LinearProgress aria-label="Carregando movimentações" />
      ) : (
        <>
          {!data.items.length && (
            <VazioCentral titulo="Nenhuma movimentação" icone="solar:history-bold" />
          )}
          {data.items.map((m) => (
            <Stack key={m.id} direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
              <Label color={m.variacao > 0 ? 'success' : 'warning'}>
                {m.variacao > 0 ? '+' : ''}
                {m.variacao}
              </Label>
              <Box sx={{ overflowWrap: 'anywhere' }}>
                <Typography variant="subtitle2">{m.motivo}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {m.vendaId ? 'Venda #' + m.vendaId : m.variacao > 0 ? 'Entrada' : 'Saída'} ·{' '}
                  {dataLoja(m.criadaEm, ctx.fuso)}
                </Typography>
              </Box>
            </Stack>
          ))}
          <Paginas page={page} total={data.total} mudar={mudar} />
        </>
      )}
    </JanelaCentral>
  );
}
