'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Stack,
  Alert,
  Button,
  Dialog,
  TextField,
  IconButton,
  Typography,
  ButtonBase,
  DialogTitle,
  useMediaQuery,
  DialogActions,
  DialogContent,
  InputAdornment,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';

import { IconeTreino } from '../visual/icone';
import { AtribuirModelo } from './atribuicao';
import { PrescricaoForm } from '../prescricao-form';
import { Sequencia, ResumoTreino } from './sequencia';
import { frequenciaSemanal, consultaExercicios } from '../regras';
import { corresponde, paginaValida } from '../equipamentos/regras';
import { linkCatalogo, botaoPrincipal, TituloCatalogo } from '../visual/controles';
import { useAcaoTreino, useDadosTreino, useModelosTreino, useRecursoTreino } from '../dados';
import { EstadoVazio, EstadoConsulta, useTotalTreino, PaginacaoTreino } from '../componentes';

export function ListaModelos({ explorar }: { explorar: () => void }) {
  const { academia, conta, papel } = useDadosTreino();
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const [busca, setBusca] = useState('');
  const [novo, setNovo] = useState(false);
  const [modelo, setModelo] = useState<number | null>(null);
  const [acaoModelo, setAcaoModelo] = useState<'detalhe' | 'editar' | 'atribuir' | 'arquivar'>(
    'detalhe'
  );
  const filtrando = !!busca.trim();
  const paginada = useRecursoTreino<Api['PaginaModeloTreino']>(
    filtrando ? null : '/modelos-treino?' + consultaExercicios(page, size, '')
  );
  const todos = useModelosTreino(filtrando);
  const filtrados = todos.data?.filter((m) => corresponde(busca, m.nome + ' ' + m.tipo));
  const consulta = filtrando ? todos : paginada;
  const contagem = filtrando ? filtrados?.length : paginada.data?.total;
  const total = useTotalTreino(JSON.stringify([conta, academia, papel, size, busca]), contagem);
  const atual = paginaValida(page, size, total);
  const itens = filtrando
    ? filtrados?.slice(atual * size, (atual + 1) * size)
    : paginada.data?.items;
  const colunas = { xs: 'minmax(0,1fr) auto', md: 'minmax(0,1.6fr) minmax(0,1fr) 144px 155px' };
  function abrir(id: number, acao: typeof acaoModelo) {
    setAcaoModelo(acao);
    setModelo(id);
  }
  return (
    <Stack sx={{ gap: 2 }}>
      <TituloCatalogo
        semMargem
        titulo="Modelos de treino"
        total={contagem}
        acao="Novo modelo"
        acaoCurta="Novo"
        onNovo={() => setNovo(true)}
      />
      {(busca || !!total) && (
        <TextField
          size="small"
          placeholder="Buscar por nome ou tipo"
          value={busca}
          onChange={(e) => {
            setBusca(e.target.value);
            setPage(0);
          }}
          slotProps={{
            htmlInput: { 'aria-label': 'Buscar modelo por nome ou tipo', maxLength: 160 },
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <IconeTreino nome="busca" width={21} />
                </InputAdornment>
              ),
              endAdornment: busca ? (
                <IconButton
                  size="small"
                  aria-label="Limpar busca"
                  onClick={() => {
                    setBusca('');
                    setPage(0);
                  }}
                >
                  <IconeTreino nome="fechar" />
                </IconButton>
              ) : undefined,
            },
          }}
          sx={{ '& .MuiOutlinedInput-root': { height: 46 } }}
        />
      )}
      {!consulta.isLoading && !consulta.error && contagem === 0 ? (
        filtrando ? (
          <EstadoVazio
            icone="modelos"
            titulo="Nenhum modelo encontrado"
            texto="Tente outro nome ou tipo."
            acaoSecundaria={
              <Button
                sx={linkCatalogo}
                onClick={() => {
                  setBusca('');
                  setPage(0);
                }}
              >
                Limpar filtro
              </Button>
            }
          />
        ) : (
          <EstadoVazio
            icone="modelos"
            titulo="Crie seu primeiro modelo"
            texto="Organize exercícios em um modelo reutilizável para seus alunos."
            acaoSecundaria={
              <Button onClick={explorar} sx={linkCatalogo} endIcon={<IconeTreino nome="seta" />}>
                Explorar exercícios
              </Button>
            }
          />
        )
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={!itens?.length}
        >
          <Card variant="outlined" sx={{ boxShadow: 'none' }}>
            <Box
              aria-hidden
              sx={{
                display: { xs: 'none', md: 'grid' },
                gridTemplateColumns: colunas,
                px: 2.5,
                py: 1.5,
                gap: 2,
                bgcolor: 'background.neutral',
                typography: 'caption',
                fontWeight: 600,
                color: 'text.secondary',
              }}
            >
              <span>Modelo</span>
              <span>Tipo</span>
              <span>Frequência</span>
              <span>Ações</span>
            </Box>
            <Box component="ul" sx={{ p: 0, m: 0, listStyle: 'none' }}>
              {itens?.map((m) => (
                <Box
                  component="li"
                  key={m.id}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: colunas,
                    alignItems: 'center',
                    px: { xs: 1.5, sm: 2.5 },
                    py: { xs: 1.5, sm: 1.75 },
                    gap: { xs: 0.75, md: 2 },
                    '& + li': { borderTop: 1, borderColor: 'divider' },
                    '&:hover': { bgcolor: 'action.hover' },
                  }}
                >
                  <ButtonBase
                    onClick={() => abrir(m.id, 'detalhe')}
                    aria-label={'Ver modelo ' + m.nome}
                    sx={{
                      borderRadius: 1,
                      gap: 1.5,
                      justifyContent: 'flex-start',
                      textAlign: 'left',
                      minWidth: 0,
                      minHeight: 42,
                      '&:hover .MuiTypography-subtitle2': { color: 'primary.main' },
                      '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                    }}
                  >
                    <Box
                      component="span"
                      sx={{
                        display: { xs: 'none', sm: 'grid' },
                        placeItems: 'center',
                        bgcolor: 'action.selected',
                        color: 'primary.main',
                        borderRadius: 1.25,
                        flexShrink: 0,
                        width: 42,
                        height: 42,
                      }}
                    >
                      <IconeTreino nome="modelos" width={22} />
                    </Box>
                    <Box component="span" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                      <Typography
                        component="span"
                        variant="subtitle2"
                        sx={{ display: 'block', fontSize: { sm: 15 } }}
                      >
                        {m.nome}
                      </Typography>
                      <Typography
                        component="span"
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: { md: 'none' } }}
                      >
                        {[m.tipo, frequenciaSemanal(m.frequenciaSemanal)]
                          .filter(Boolean)
                          .join(' · ')}
                      </Typography>
                    </Box>
                  </ButtonBase>
                  <Typography
                    variant="body2"
                    sx={{ overflowWrap: 'anywhere', display: { xs: 'none', md: 'block' } }}
                  >
                    {m.tipo || '—'}
                  </Typography>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ display: { xs: 'none', md: 'block' } }}
                  >
                    {frequenciaSemanal(m.frequenciaSemanal)}
                  </Typography>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: { sm: 1 } }}>
                    <Button
                      variant="soft"
                      color="primary"
                      aria-label={'Atribuir modelo ' + m.nome}
                      onClick={() => abrir(m.id, 'atribuir')}
                      sx={{ px: { xs: 1, sm: 2 } }}
                    >
                      Atribuir
                    </Button>
                    <MenuAcoes
                      nome={'Opções de ' + m.nome}
                      opcoes={[
                        {
                          rotulo: 'Ver modelo',
                          icone: 'solar:eye-bold',
                          executar: () => abrir(m.id, 'detalhe'),
                        },
                        {
                          rotulo: 'Editar',
                          icone: 'solar:pen-2-linear',
                          executar: () => abrir(m.id, 'editar'),
                        },
                        {
                          rotulo: 'Arquivar',
                          icone: 'solar:archive-down-linear',
                          perigo: true,
                          executar: () => abrir(m.id, 'arquivar'),
                        },
                      ]}
                    />
                  </Stack>
                </Box>
              ))}
            </Box>
          </Card>
        </EstadoConsulta>
      )}
      {total > size && (
        <PaginacaoTreino page={atual} size={size} total={total} onPage={setPage} onSize={setSize} />
      )}
      {novo && <PrescricaoForm onClose={() => setNovo(false)} />}
      {modelo !== null && (
        <ModeloDialog
          id={modelo}
          acao={acaoModelo}
          mudar={setAcaoModelo}
          onClose={() => setModelo(null)}
          aoArquivar={() => {
            if (itens?.length === 1 && page > 0) setPage(page - 1);
          }}
        />
      )}
    </Stack>
  );
}

function ModeloDialog({
  id,
  acao,
  mudar,
  aoArquivar,
  onClose,
}: {
  id: number;
  acao: 'detalhe' | 'editar' | 'atribuir' | 'arquivar';
  mudar: (acao: 'editar' | 'atribuir') => void;
  aoArquivar: () => void;
  onClose: () => void;
}) {
  const consulta = useRecursoTreino<Api['DetalheModeloTreino']>('/modelos-treino/' + id);
  const operacao = useAcaoTreino();
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const m = consulta.data;
  const excluir = acao === 'arquivar';
  if (m && acao === 'editar') return <PrescricaoForm origem={m} onClose={onClose} />;
  if (m && acao === 'atribuir') return <AtribuirModelo modelo={m} onClose={onClose} />;
  async function arquivar() {
    try {
      await operacao.executar('/modelos-treino/' + id, { method: 'DELETE' });
      aoArquivar();
      onClose();
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog
      open
      fullWidth
      fullScreen={celular && !excluir}
      maxWidth={excluir ? 'xs' : 'md'}
      onClose={operacao.ocupado ? undefined : onClose}
    >
      <DialogTitle
        sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, sm: 3 }, py: 2 }}
      >
        <Box
          component="span"
          sx={{
            flex: 1,
            minWidth: 0,
            overflowWrap: 'anywhere',
            fontSize: { xs: 18, sm: 22 },
            fontWeight: 700,
          }}
        >
          {excluir ? 'Arquivar modelo?' : (m?.nome ?? 'Modelo de treino')}
        </Box>
        <IconButton aria-label="Fechar" onClick={onClose} disabled={operacao.ocupado}>
          <IconeTreino nome="fechar" width={22} />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 }, py: 2.5 }}>
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => void consulta.atualizar()}
          vazio={!m}
        >
          {m &&
            (excluir ? (
              <Typography sx={{ overflowWrap: 'anywhere' }}>
                <strong>{m.nome}</strong> sairá da lista. Os treinos atribuídos serão mantidos.
              </Typography>
            ) : (
              <Stack spacing={2} sx={{ overflowWrap: 'anywhere' }}>
                <ResumoTreino treino={m} />
                <Sequencia itens={m.exercicios} />
              </Stack>
            ))}
        </EstadoConsulta>
        {operacao.erro && <Alert severity="error">{operacao.erro}</Alert>}
      </DialogContent>
      {m && !consulta.error && (
        <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2, flexWrap: 'wrap' }}>
          {excluir ? (
            <>
              <Button disabled={operacao.ocupado} onClick={onClose}>
                Cancelar
              </Button>
              <Button
                color="error"
                variant="contained"
                loading={operacao.ocupado}
                onClick={() => void arquivar()}
              >
                Arquivar
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outlined"
                startIcon={<IconeTreino nome="editar" />}
                onClick={() => mudar('editar')}
                sx={{ minHeight: 44 }}
              >
                Editar
              </Button>
              <Button
                variant="contained"
                sx={botaoPrincipal}
                startIcon={<Iconify icon="solar:user-id-bold-duotone" />}
                onClick={() => mudar('atribuir')}
              >
                Atribuir ao aluno
              </Button>
            </>
          )}
        </DialogActions>
      )}
    </Dialog>
  );
}
