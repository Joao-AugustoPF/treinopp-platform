'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Select,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  Pagination,
  DialogTitle,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { IconeTreino } from '../visual/icone';
import { PainelTreino } from '../visual/painel';
import { FotoExercicio, FotoEquipamento } from '../visual/midia';
import { useAcaoTreino, useDadosTreino, useRecursoTreino } from '../dados';
import { useTotalTreino, EstadoConsulta, useBuscaPaginada } from '../componentes';
import {
  nomeTipo,
  destaques,
  imagemPadrao,
  tiposEquipamento,
  modelosEquipamento,
} from '../visual/opcoes';
import {
  categorias,
  paginaValida,
  dadosEquipamento,
  categoriaEquipamento,
  consultaEquipamentos,
} from './regras';
import {
  linkCatalogo,
  GradeCatalogo,
  botaoPrincipal,
  TituloCatalogo,
  AlternarVisualizacao,
} from '../visual/controles';

import type { Visualizacao } from '../visual/controles';

type Equipamento = Api['EquipamentoTreino'];
type Dados = Api['NovoEquipamentoTreino'];

export function Equipamentos({ abrirExercicios }: { abrirExercicios: (tipo: string) => void }) {
  const { academia, conta, papel } = useDadosTreino();
  const busca = useBuscaPaginada(6);
  const [categoria, setCategoria] = useState('');
  const [ordem, setOrdem] = useState<'nome' | 'exercicios'>('exercicios');
  const [visual, setVisual] = useState<Visualizacao>('grade');
  const [form, setForm] = useState<{ registro?: Equipamento; sugestao?: Dados } | null>(null);
  const consulta = useRecursoTreino<Api['PaginaEquipamentoTreino']>(
    '/equipamentos-treino?' +
      consultaEquipamentos(busca.page, busca.size, busca.busca, categoria, ordem)
  );
  const total = useTotalTreino(
    JSON.stringify([academia, conta, papel, busca.busca, categoria, ordem, busca.size]),
    consulta.data?.total
  );
  const gerencia = papel === 'OWNER' || papel === 'TRAINER';
  const sugestoes =
    !consulta.isLoading &&
    !consulta.error &&
    consulta.data?.total === 0 &&
    !busca.busca &&
    !categoria;
  function editar(registro?: Equipamento, sugestao?: Dados) {
    setForm({ registro, sugestao });
  }
  return (
    <>
      <TituloCatalogo
        titulo="Equipamentos"
        total={consulta.data?.total}
        acao="Novo equipamento"
        onNovo={gerencia ? () => editar() : undefined}
      />
      {!sugestoes && (
        <Stack
          direction="row"
          useFlexGap
          sx={{ mb: 3, alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}
        >
          <TextField
            size="small"
            placeholder="Buscar equipamento"
            value={busca.texto}
            onChange={(e) => {
              busca.setTexto(e.target.value);
              busca.setPage(0);
            }}
            slotProps={{
              htmlInput: { 'aria-label': 'Buscar equipamento', maxLength: 160 },
              input: {
                startAdornment: (
                  <Box sx={{ mr: 1, display: 'flex' }}>
                    <IconeTreino nome="busca" width={21} />
                  </Box>
                ),
              },
            }}
            sx={{ flex: '1 1 220px', maxWidth: 440, '& .MuiOutlinedInput-root': { height: 44 } }}
          />
          <Select
            size="small"
            value={categoria}
            sx={{ height: 44, borderRadius: '10px' }}
            displayEmpty
            inputProps={{ 'aria-label': 'Categoria' }}
            onChange={(e) => {
              setCategoria(e.target.value);
              busca.setPage(0);
            }}
          >
            <MenuItem value="">Todas as categorias</MenuItem>
            {categorias
              .filter((c) => c !== 'Sem tipo')
              .map((c) => (
                <MenuItem key={c} value={c}>
                  {c}
                </MenuItem>
              ))}
          </Select>
          <Box sx={{ flexGrow: 1 }} />
          <Select
            size="small"
            value={ordem}
            sx={{ height: 44, borderRadius: '10px' }}
            inputProps={{ 'aria-label': 'Ordenar equipamentos' }}
            onChange={(e) => {
              setOrdem(e.target.value as typeof ordem);
              busca.setPage(0);
            }}
          >
            <MenuItem value="exercicios">Mais exercícios</MenuItem>
            <MenuItem value="nome">Nome</MenuItem>
          </Select>
          <AlternarVisualizacao valor={visual} onChange={setVisual} />
        </Stack>
      )}
      {!consulta.isLoading &&
      !consulta.error &&
      consulta.data?.total === 0 &&
      !busca.busca &&
      !categoria ? (
        gerencia ? (
          <Stack spacing={2}>
            <Typography color="text.secondary">
              Sugestões de cadastro · escolha um equipamento para revisar antes de salvar.
            </Typography>
            <GradeCatalogo valor="grade">
              {modelosEquipamento.map((m) => (
                <Box
                  key={m.imagem}
                  sx={{ border: 1, borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}
                >
                  <Box
                    component="button"
                    type="button"
                    aria-label={'Revisar sugestão ' + m.nome}
                    onClick={() => editar(undefined, m)}
                    sx={{
                      height: 172,
                      display: 'block',
                      width: '100%',
                      p: 0,
                      border: 0,
                      cursor: 'pointer',
                      position: 'relative',
                    }}
                  >
                    <FotoEquipamento imagem={m.imagem} />
                    <Typography
                      variant="caption"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        bgcolor: 'background.paper',
                        px: 1,
                        py: 0.5,
                        borderRadius: 1,
                      }}
                    >
                      {categoriaEquipamento(m.tipo)}
                    </Typography>
                  </Box>
                  <Stack
                    direction="row"
                    sx={{ p: 2, justifyContent: 'space-between', alignItems: 'center' }}
                  >
                    <Typography sx={{ fontWeight: 700, fontSize: 18 }}>{m.nome}</Typography>
                    <Button variant="soft" color="primary" onClick={() => editar(undefined, m)}>
                      Cadastrar
                    </Button>
                  </Stack>
                </Box>
              ))}
            </GradeCatalogo>
          </Stack>
        ) : (
          <Typography color="text.secondary">Nenhum equipamento cadastrado.</Typography>
        )
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={!consulta.data?.items.length}
        >
          <GradeCatalogo valor={visual}>
            {consulta.data?.items.map((e) => (
              <Box
                key={e.id}
                sx={{
                  border: 1,
                  borderColor: 'divider',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  bgcolor: 'background.paper',
                  minWidth: 0,
                  ...(visual === 'lista' && { display: 'flex', alignItems: 'center' }),
                }}
              >
                <Box
                  sx={{
                    height: visual === 'grade' ? 172 : 84,
                    width: visual === 'grade' ? '100%' : 105,
                    position: 'relative',
                    flexShrink: 0,
                  }}
                >
                  <FotoEquipamento imagem={e.imagem} tipo={e.tipo} nome={e.nome} />
                  {visual === 'grade' && (
                    <Typography
                      variant="caption"
                      sx={{
                        position: 'absolute',
                        top: 12,
                        left: 12,
                        bgcolor: 'background.paper',
                        px: 1,
                        py: 0.5,
                        borderRadius: 1,
                      }}
                    >
                      {categoriaEquipamento(e.tipo)}
                    </Typography>
                  )}
                </Box>
                <Stack
                  direction="row"
                  sx={{
                    p: 2.25,
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flex: 1,
                    minWidth: 0,
                    gap: 1,
                    flexWrap: 'wrap',
                  }}
                >
                  <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 18, lineHeight: 1.35 }}>
                      {e.nome}
                    </Typography>
                    {visual === 'lista' && (
                      <Typography variant="caption" color="text.secondary">
                        {categoriaEquipamento(e.tipo)}
                      </Typography>
                    )}
                    {e.tipo ? (
                      <Button
                        size="small"
                        sx={linkCatalogo}
                        endIcon={<IconeTreino nome="seta" width={16} />}
                        onClick={() => abrirExercicios(e.tipo!)}
                      >
                        {e.totalExercicios ?? 0}{' '}
                        {e.totalExercicios === 1 ? 'exercício' : 'exercícios'}
                      </Button>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        Sem tipo definido
                      </Typography>
                    )}
                  </Box>
                  {gerencia && (
                    <Button
                      variant="outlined"
                      size="small"
                      sx={{
                        minHeight: 36,
                        borderColor: 'divider',
                        color: 'text.primary',
                        fontWeight: 550,
                      }}
                      startIcon={<IconeTreino nome="editar" />}
                      onClick={() => editar(e)}
                    >
                      Editar
                    </Button>
                  )}
                </Stack>
              </Box>
            ))}
          </GradeCatalogo>
        </EstadoConsulta>
      )}
      {total > busca.size && (
        <Pagination
          aria-label="Páginas de equipamentos"
          count={Math.ceil(total / busca.size)}
          page={busca.page + 1}
          onChange={(_, pagina) => busca.setPage(pagina - 1)}
          sx={{ mt: 3 }}
        />
      )}
      {form && (
        <FormularioEquipamento
          {...form}
          fechar={() => setForm(null)}
          alterado={(arquivado) => {
            busca.setPage(
              arquivado ? paginaValida(busca.page, busca.size, Math.max(0, total - 1)) : 0
            );
            setForm(null);
          }}
        />
      )}
    </>
  );
}

function Relacionados({ tipo }: { tipo?: string }) {
  const consulta = useRecursoTreino<Api['PaginaExercicio']>(
    tipo
      ? '/exercicios?' +
          new URLSearchParams({ equipamento: tipo, destaques, page: '0', pageSize: '3' })
      : null
  );
  if (!tipo)
    return (
      <Typography variant="body2" color="text.secondary">
        Selecione um tipo para consultar exercícios.
      </Typography>
    );
  return (
    <Stack spacing={1.25}>
      <Typography sx={{ fontWeight: 700 }}>
        Exercícios relacionados {consulta.data && ' · ' + consulta.data.total}
      </Typography>
      <EstadoConsulta
        carregando={consulta.isLoading}
        erro={consulta.error}
        atualizar={() => {
          void consulta.atualizar();
        }}
        vazio={!consulta.data?.items.length}
      >
        {consulta.data?.items.map((e) => (
          <Stack direction="row" key={e.id} spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 60, height: 52, borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}>
              <FotoExercicio exercicio={e} mostrarEquipamento={false} />
            </Box>
            <Box>
              <Typography variant="subtitle2">{e.nome}</Typography>
              <Typography variant="caption" color="text.secondary">
                {e.movekit?.principais?.join(' · ')}
              </Typography>
            </Box>
          </Stack>
        ))}
      </EstadoConsulta>
    </Stack>
  );
}

function FormularioEquipamento({
  registro,
  sugestao,
  fechar,
  alterado,
}: {
  registro?: Equipamento;
  sugestao?: Dados;
  fechar: () => void;
  alterado: (arquivado: boolean) => void;
}) {
  const origem = registro ?? sugestao;
  const [nome, setNome] = useState(origem?.nome ?? '');
  const [tipo, setTipo] = useState<Dados['tipo']>(origem?.tipo);
  const [imagem, setImagem] = useState<Dados['imagem']>(origem?.imagem);
  const [galeria, setGaleria] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const acao = useAcaoTreino();
  async function salvar(arquivar = false) {
    try {
      if (arquivar && registro)
        await acao.executar('/equipamentos-treino/' + registro.id, { method: 'DELETE' });
      else
        await acao.executar('/equipamentos-treino' + (registro ? '/' + registro.id : ''), {
          method: registro ? 'PUT' : 'POST',
          body: dadosEquipamento(nome, tipo, imagem),
        });
      alterado(arquivar);
    } catch {
      /* O erro permanece no painel. */
    }
  }
  return (
    <>
      <PainelTreino
        titulo={registro ? 'Editar equipamento' : 'Novo equipamento'}
        onFechar={fechar}
        ocupado={acao.ocupado}
        acoes={
          <>
            {registro && (
              <Button
                color="error"
                disabled={acao.ocupado}
                sx={{ mr: 'auto' }}
                startIcon={<IconeTreino nome="arquivar" />}
                onClick={() => setConfirmar(true)}
              >
                Arquivar
              </Button>
            )}
            <Button variant="outlined" onClick={fechar} disabled={acao.ocupado}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              sx={botaoPrincipal}
              disabled={!nome.trim() || acao.ocupado}
              onClick={() => {
                void salvar();
              }}
            >
              {registro ? 'Salvar alterações' : 'Cadastrar'}
            </Button>
          </>
        }
      >
        <Stack spacing={2.5}>
          <Box sx={{ height: 180, position: 'relative', overflow: 'hidden', borderRadius: 2 }}>
            <FotoEquipamento imagem={imagem} tipo={tipo} nome={nome} />
            <Typography
              variant="caption"
              sx={{
                position: 'absolute',
                top: 12,
                left: 12,
                bgcolor: 'background.paper',
                px: 1,
                py: 0.5,
                borderRadius: 1,
              }}
            >
              {categoriaEquipamento(tipo)}
            </Typography>
            <Button
              variant="outlined"
              startIcon={<IconeTreino nome="imagem" />}
              onClick={() => setGaleria(!galeria)}
              sx={{ position: 'absolute', right: 12, bottom: 12, bgcolor: 'background.paper' }}
            >
              Trocar imagem
            </Button>
          </Box>
          {galeria && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 1 }}>
              {modelosEquipamento.map((m) => (
                <Button
                  key={m.imagem}
                  aria-pressed={imagem === m.imagem}
                  onClick={() => {
                    setImagem(m.imagem);
                    setGaleria(false);
                  }}
                  sx={{ display: 'block', p: 0.5 }}
                >
                  <Box sx={{ height: 60 }}>
                    <FotoEquipamento imagem={m.imagem} />
                  </Box>
                  {m.nome}
                </Button>
              ))}
            </Box>
          )}
          <TextField
            label="Nome na academia"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 160 } }}
          />
          <TextField
            select
            label="Tipo de equipamento"
            value={tipo ?? ''}
            onChange={(e) => {
              const novo = e.target.value as Dados['tipo'];
              setTipo(novo || undefined);
              setImagem(imagemPadrao(novo));
            }}
            helperText="A biblioteca sugere os exercícios a partir deste tipo."
          >
            <MenuItem value="">Sem tipo</MenuItem>
            {tiposEquipamento.map((t) => (
              <MenuItem key={t} value={t}>
                {nomeTipo(t)}
              </MenuItem>
            ))}
          </TextField>
          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2.5 }}>
            <Relacionados tipo={tipo} />
          </Box>
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </Stack>
      </PainelTreino>
      <Dialog open={confirmar} onClose={() => setConfirmar(false)}>
        <DialogTitle>Arquivar equipamento?</DialogTitle>
        <DialogContent>O equipamento {registro?.nome} deixará de aparecer na lista.</DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmar(false)}>Cancelar</Button>
          <Button
            variant="contained"
            color="error"
            disabled={acao.ocupado}
            onClick={() => {
              void salvar(true);
              setConfirmar(false);
            }}
          >
            Arquivar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
