import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  FormControlLabel,
} from '@mui/material';

import { request, academyPath, errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';

import { VazioCentral } from '../layout';

type Props = {
  academia: number;
  dados: Api['CentralRedes'];
  ativa?: Api['CentralRede'];
  escolher: (id: number) => void;
  recarregar: () => Promise<unknown>;
};
type Acao = 'criar' | 'editar' | 'excluir';

export function Redes({ academia, dados, ativa, escolher, recarregar }: Props) {
  const [acao, abrir] = useState<Acao>();
  const [nome, setNome] = useState('');
  const [unidades, marcar] = useState<number[]>([]);
  const [erro, falha] = useState('');
  const [ocupado, salvar] = useState(false);
  function preparar(tipo: Acao) {
    falha('');
    setNome(tipo === 'criar' ? '' : ativa?.nome || '');
    marcar(tipo === 'criar' || !ativa?.unidades.length ? [academia] : ativa.unidades);
    abrir(tipo);
  }
  async function confirmar() {
    if (!acao || ocupado || (!ativa && acao !== 'criar')) return;
    salvar(true);
    falha('');
    try {
      const alvo = academyPath(
        academia,
        '/central/redes' + (acao === 'criar' ? '' : '/' + ativa?.id)
      );
      const resposta = await request<Api['CentralRedeSalva'] | undefined>(alvo, {
        method: acao === 'criar' ? 'POST' : acao === 'editar' ? 'PUT' : 'DELETE',
        body: acao === 'excluir' ? undefined : { nome: nome.trim(), unidades },
      });
      abrir(undefined);
      await recarregar();
      escolher(resposta?.id ?? 0);
    } catch (e) {
      falha(errorMessage(e));
    } finally {
      salvar(false);
    }
  }
  const excluir = acao === 'excluir';
  return (
    <>
      {!ativa ? (
        <Card>
          <VazioCentral
            titulo="Agrupe suas academias"
            icone="solar:home-angle-bold-duotone"
            texto={
              dados.unidades.length < 2
                ? 'Você precisa administrar duas ou mais academias para comparar unidades.'
                : 'Compare os resultados das unidades em um único relatório.'
            }
          >
            {dados.unidades.length >= 2 && (
              <Button
                variant="contained"
                color="primary"
                sx={{ mt: 1.5 }}
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => preparar('criar')}
              >
                Nova rede
              </Button>
            )}
          </VazioCentral>
        </Card>
      ) : (
        <Card sx={{ p: 2.5 }}>
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <TextField
              label="Rede"
              size="small"
              select
              value={ativa.id}
              onChange={(e) => escolher(Number(e.target.value))}
              sx={{ minWidth: 0, width: { xs: 1, sm: 230 } }}
            >
              {dados.redes.map((r) => (
                <MenuItem key={r.id} value={r.id}>
                  {r.nome}
                </MenuItem>
              ))}
            </TextField>
            <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
              {ativa.unidades.length} unidades
            </Typography>
            <Button
              variant="outlined"
              color="inherit"
              startIcon={<Iconify icon="solar:pen-2-linear" />}
              onClick={() => preparar('editar')}
            >
              Editar rede
            </Button>
            {dados.unidades.length >= 2 && (
              <Button
                variant="contained"
                color="primary"
                startIcon={<Iconify icon="mingcute:add-line" />}
                onClick={() => preparar('criar')}
              >
                Nova rede
              </Button>
            )}
            <MenuAcoes
              nome="Opções da rede"
              opcoes={[
                {
                  rotulo: 'Excluir rede',
                  perigo: true,
                  icone: 'solar:trash-bin-trash-bold',
                  executar: () => preparar('excluir'),
                },
              ]}
            />
          </Stack>
        </Card>
      )}
      {ativa && !ativa.unidades.length && (
        <Alert severity="warning">
          Acesso a uma unidade revogado. Edite a rede para escolher as unidades disponíveis.
        </Alert>
      )}
      <Dialog
        open={!!acao}
        aria-labelledby="titulo-rede"
        maxWidth="xs"
        fullWidth
        onClose={(_, motivo) => {
          if (!ocupado && motivo === 'escapeKeyDown') abrir(undefined);
        }}
      >
        <DialogTitle id="titulo-rede">
          {excluir ? 'Excluir rede?' : acao === 'criar' ? 'Nova rede' : 'Editar rede'}
        </DialogTitle>
        <DialogContent>
          {erro && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {erro}
            </Alert>
          )}
          {excluir ? (
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              <strong>{nome}</strong> será excluída. As academias e seus dados serão mantidos.
            </Typography>
          ) : (
            <Box sx={{ pt: 1 }}>
              <TextField
                fullWidth
                label="Nome da rede"
                value={nome}
                required
                onChange={(e) => setNome(e.target.value)}
                slotProps={{ htmlInput: { maxLength: 80 } }}
              />
              <Box
                component="fieldset"
                sx={{ border: 0, p: 0, m: 0, mt: 2, minWidth: 0, overflowWrap: 'anywhere' }}
              >
                <legend>Unidades · {unidades.length} de 100</legend>
                <Stack>
                  {dados.unidades.map((u) => (
                    <FormControlLabel
                      key={u.id}
                      label={u.nome}
                      control={
                        <Checkbox
                          checked={unidades.includes(u.id)}
                          disabled={
                            u.id === academia ||
                            (!unidades.includes(u.id) && unidades.length >= 100)
                          }
                          onChange={(_, ok) =>
                            marcar(ok ? [...unidades, u.id] : unidades.filter((n) => n !== u.id))
                          }
                        />
                      }
                    />
                  ))}
                </Stack>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button color="inherit" disabled={ocupado} onClick={() => abrir(undefined)}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color={excluir ? 'error' : 'primary'}
            disabled={ocupado || (!excluir && (!nome.trim() || unidades.length < 2))}
            onClick={confirmar}
          >
            {excluir ? 'Excluir' : 'Salvar rede'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
