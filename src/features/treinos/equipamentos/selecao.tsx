'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Dialog,
  Checkbox,
  Typography,
  IconButton,
  DialogTitle,
  DialogContent,
  DialogActions,
  FormControlLabel,
} from '@mui/material';

import { useAcaoTreino } from '../dados';
import { IconeTreino } from '../visual/icone';
import { FotoEquipamento } from '../visual/midia';
import { type Modelo, alternarModelos } from './regras';

export function Selecao({
  visiveis,
  selecionados,
  alterar,
  concluido,
}: {
  visiveis: Modelo[];
  selecionados: Modelo[];
  alterar: (itens: string[]) => void;
  concluido: (resultado: Api['ResultadoEquipamentos']) => void;
}) {
  const acao = useAcaoTreino();
  const [aberto, abrir] = useState(false);
  const codigos = selecionados.map((m) => m.modelo);
  const disponiveis = visiveis.filter((m) => m.estado === 'disponivel');
  const marcados = disponiveis.filter((m) => codigos.includes(m.modelo)).length;
  const fechar = () => {
    if (!acao.ocupado) {
      abrir(false);
      acao.setErro('');
    }
  };
  const adicionar = async () => {
    try {
      const resultado = await acao.executar<Api['ResultadoEquipamentos']>(
        '/equipamentos-treino/catalogo',
        { method: 'POST', body: { modelos: codigos } }
      );
      concluido(resultado);
    } catch {
      /* O painel mantém a seleção e exibe o erro da API. */
    }
  };
  if (!disponiveis.length && !selecionados.length && !aberto) return null;
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          justifyContent: 'space-between',
          mb: 1.75,
          flexWrap: 'wrap',
        }}
      >
        {disponiveis.length > 0 && (
          <FormControlLabel
            sx={{ m: 0, '& .MuiFormControlLabel-label': { typography: 'body2' } }}
            label={'Selecionar disponíveis (' + disponiveis.length + ')'}
            control={
              <Checkbox
                size="small"
                sx={{ pl: 0 }}
                checked={marcados === disponiveis.length}
                indeterminate={marcados > 0 && marcados < disponiveis.length}
                onChange={(_, v) => alterar(alternarModelos(codigos, disponiveis, v))}
              />
            }
          />
        )}
        {selecionados.length > 0 && (
          <Stack direction="row" spacing={1} sx={{ ml: 'auto' }}>
            <Button onClick={() => alterar([])}>Limpar seleção</Button>
            <Button variant="contained" color="primary" onClick={() => abrir(true)}>
              Revisar seleção ({selecionados.length})
            </Button>
          </Stack>
        )}
      </Box>
      <Dialog
        open={aberto}
        onClose={fechar}
        fullWidth
        maxWidth="xs"
        aria-labelledby="revisar-equipamentos"
      >
        <DialogTitle id="revisar-equipamentos">
          Adicionar à academia ({selecionados.length})
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1}>
            {selecionados.map((m) => (
              <Stack key={m.modelo} direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
                <Box
                  sx={{ width: 60, height: 48, borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}
                >
                  <FotoEquipamento modelo={m.modelo} tipo={m.tipo} />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2">{m.nome}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {m.categoria}
                  </Typography>
                </Box>
                <IconButton
                  aria-label={'Retirar ' + m.nome}
                  disabled={acao.ocupado}
                  onClick={() => {
                    alterar(alternarModelos(codigos, [m], false));
                    if (selecionados.length === 1) fechar();
                  }}
                >
                  <IconeTreino nome="fechar" />
                </IconButton>
              </Stack>
            ))}
            {!selecionados.length && <Typography>Os itens já foram adicionados.</Typography>}
          </Stack>
        </DialogContent>
        {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        <DialogActions>
          <Button disabled={acao.ocupado} onClick={fechar}>
            Cancelar
          </Button>
          <Button
            variant="contained"
            color="primary"
            disabled={acao.ocupado || !selecionados.length}
            onClick={() => void adicionar()}
          >
            Adicionar {selecionados.length}{' '}
            {selecionados.length === 1 ? 'equipamento' : 'equipamentos'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
