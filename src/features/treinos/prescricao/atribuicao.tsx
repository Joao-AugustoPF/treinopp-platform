'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import {
  Box,
  Stack,
  Alert,
  Button,
  Dialog,
  Divider,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
  ListItemText,
  useMediaQuery,
  DialogActions,
  DialogContent,
  InputAdornment,
  ListItemButton,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { Iconify } from 'src/components/iconify';
import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { IconeTreino } from '../visual/icone';
import { corresponde } from '../equipamentos/regras';
import { linkCatalogo, botaoPrincipal } from '../visual/controles';
import { podeAtribuir, frequenciaSemanal, consultaAlunosTreino } from '../regras';
import { useAcaoTreino, useDadosTreino, useModelosTreino, useRecursoTreino } from '../dados';
import {
  EstadoVazio,
  EstadoConsulta,
  useTotalTreino,
  PaginacaoTreino,
  useBuscaPaginada,
} from '../componentes';

export type AlunoSelecao = Pick<Api['Aluno'], 'id' | 'nome' | 'status' | 'treinadorId' | 'fotoId'>;

export function BuscaAluno({
  selecionar,
  apenasAtivos = false,
}: {
  selecionar: (a: AlunoSelecao) => void;
  apenasAtivos?: boolean;
}) {
  const { academia, conta, papel, treinadorId } = useDadosTreino();
  const busca = useBuscaPaginada();
  const params = consultaAlunosTreino(
    busca.page,
    busca.size,
    busca.busca,
    apenasAtivos,
    papel,
    treinadorId
  );
  const consulta = useRecursoTreino<Api['PaginaAluno']>(params ? '/alunos?' + params : null);
  const total = useTotalTreino(
    JSON.stringify([conta, academia, papel, treinadorId, busca.busca, busca.size, apenasAtivos]),
    consulta.data?.total
  );
  const itens = (consulta.data?.items ?? []).filter(
    (a) =>
      (!apenasAtivos || a.status === 'ativo') &&
      (papel === 'OWNER' || (!!treinadorId && a.treinadorId === treinadorId))
  );
  if (!params)
    return (
      <Alert severity="warning">
        O vínculo ativo de treinador é necessário para consultar alunos.
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <TextField
        placeholder="Pesquisar aluno por nome"
        size="small"
        value={busca.texto}

        onChange={(e) => busca.setTexto(e.target.value)}
        slotProps={{
          htmlInput: { 'aria-label': 'Pesquisar aluno por nome', maxLength: 160 },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <IconeTreino nome="busca" width={21} />
              </InputAdornment>
            ),
          },
        }}
        sx={{ '& .MuiOutlinedInput-root': { height: 46 } }}
      />
      {!consulta.isLoading && !consulta.error && !itens.length ? (
        <EstadoVazio
          icone="alunos"
          titulo={busca.busca ? 'Nenhum aluno encontrado' : 'Nenhum aluno disponível'}
          texto={
            busca.busca
              ? 'Confira o nome informado ou tente outra busca.'
              : 'Os alunos disponíveis aparecerão aqui para seleção.'
          }
        />
      ) : (
        <EstadoConsulta
          carregando={consulta.isLoading}
          erro={consulta.error}
          atualizar={() => {
            void consulta.atualizar();
          }}
          vazio={false}
        >
          <Stack
            divider={<Divider />}
            sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5 }}
          >
            {itens.map((a) => (
              <ListItemButton
                key={a.id}
                aria-label={a.nome + ' · cadastro #' + a.id}
                onClick={() => selecionar(a)}
                sx={{ py: 1.25, gap: 1.5, borderRadius: 1 }}
              >
                <AvatarCadastro
                  nome={a.nome}
                  fotoId={papel === 'OWNER' ? a.fotoId : undefined}
                  sx={{
                    bgcolor: 'action.selected',
                    color: 'primary.main',
                    width: 38,
                    height: 38,
                    typography: 'subtitle1',
                  }}
                />
                <ListItemText
                  primary={a.nome}
                  secondary={'Cadastro #' + a.id}
                  slotProps={{
                    primary: { variant: 'subtitle2', sx: { overflowWrap: 'anywhere' } },
                    secondary: { variant: 'caption' },
                  }}
                />
                <Iconify icon="solar:alt-arrow-right-linear" sx={{ color: 'text.disabled' }} />
              </ListItemButton>
            ))}
          </Stack>
        </EstadoConsulta>
      )}
      {!consulta.error && total > busca.size && (
        <PaginacaoTreino
          page={busca.page}
          size={busca.size}
          total={total}
          onPage={busca.setPage}
          onSize={busca.setSize}
        />
      )}
    </Stack>
  );
}

export function AlunoEscolhido({ aluno, trocar }: { aluno: AlunoSelecao; trocar?: () => void }) {
  const { papel } = useDadosTreino();
  return (
    <Stack
      direction="row"
      sx={{
        gap: 1.5,
        alignItems: 'center',
        p: 1.75,
        bgcolor: 'background.neutral',
        borderRadius: 1.5,
        flexWrap: 'wrap',
      }}
    >
      <AvatarCadastro
        nome={aluno.nome}
        fotoId={papel === 'OWNER' ? aluno.fotoId : undefined}
        sx={{ width: 44, height: 44 }}
      />
      <Box sx={{ flex: 1, minWidth: 110, overflowWrap: 'anywhere' }}>
        <Typography variant="subtitle1">{aluno.nome}</Typography>
        <Typography variant="caption" color="text.secondary">
          Cadastro #{aluno.id}
        </Typography>
      </Box>
      {trocar && (
        <Button onClick={trocar} sx={{ ...linkCatalogo, ml: 'auto' }}>
          Trocar aluno
        </Button>
      )}
    </Stack>
  );
}

export function AtribuirModelo({
  modelo: fixo,
  alunoInicial,
  onClose,
}: {
  onClose: () => void;
} & (
  | { modelo: Api['ResumoModeloTreino']; alunoInicial?: never }
  | { modelo?: never; alunoInicial: AlunoSelecao }
)) {
  const { papel, treinadorId } = useDadosTreino();
  const [aluno, setAluno] = useState<AlunoSelecao | null>(alunoInicial ?? null);
  const celular = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const opcoes = useModelosTreino(!fixo);
  const [modelo, setModelo] = useState<Api['ResumoModeloTreino'] | null>(fixo ?? null);
  const operacao = useAcaoTreino();
  const router = useRouter();
  async function atribuir() {
    if (!modelo || !aluno || !podeAtribuir(papel, treinadorId, aluno)) return;
    try {
      const resultado = await operacao.executar<Api['Identificador']>('/treinos', {
        method: 'POST',
        body: { alunoId: aluno.id, modeloId: modelo.id },
      });
      if (resultado) {
        onClose();
        router.push(paths.treino.details(String(resultado.id)));
      }
    } catch {
      /* O erro permanece no diálogo. */
    }
  }
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={celular}
      onClose={operacao.ocupado ? undefined : onClose}
    >
      <DialogTitle>Atribuir treino</DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 2, sm: 3 } }}>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {fixo ? (
            <Box sx={{ overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle1">{fixo.nome}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[fixo.tipo, frequenciaSemanal(fixo.frequenciaSemanal)].filter(Boolean).join(' · ')}
              </Typography>
            </Box>
          ) : (
            <EstadoConsulta
              carregando={opcoes.isLoading}
              erro={opcoes.error}
              atualizar={() => void opcoes.atualizar()}
              vazio={false}
            >
              {opcoes.data?.length ? (
                <Autocomplete
                  options={opcoes.data}
                  value={modelo}
                  disabled={operacao.ocupado}
                  noOptionsText="Nenhum modelo encontrado"
                  openText="Ver modelos"
                  clearText="Limpar modelo"
                  closeText="Fechar"
                  getOptionKey={(m) => m.id}
                  getOptionLabel={(m) => m.nome}
                  isOptionEqualToValue={(a, b) => a.id === b.id}
                  filterOptions={(itens, { inputValue }) =>
                    itens.filter((m) => corresponde(inputValue, m.nome + ' ' + m.tipo))
                  }
                  renderOption={({ key, ...props }, m) => (
                    <li key={key} {...props}>
                      <ListItemText
                        primary={m.nome}
                        secondary={[m.tipo, frequenciaSemanal(m.frequenciaSemanal)]
                          .filter(Boolean)
                          .join(' · ')}
                      />
                    </li>
                  )}
                  onChange={(_, m) => {
                    setModelo(m);
                    operacao.setErro('');
                  }}
                  renderInput={(props) => <TextField {...props} label="Modelo de treino" />}
                />
              ) : (
                <Typography>Crie um modelo na aba Modelos.</Typography>
              )}
            </EstadoConsulta>
          )}
          {aluno ? (
            <AlunoEscolhido
              aluno={aluno}
              trocar={
                alunoInicial || operacao.ocupado
                  ? undefined
                  : () => {
                      setAluno(null);
                      operacao.setErro('');
                    }
              }
            />
          ) : (
            <BuscaAluno apenasAtivos selecionar={setAluno} />
          )}
          {aluno && modelo && (
            <Typography variant="body2" color="text.secondary">
              O aluno receberá uma cópia independente do modelo.
            </Typography>
          )}
          {operacao.erro && <Alert severity="error">{operacao.erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: { xs: 2, sm: 3 }, py: 2 }}>
        <Button onClick={onClose} disabled={operacao.ocupado}>
          Cancelar
        </Button>
        <Button
          variant="contained"
          sx={botaoPrincipal}
          loading={operacao.ocupado}
          disabled={!modelo || !aluno || !podeAtribuir(papel, treinadorId, aluno)}
          onClick={() => void atribuir()}
        >
          Atribuir treino
        </Button>
      </DialogActions>
    </Dialog>
  );
}
