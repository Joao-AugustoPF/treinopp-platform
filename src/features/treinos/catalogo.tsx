'use client';

import type { Api } from 'src/lib/treinopp';

import { useId, useState } from 'react';

import {
  Box,
  Badge,
  Stack,
  Alert,
  Button,
  Dialog,
  Select,
  MenuItem,
  TextField,
  IconButton,
  DialogTitle,
  Autocomplete,
  DialogContent,
  DialogActions,
  InputAdornment,
  DialogContentText,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import { IconeTreino } from './visual/icone';
import { ListaExercicios } from './biblioteca/lista';
import { ExercicioForm } from './biblioteca/formulario';
import { consultaBiblioteca } from './biblioteca/consulta';
import { PaginacaoBiblioteca } from './biblioteca/paginacao';
import { corresponde, filtroEquipamento } from './equipamentos/regras';
import { PainelFicha, FichaExercicio, VideoExercicio } from './biblioteca/ficha';
import { acoesExercicio, podeGerenciarExercicios } from './biblioteca/apresentacao';
import { nomeTipo, destaques, tiposEquipamento, gruposMusculares } from './visual/opcoes';
import { TituloCatalogo, type Visualizacao, AlternarVisualizacao } from './visual/controles';
import { EstadoConsulta, useTotalTreino, CreditosMoveKit, useBuscaPaginada } from './componentes';
import { useAcaoTreino, useDadosTreino, useRecursoTreino, useCatalogoEquipamentos } from './dados';

export { FichaExercicio, VideoExercicio };

export function CatalogoExercicios({
  selecionar,
  usados = [],
  marcados,
  limite,
  equipamentoInicial,
}: {
  selecionar?: (e: Api['Exercicio']) => void;
  usados?: number[];
  marcados?: number[];
  limite?: number;
  equipamentoInicial?: string;
}) {
  const { academia, conta, papel } = useDadosTreino();
  const busca = useBuscaPaginada(6);
  const [mostrarFiltros, setMostrarFiltros] = useState(!!equipamentoInicial);
  const [musculo, setMusculo] = useState('');
  const [equipamento, setEquipamento] = useState(equipamentoInicial ?? '');
  const [dificuldade, setDificuldade] = useState('');
  const [modo, setModo] = useState<Visualizacao>(marcados ? 'lista' : 'grade');
  const [ficha, setFicha] = useState<Api['Exercicio'] | null>(null);
  const [form, setForm] = useState<Api['Exercicio'] | 'novo' | null>(null);
  const [arquivar, setArquivar] = useState<Api['Exercicio'] | null>(null);
  const avisoArquivoId = useId();
  const acao = useAcaoTreino();
  const gerenciar = podeGerenciarExercicios(papel) && !selecionar;
  function podeAdicionar(id: number) {
    return (
      !!selecionar &&
      (limite === undefined || !marcados || marcados.length < limite || marcados.includes(id)) &&
      acoesExercicio(papel, true, id, usados).some(
        (acaoExercicio) => acaoExercicio.acao === 'adicionar' && !acaoExercicio.desabilitada
      )
    );
  }
  function adicionar(e: Api['Exercicio']) {
    if (podeAdicionar(e.id)) selecionar?.(e);
  }
  const caminho =
    '/exercicios?' +
    consultaBiblioteca(
      busca.page,
      busca.size,
      busca.busca,
      musculo,
      equipamento,
      dificuldade,
      destaques
    );
  const consulta = useRecursoTreino<Api['PaginaExercicio']>(caminho);
  const total = useTotalTreino(
    JSON.stringify([conta, academia, papel, busca.busca, musculo, equipamento, dificuldade]),
    consulta.data?.total
  );
  const modelos = useCatalogoEquipamentos();
  const modelosAtivos = (modelos.data?.items ?? []).filter((m) => m.totalExercicios > 0);
  const porChave = new Map(modelosAtivos.map((m) => [filtroEquipamento(m), m]));
  const tipos = [...tiposEquipamento, 'Peso corporal'];
  const ativos = [musculo, equipamento, dificuldade].filter(Boolean).length;
  function limpar() {
    busca.setTexto('');
    busca.setPage(0);
    setDificuldade('');
    setEquipamento('');
    setMusculo('');
  }
  const filtros = [
    { nome: 'Grupo muscular', valor: musculo, opcoes: gruposMusculares, mudar: setMusculo },
    {
      nome: 'Dificuldade',
      valor: dificuldade,
      opcoes: ['Iniciante', 'Intermediário', 'Avançado'],
      mudar: setDificuldade,
    },
  ];
  async function confirmarArquivo() {
    if (!arquivar || !gerenciar) return;
    try {
      await acao.executar('/exercicios/' + arquivar.id, { method: 'DELETE' });
      if (consulta.data?.items.length === 1 && busca.page > 0) busca.setPage(busca.page - 1);
      setArquivar(null);
      setFicha(null);
      setForm(null);
    } catch {
      /* A mensagem permanece no painel. */
    }
  }
  function editar(e: Api['Exercicio']) {
    setFicha(null);
    setForm(e);
  }
  return (
    <Stack sx={{ minWidth: 0 }}>
      {!marcados && (
        <TituloCatalogo
          titulo="Exercícios"
          total={consulta.data ? total : undefined}
          acao="Novo exercício"
          onNovo={gerenciar ? () => setForm('novo') : undefined}
        />
      )}
      <Box
        sx={{
          display: 'flex',
          gap: 1.25,
          flexWrap: 'wrap',
          alignItems: 'center',
          mb: { xs: 1.5, sm: 2.75 },
        }}
      >
        <TextField
          size="small"
          placeholder="Buscar exercício ou sinônimo"
          value={busca.texto}
          onChange={(e) => busca.setTexto(e.target.value)}
          slotProps={{
            htmlInput: { 'aria-label': 'Buscar exercício ou sinônimo', maxLength: 160 },
            input: {
              endAdornment: busca.texto ? (
                <IconButton
                  size="small"
                  aria-label="Limpar pesquisa de exercícios"
                  onClick={() => busca.setTexto('')}
                >
                  <IconeTreino nome="fechar" />
                </IconButton>
              ) : undefined,
              startAdornment: (
                <InputAdornment position="start">
                  <IconeTreino nome="busca" width={22} />
                </InputAdornment>
              ),
            },
          }}
          sx={{
            flex: { xs: '1 1 145px', sm: '1 1 230px' },
            minWidth: 0,
            '& .MuiOutlinedInput-root': { height: 44 },
          }}
        />
        <IconButton
          aria-label="Filtros de exercícios"
          aria-expanded={mostrarFiltros}
          color={mostrarFiltros || ativos ? 'primary' : 'default'}
          onClick={() => setMostrarFiltros(!mostrarFiltros)}
          sx={{
            display: { sm: 'none' },
            border: 1,
            borderColor: 'divider',
            borderRadius: 1.25,
            width: 44,
            height: 44,
          }}
        >
          <Badge badgeContent={ativos} color="primary">
            <Iconify icon="solar:tuning-2-bold-duotone" />
          </Badge>
        </IconButton>
        <Box
          sx={{
            display: { xs: mostrarFiltros ? 'flex' : 'none', sm: 'contents' },
            width: 1,
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Autocomplete
            size="small"
            options={[...tipos, ...porChave.keys()]}
            groupBy={(v) => porChave.get(v)?.categoria ?? 'Tipos gerais'}
            getOptionLabel={(v) =>
              porChave.get(v)?.nome ??
              (v.startsWith('modelo:') ? 'Modelo selecionado' : nomeTipo(v))
            }
            filterOptions={(opcoes, { inputValue }) =>
              opcoes.filter((v) => corresponde(inputValue, nomeTipo(v), porChave.get(v)))
            }
            value={equipamento || null}
            onChange={(_, v) => {
              setEquipamento(v ?? '');
              busca.setPage(0);
            }}
            clearText="Remover filtro Equipamento"
            openText="Ver equipamentos"
            closeText="Fechar"
            noOptionsText="Nenhum equipamento encontrado"
            sx={{ flex: '1 1 190px', minWidth: 0, '& .MuiOutlinedInput-root': { height: 44 } }}
            renderInput={(props) => (
              <TextField
                {...props}
                placeholder="Equipamento"
                slotProps={{
                  ...props.slotProps,
                  htmlInput: { ...props.slotProps.htmlInput, 'aria-label': 'Equipamento' },
                }}
              />
            )}
          />
          {filtros.map(({ nome, valor, opcoes, mudar }) => (
            <Box key={nome} sx={{ display: 'inline-flex', alignItems: 'center' }}>
              <Select
                size="small"
                displayEmpty
                IconComponent={valor ? () => null : undefined}
                value={valor}
                inputProps={{ 'aria-label': nome }}
                onChange={(e) => {
                  mudar(e.target.value);
                  busca.setPage(0);
                }}
                renderValue={(v) => (v ? nomeTipo(v) : nome)}
                sx={{
                  height: 44,
                  borderRadius: '10px',
                  ...(valor && {
                    bgcolor: '#eaf2ff',
                    color: '#1559bb',
                    '[data-color-scheme="dark"] &': { bgcolor: '#283f5d', color: '#a9d5ff' },
                    '& .MuiSelect-select': { pr: 4 },
                  }),
                }}
              >
                <MenuItem value="">{nome}</MenuItem>
                {opcoes.map((v) => (
                  <MenuItem key={v} value={v}>
                    {nomeTipo(v)}
                  </MenuItem>
                ))}
              </Select>
              {valor && (
                <Button
                  aria-label={'Remover filtro ' + nome}
                  onClick={() => {
                    mudar('');
                    busca.setPage(0);
                  }}
                  sx={{ minWidth: 28, ml: -4, zIndex: 1, color: 'primary.main' }}
                >
                  <IconeTreino nome="fechar" width={16} />
                </Button>
              )}
            </Box>
          ))}
          <AlternarVisualizacao valor={modo} onChange={setModo} />
        </Box>
      </Box>
      {!consulta.isLoading && !consulta.error && consulta.data?.items.length === 0 ? (
        <Stack spacing={1} sx={{ py: 5, textAlign: 'center', alignItems: 'center' }}>
          <Box sx={{ typography: 'subtitle2' }}>Nenhum exercício encontrado</Box>
          {!!(ativos || busca.texto) && (
            <Button onClick={limpar} color="primary">
              Limpar filtros
            </Button>
          )}
        </Stack>
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={!consulta.data?.items.length}
        >
          <ListaExercicios
            itens={consulta.data?.items ?? []}
            modo={modo}
            selecionando={!!selecionar && podeGerenciarExercicios(papel)}
            podeAdicionar={podeAdicionar}
            marcados={marcados}
            usados={usados}
            gerenciar={!!gerenciar}
            onFicha={setFicha}
            onEditar={editar}
            onAdicionar={adicionar}
          />
        </EstadoConsulta>
      )}
      <Stack
        direction="row"
        sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', mt: 2 }}
      >
        <CreditosMoveKit />
        <PaginacaoBiblioteca
          page={busca.page}
          size={busca.size}
          total={total}
          onPage={busca.setPage}
        />
      </Stack>
      {ficha && (
        <PainelFicha
          exercicio={ficha}
          onFechar={() => setFicha(null)}
          onEditar={gerenciar ? () => editar(ficha) : undefined}
          onAdicionar={
            podeAdicionar(ficha.id) && !marcados?.includes(ficha.id)
              ? () => {
                  adicionar(ficha);
                  setFicha(null);
                }
              : undefined
          }
        />
      )}
      {form && (
        <ExercicioForm
          key={form === 'novo' ? 'novo' : form.id}
          exercicio={form}
          onClose={() => setForm(null)}
          onArquivar={
            form !== 'novo' && gerenciar
              ? () => {
                  acao.setErro('');
                  setArquivar(form);
                }
              : undefined
          }
        />
      )}
      {arquivar && (
        <Dialog
          open
          fullWidth
          maxWidth="xs"
          aria-describedby={avisoArquivoId}
          onClose={acao.ocupado ? undefined : () => setArquivar(null)}
        >
          <DialogTitle>Arquivar exercício</DialogTitle>
          <DialogContent>
            <DialogContentText id={avisoArquivoId} sx={{ overflowWrap: 'anywhere' }}>
              Arquivar <strong>{arquivar.nome}</strong>? O histórico será preservado.
            </DialogContentText>
            {acao.erro && (
              <Alert severity="error" sx={{ mt: 2 }}>
                {acao.erro}
              </Alert>
            )}
          </DialogContent>
          <DialogActions>
            <Button autoFocus disabled={acao.ocupado} onClick={() => setArquivar(null)}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              color="error"
              loading={acao.ocupado}
              onClick={confirmarArquivo}
            >
              Arquivar
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Stack>
  );
}
