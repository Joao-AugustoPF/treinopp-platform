'use client';

import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Switch,
  MenuItem,
  Checkbox,
  TextField,
  Pagination,
  Typography,
  CardContent,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { pages, academyPath } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { EmptyContent } from 'src/components/empty-content';

import { ResumoEmissor } from './resumo-emissor';
import { DocumentoNota } from './documento-nota';
import { CadastroEmissor } from './cadastro-emissor';
import { mensagemFinanceira } from '../financeiro/erros';
import { formatarCompetencia } from '../gym-plans/financeiro-regras';
import { moeda, acaoNota, tamanhoPagina, situacoesNotas } from './caixa-regras';
import { salvarFiscal, consultarNotas, consultarFiscal, reprocessarNota } from './caixa-dados';

import type { SituacaoNota } from './caixa-regras';

type Contexto = { conta: string; academia: string; papel: string };

const colunasNotas =
  'minmax(0, 2fr) minmax(90px, 1fr) minmax(100px, 1fr) minmax(90px, 1fr) minmax(80px, 1fr)';

export function FiscalView(props: Contexto) {
  return (
    <Stack spacing={3}>
      <ConfiguracaoFiscal {...props} />
      <NotasFiscais {...props} />
    </Stack>
  );
}

function ConfiguracaoFiscal({ conta, academia, papel }: Contexto) {
  const [aberto, setAberto] = useState(false);
  const [salvo, setSalvo] = useState(false);
  const config = useSWR(['fiscal-config', conta, academia, papel], () => consultarFiscal(academia));
  const planos = useSWR(['fiscal-planos', conta, academia, papel], () =>
    pages<Api['Plano']>(academyPath(academia, '/planos?ativo=true'))
  );
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          {config.isLoading && <Typography>Consultando configuração…</Typography>}
          {config.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => config.mutate()}>Repetir</Button>}
            >
              {mensagemFinanceira(config.error)}
            </Alert>
          )}
          {salvo && (
            <Alert severity="success" onClose={() => setSalvo(false)}>
              Cadastro salvo. A emissão continua desativada.
            </Alert>
          )}
          {config.data && (
            <ResumoEmissor
              config={config.data}
              semPlanos={!planos.error && !planos.isLoading && planos.data?.length === 0}
              abrir={() => {
                setAberto(true);
                setSalvo(false);
              }}
            />
          )}
          {aberto && config.data && (
            <CadastroEmissor
              academia={academia}
              anterior={config.data.prestador}
              producao={!!config.data.producaoPainel}
              fechar={() => setAberto(false)}
              salvo={() => {
                setAberto(false);
                setSalvo(true);
                void config.mutate();
              }}
            />
          )}
          {config.data && (config.data.disponivel || config.data.requerReativacao) && (
            <FormularioFiscal
              key={JSON.stringify(config.data)}
              config={config.data}
              planos={planos.data ?? []}
              erroPlanos={planos.error}
              repetirPlanos={() => planos.mutate()}
              carregandoPlanos={planos.isLoading}
              salvar={async (dados) => {
                const resposta = await salvarFiscal(academia, dados);
                setSalvo(false);
                await config.mutate(resposta, { revalidate: false });
              }}
            />
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

function FormularioFiscal({
  config,
  planos,
  erroPlanos,
  repetirPlanos,
  carregandoPlanos,
  salvar,
}: {
  config: Api['ConfiguracaoFiscal'];
  planos: Api['Plano'][];
  erroPlanos: unknown;
  repetirPlanos: () => void;
  carregandoPlanos: boolean;
  salvar: (dados: Api['EntradaConfiguracaoFiscal']) => Promise<void>;
}) {
  const [ativa, setAtiva] = useState(config.ativa);
  const [selecionados, setSelecionados] = useState<number[]>(config.planosIds);
  const [confirmar, setConfirmar] = useState(false);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  function marcar(id: number) {
    setSelecionados((atuais) =>
      atuais.includes(id) ? atuais.filter((p) => p !== id) : [...atuais, id]
    );
  }
  const mudou =
    config.requerReativacao ||
    ativa !== config.ativa ||
    selecionados.length !== config.planosIds.length ||
    selecionados.some((id) => !config.planosIds.includes(id));
  const planosValidos =
    selecionados.length > 0 && selecionados.every((id) => planos.some((p) => p.id === id));
  async function executar() {
    if (trava.current) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    try {
      await salvar({ ativa, planosIds: ativa ? selecionados : [] });
      setConfirmar(false);
    } catch (e) {
      setErro(mensagemFinanceira(e));
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  return (
    <>
      <Typography variant="body2" color="text.secondary">
        Novos pagamentos confirmados dos planos selecionados entram na fila de emissão, inclusive
        baixas manuais. Confira o nome e o CPF do aluno.
      </Typography>
      {config.requerReativacao && (
        <Alert severity="warning">
          O perfil fiscal mudou ou está indisponível. Confira o emissor antes de reativar.
        </Alert>
      )}
      <FormControlLabel
        control={
          <Switch
            checked={ativa}
            disabled={!config.disponivel && !ativa}
            onChange={(e) => setAtiva(e.target.checked)}
          />
        }
        label="Emissão automática ativa"
      />
      {ativa && (
        <>
          <Typography variant="subtitle2">Planos elegíveis</Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
              gap: 1,
              overflowWrap: 'anywhere',
            }}
          >
            {carregandoPlanos && <Typography>Consultando planos…</Typography>}
            {!!erroPlanos && (
              <Alert severity="error" action={<Button onClick={repetirPlanos}>Repetir</Button>}>
                {mensagemFinanceira(erroPlanos)}
              </Alert>
            )}
            {!carregandoPlanos && !erroPlanos && !planos.length && (
              <Typography color="text.secondary">Nenhum plano ativo disponível.</Typography>
            )}
            {planos.map((p) => (
              <FormControlLabel
                key={p.id}
                control={
                  <Checkbox checked={selecionados.includes(p.id)} onChange={() => marcar(p.id)} />
                }
                label={p.nome + ' · ' + moeda(p.valorCentavos)}
              />
            ))}
            {selecionados
              .filter((id) => !planos.some((p) => p.id === id))
              .map((id) => (
                <FormControlLabel
                  key={id}
                  control={<Checkbox checked onChange={() => marcar(id)} />}
                  label={'Plano #' + id + ' indisponível'}
                />
              ))}
          </Box>
        </>
      )}
      <Button
        variant="contained"
        sx={{ alignSelf: 'flex-start' }}
        disabled={
          !mudou ||
          ocupado ||
          (ativa && (!config.disponivel || !planosValidos || !!erroPlanos || carregandoPlanos))
        }
        onClick={() => {
          setErro('');
          setConfirmar(true);
        }}
      >
        {config.requerReativacao && !ativa ? 'Desativar emissão anterior' : 'Revisar alteração'}
      </Button>
      <Dialog
        open={confirmar}
        onClose={() => !ocupado && setConfirmar(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          {ativa
            ? config.ativa
              ? 'Atualizar os planos da emissão?'
              : 'Ativar emissão automática?'
            : 'Desativar emissão automática?'}
        </DialogTitle>
        <DialogContent>
          {erro && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {erro}
            </Alert>
          )}
          <Typography>
            {ativa
              ? 'Novos pagamentos dos planos selecionados poderão gerar notas fiscais automaticamente em ' +
                (config.ambiente === 'producao' ? 'produção.' : 'homologação (testes).')
              : 'Novos pagamentos deixarão de gerar notas. As notas já na fila continuarão em processamento.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={ocupado} onClick={() => setConfirmar(false)}>
            Voltar
          </Button>
          <Button variant="contained" disabled={ocupado} onClick={executar}>
            Confirmar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function NotasFiscais({ conta, academia, papel }: Contexto) {
  const [pagina, setPagina] = useState(0);
  const [situacao, setSituacao] = useState<SituacaoNota | ''>('');
  const [selecionada, setSelecionada] = useState<Api['NotaFiscal'] | null>(null);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [falhaAtualizacao, setFalhaAtualizacao] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const trava = useRef(false);
  const notas = useSWR(['fiscal-notas', conta, academia, papel, pagina, situacao], () =>
    consultarNotas(academia, pagina, situacao)
  );
  async function executar() {
    if (!selecionada || trava.current || !acaoNota(selecionada)) return;
    trava.current = true;
    setOcupado(true);
    setErro('');
    setMensagem('');
    setFalhaAtualizacao('');
    try {
      const resultado = await reprocessarNota(academia, selecionada.id);
      setSelecionada(null);
      setMensagem('Situação atualizada · ' + situacoesNotas[resultado.situacao]);
      try {
        await notas.mutate();
      } catch (e) {
        setFalhaAtualizacao('Não foi possível atualizar a lista. ' + mensagemFinanceira(e));
      }
    } catch (e) {
      setErro(mensagemFinanceira(e));
    } finally {
      trava.current = false;
      setOcupado(false);
    }
  }
  return (
    <Card>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' }, gap: 2 }}
          >
            <Typography variant="h6">Notas fiscais</Typography>
            <TextField
              select
              label="Situação"
              value={situacao}
              sx={{ width: { xs: '100%', sm: 240 }, flexShrink: 0 }}
              slotProps={{
                inputLabel: { shrink: true },
                select: {
                  displayEmpty: true,
                  renderValue: (valor) => (valor ? situacoesNotas[valor as SituacaoNota] : 'Todas'),
                },
              }}
              onChange={(e) => {
                const valor = e.target.value;
                if (!valor || Object.hasOwn(situacoesNotas, valor)) {
                  setSituacao(valor as SituacaoNota | '');
                  setPagina(0);
                }
              }}
            >
              <MenuItem value="">Todas</MenuItem>
              {Object.entries(situacoesNotas).map(([valor, label]) => (
                <MenuItem key={valor} value={valor}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
          {notas.isLoading && <Typography>Consultando notas…</Typography>}
          {notas.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => notas.mutate()}>Repetir</Button>}
            >
              {mensagemFinanceira(notas.error)}
            </Alert>
          )}
          {mensagem && <Alert severity="info">{mensagem}</Alert>}
          {falhaAtualizacao && <Alert severity="warning">{falhaAtualizacao}</Alert>}
          {notas.data?.items.length === 0 && (
            <EmptyContent
              filled
              title="Nenhuma nota encontrada."
              description="Confira o filtro de situação ou aguarde novas notas."
              sx={{ py: 3 }}
            />
          )}
          {!!notas.data?.items.length && (
            <Box
              sx={{
                display: { xs: 'none', lg: 'grid' },
                gridTemplateColumns: colunasNotas,
                gap: 2,
                px: 2,
                py: 1,
                bgcolor: 'action.hover',
                borderRadius: 1,
              }}
            >
              {['Pagamento e aluno', 'Competência', 'Situação', 'Valor', 'Ação'].map((titulo) => (
                <Typography key={titulo} variant="caption" color="text.secondary">
                  {titulo}
                </Typography>
              ))}
            </Box>
          )}
          {notas.data?.items.map((n) => (
            <Box
              key={n.id}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: colunasNotas },
                gap: { xs: 1, lg: 2 },
                alignItems: 'center',
                borderBottom: 1,
                borderColor: 'divider',
                px: { xs: 0, lg: 2 },
                py: 1.5,
                overflowWrap: 'anywhere',
              }}
            >
              <Box>
                <Typography variant="subtitle2">Pagamento #{n.pagamentoId}</Typography>
                <Typography variant="body2" color="text.secondary">
                  Aluno #{n.alunoId}
                </Typography>
              </Box>
              <Typography variant="body2">{formatarCompetencia(n.competencia)}</Typography>
              <Box>
                <Label
                  color={
                    n.precisaRevisao || n.situacao === 'rejeitada' || n.situacao === 'bloqueada'
                      ? 'warning'
                      : n.situacao === 'emitida'
                        ? 'success'
                        : 'default'
                  }
                >
                  {situacoesNotas[n.situacao]}
                </Label>
                {n.ambiente && (
                  <Typography sx={{ display: 'block' }} variant="caption">
                    {n.ambiente === 'producao' ? 'Produção' : 'Homologação'}
                  </Typography>
                )}
              </Box>
              <Typography variant="subtitle2">{moeda(n.valorCentavos)}</Typography>
              <Box>
                {acaoNota(n) && (
                  <Button
                    size="small"
                    onClick={() => {
                      setErro('');
                      setMensagem('');
                      setSelecionada(n);
                    }}
                  >
                    {acaoNota(n)}
                  </Button>
                )}
              </Box>
              {(n.precisaRevisao || n.chave || n.orientacao) && (
                <Box sx={{ gridColumn: '1 / -1' }}>
                  {n.precisaRevisao && (
                    <Alert severity="warning">
                      Revisão necessária. {n.orientacao || 'Confira a situação junto ao emissor.'}
                    </Alert>
                  )}
                  {n.chave && <DocumentoNota academia={academia} notaId={n.id} chave={n.chave} />}
                  {!n.precisaRevisao && n.orientacao && (
                    <Typography variant="body2" color="text.secondary">
                      {n.orientacao}
                    </Typography>
                  )}
                </Box>
              )}
            </Box>
          ))}
          {!!notas.data && notas.data.total > tamanhoPagina && (
            <Pagination
              aria-label="Páginas de notas fiscais"
              size="small"
              page={pagina + 1}
              count={Math.ceil(notas.data.total / tamanhoPagina)}
              onChange={(_, p) => setPagina(p - 1)}
            />
          )}
          <Dialog
            open={!!selecionada}
            onClose={() => !ocupado && setSelecionada(null)}
            fullWidth
            maxWidth="xs"
          >
            <DialogTitle>{selecionada && acaoNota(selecionada)} nota fiscal?</DialogTitle>
            <DialogContent>
              {erro && (
                <Alert severity="error" sx={{ mb: 1 }}>
                  {erro}
                </Alert>
              )}
              <Typography>
                A situação será conferida antes de qualquer novo envio ao emissor.
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button disabled={ocupado} onClick={() => setSelecionada(null)}>
                Voltar
              </Button>
              <Button variant="contained" disabled={ocupado} onClick={executar}>
                Confirmar
              </Button>
            </DialogActions>
          </Dialog>
        </Stack>
      </CardContent>
    </Card>
  );
}
