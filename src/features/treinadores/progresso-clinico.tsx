'use client';

import type { Api } from 'src/lib/treinopp';

import { useRef, useState } from 'react';

import {
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  IconButton,
  CardHeader,
  Typography,
  CardContent,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { horarioLocal, instanteDaAcademia } from 'src/lib/horarios';

import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { EstadoDados } from './treinador-ui';
import { ExportarAvaliacao } from './avaliacao-fisica-pdf';
import { useAcaoTreinadores, useDadosTreinadores } from './treinadores-dados';
import {
  metricaParaApi,
  erroTreinadores,
  metricasFisicas,
  validarMetricas,
  horarioEmPortugues,
} from './treinadores-regras';

type TipoMetrica = Api['MetricaFisicaEntrada']['tipo'];
type LinhaMetrica = { tipo: TipoMetrica; valor: string };

function numeroVisivel(valor: number) {
  return new Intl.NumberFormat('pt-BR', { maximumSignificantDigits: 21 }).format(valor);
}

function unidadeVisivel(unidade: string) {
  return (
    ({ 'kg/m2': 'kg/m²', nivel: 'nível', razao: 'razão' } as Record<string, string>)[unidade] ??
    unidade
  );
}

function RegistroClinico({
  alunoId,
  fuso,
  fisica,
  fechar,
}: {
  alunoId: number;
  fuso: string;
  fisica: boolean;
  fechar: () => void;
}) {
  const [data, setData] = useState(() => horarioLocal(new Date(), fuso));
  const [linhas, setLinhas] = useState<LinhaMetrica[]>([{ tipo: 'weight', valor: '' }]);
  const [observacoes, setObservacoes] = useState('');
  const [erro, setErro] = useState('');
  const [linhaInvalida, setLinhaInvalida] = useState<number | null>(null);
  const camposValor = useRef<(HTMLInputElement | null)[]>([]);
  const disponivel = (['height', ...Object.keys(metricasFisicas)] as TipoMetrica[]).find(
    (tipo) => !linhas.some((linha) => linha.tipo === tipo)
  );
  const [salvando, setSalvando] = useState(false);
  const acao = useAcaoTreinadores();
  const alterar = (i: number, linha: LinhaMetrica) =>
    setLinhas((p) => p.map((v, n) => (n === i ? linha : v)));
  const salvar = async (event: React.FormEvent) => {
    event.preventDefault();
    setErro('');
    setLinhaInvalida(null);
    try {
      const instante = instanteDaAcademia(data, fuso);
      if (Date.parse(instante) > Date.now()) throw new Error('A data não pode estar no futuro.');
      const metricas = [];
      for (const [i, linha] of linhas.entries()) {
        try {
          metricas.push(metricaParaApi(linha.tipo, linha.valor));
        } catch {
          setLinhaInvalida(i);
          camposValor.current[i]?.focus();
          return;
        }
      }
      if (!validarMetricas(metricas)) throw new Error('Revise os valores e tipos das medidas.');
      setSalvando(true);
      const caminho = '/alunos/' + alunoId;
      if (fisica) {
        await acao(caminho + '/avaliacoes-fisicas', 'POST', {
          data: instante,
          metricas,
          observacoes: observacoes.trim(),
        });
      } else {
        await acao(caminho + '/metricas', 'POST', { ...metricas[0], registradoEm: instante });
      }
      fechar();
    } catch (e) {
      setErro(erroTreinadores(e));
    } finally {
      setSalvando(false);
    }
  };
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      onClose={salvando ? undefined : fechar}
      slotProps={{
        paper: {
          sx: { m: { xs: 2, sm: 4 }, width: { xs: 'calc(100% - 32px)', sm: 'calc(100% - 64px)' } },
        },
      }}
    >
      <Stack component="form" onSubmit={salvar} noValidate sx={{ minHeight: 0 }}>
        <DialogTitle sx={{ flexShrink: 0 }}>
          {fisica ? 'Registrar avaliação física' : 'Registrar métrica'}
        </DialogTitle>
        <DialogContent dividers sx={{ minHeight: 0, overflowY: 'auto', px: { xs: 2, sm: 3 } }}>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {erro && <Alert severity="error">{erro}</Alert>}
            <Typography color="text.secondary">Fuso da academia · {fuso}</Typography>
            <CampoData
              tipo="dataHora"
              label="Data e hora"
              value={data}
              onChange={(valor) => setData(valor)}
              required
            />
            {linhas.map((linha, i) => (
              <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                <TextField
                  select
                  label="Medida"
                  value={linha.tipo}
                  onChange={(e) => {
                    const tipo = e.target.value;
                    if (Object.hasOwn(metricasFisicas, tipo)) {
                      if (linhaInvalida === i) setLinhaInvalida(null);
                      alterar(i, { ...linha, tipo: tipo as TipoMetrica });
                    }
                  }}
                  sx={{ minWidth: 180 }}
                >
                  {Object.entries(metricasFisicas).map(([tipo, [nome]]) => (
                    <MenuItem
                      key={tipo}
                      value={tipo}
                      disabled={linhas.some((outra, n) => n !== i && outra.tipo === tipo)}
                    >
                      {nome}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label={'Valor (' + unidadeVisivel(metricasFisicas[linha.tipo][1]) + ')'}
                  value={linha.valor}
                  required
                  inputRef={(el: HTMLInputElement | null) => {
                    camposValor.current[i] = el;
                  }}
                  error={linhaInvalida === i}
                  helperText={
                    linhaInvalida === i
                      ? metricasFisicas[linha.tipo][1] === '%'
                        ? 'Informe um percentual maior que 0 e até 100.'
                        : 'Informe uma medida positiva válida.'
                      : undefined
                  }
                  slotProps={{ htmlInput: { inputMode: 'decimal' } }}
                  onChange={(e) => {
                    setLinhaInvalida(null);
                    alterar(i, { ...linha, valor: e.target.value });
                  }}
                />
                {fisica && linhas.length > 1 && (
                  <IconButton
                    aria-label={'Remover ' + metricasFisicas[linha.tipo][0]}
                    onClick={() => {
                      setLinhaInvalida((atual) =>
                        atual === null || atual === i ? null : atual > i ? atual - 1 : atual
                      );
                      setLinhas((p) => p.filter((_, n) => n !== i));
                    }}
                  >
                    <Iconify icon="solar:trash-bin-trash-bold" />
                  </IconButton>
                )}
              </Stack>
            ))}
            {fisica && (
              <>
                <Button
                  disabled={!disponivel}
                  startIcon={<Iconify icon="solar:add-linear" />}
                  onClick={() =>
                    disponivel && setLinhas((p) => [...p, { tipo: disponivel, valor: '' }])
                  }
                >
                  Adicionar medida
                </Button>
                <TextField
                  label="Observações"
                  multiline
                  value={observacoes}
                  onChange={(e) => setObservacoes(e.target.value)}
                  slotProps={{ htmlInput: { maxLength: 4000 } }}
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ flexShrink: 0, px: { xs: 2, sm: 3 }, py: 2 }}>
          <Button onClick={fechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button type="submit" variant="contained" disabled={salvando}>
            Salvar
          </Button>
        </DialogActions>
      </Stack>
    </Dialog>
  );
}

export function ProgressoClinico({ alunoId, fuso }: { alunoId: number; fuso: string }) {
  const [registro, setRegistro] = useState<'metrica' | 'fisica' | null>(null);
  const [paginaM, setPaginaM] = useState(0);
  const [paginaA, setPaginaA] = useState(0);
  const base = '/alunos/' + alunoId;
  const m = useDadosTreinadores<Api['PaginaMetrica']>(
    base + '/metricas?page=' + paginaM + '&pageSize=10'
  );
  const a = useDadosTreinadores<Api['PaginaAvaliacaoFisica']>(
    base + '/avaliacoes-fisicas?page=' + paginaA + '&pageSize=10'
  );
  return (
    <Stack spacing={2}>
      <Card>
        <CardHeader
          title="Métricas físicas"
          sx={{ gap: 1, flexWrap: 'wrap', '& .MuiCardHeader-action': { m: 0 } }}
          action={
            <Button
              variant="soft"
              color="primary"
              startIcon={<Iconify icon="solar:add-linear" />}
              onClick={() => setRegistro('metrica')}
            >
              Nova métrica
            </Button>
          }
        />
        <CardContent>
          <EstadoDados loading={m.isLoading} error={m.error} retry={() => void m.mutate()} />
          {!m.error &&
            m.data &&
            (m.data.items.length ? (
              m.data.items.map((v) => (
                <Stack
                  direction="row"
                  key={v.id}
                  sx={{
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                    py: 1.5,
                    borderBottom: 1,
                    borderColor: 'divider',
                  }}
                >
                  <Stack>
                    <Typography variant="subtitle2">{metricasFisicas[v.tipo][0]}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {horarioEmPortugues(horarioLocal(v.registradoEm, fuso))}
                    </Typography>
                  </Stack>
                  <Typography variant="h6">
                    {numeroVisivel(v.valor)}{' '}
                    <Typography component="span" variant="body2" color="text.secondary">
                      {unidadeVisivel(v.unidade)}
                    </Typography>
                  </Typography>
                </Stack>
              ))
            ) : (
              <Typography>Nenhuma métrica registrada.</Typography>
            ))}
          {(paginaM > 0 || (m.data?.total ?? 0) > 10) && (
            <Stack direction="row">
              <Button disabled={!paginaM} onClick={() => setPaginaM((p) => p - 1)}>
                Anterior
              </Button>
              <Button
                disabled={!m.data || (paginaM + 1) * 10 >= m.data.total}
                onClick={() => setPaginaM((p) => p + 1)}
              >
                Próxima
              </Button>
            </Stack>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader
          title="Avaliações físicas"
          sx={{ gap: 1, flexWrap: 'wrap', '& .MuiCardHeader-action': { m: 0 } }}
          action={
            <Button
              variant="soft"
              color="primary"
              startIcon={<Iconify icon="solar:add-linear" />}
              onClick={() => setRegistro('fisica')}
            >
              Registrar avaliação física
            </Button>
          }
        />
        <CardContent>
          <EstadoDados loading={a.isLoading} error={a.error} retry={() => void a.mutate()} />
          {!a.error &&
            a.data &&
            (a.data.items.length ? (
              a.data.items.map((v) => (
                <Stack
                  key={v.id}
                  sx={{
                    py: 2,
                    gap: 1,
                    borderBottom: 1,
                    borderColor: 'divider',
                    overflowWrap: 'anywhere',
                  }}
                >
                  <Typography variant="subtitle2">
                    {horarioEmPortugues(horarioLocal(v.data, fuso))}
                  </Typography>
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1.5 }}>
                    {v.metricas.map((mtr) => (
                      <Stack
                        key={mtr.id}
                        spacing={0.25}
                        sx={{
                          p: 1.5,
                          borderRadius: 1.5,
                          bgcolor: 'background.neutral',
                          minWidth: 132,
                        }}
                      >
                        <Typography variant="caption" color="text.secondary">
                          {metricasFisicas[mtr.tipo][0]}
                        </Typography>
                        <Typography variant="subtitle1">
                          {numeroVisivel(mtr.valor)} {unidadeVisivel(mtr.unidade)}
                        </Typography>
                      </Stack>
                    ))}
                  </Stack>
                  {v.observacoes && <Typography>{v.observacoes}</Typography>}
                  <ExportarAvaliacao avaliacao={v} fuso={fuso} />
                </Stack>
              ))
            ) : (
              <Typography>Nenhuma avaliação física registrada.</Typography>
            ))}
          {(paginaA > 0 || (a.data?.total ?? 0) > 10) && (
            <Stack direction="row">
              <Button disabled={!paginaA} onClick={() => setPaginaA((p) => p - 1)}>
                Anterior
              </Button>
              <Button
                disabled={!a.data || (paginaA + 1) * 10 >= a.data.total}
                onClick={() => setPaginaA((p) => p + 1)}
              >
                Próxima
              </Button>
            </Stack>
          )}
        </CardContent>
      </Card>
      {registro && (
        <RegistroClinico
          alunoId={alunoId}
          fuso={fuso}
          fisica={registro === 'fisica'}
          fechar={() => setRegistro(null)}
        />
      )}
    </Stack>
  );
}
