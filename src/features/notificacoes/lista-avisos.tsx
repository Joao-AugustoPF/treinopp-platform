'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Alert,
  Table,
  Button,
  Dialog,
  Tooltip,
  TableRow,
  TableBody,
  TableCell,
  TableHead,
  IconButton,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  TableContainer,
} from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { AvisoItem, AvisosVazios, tipoAvisoLabel, dataComunicacao } from './aviso-item';

export function ListaAvisos({
  avisos,
  ocupado,
  ler,
  apagar,
  erro,
}: {
  avisos: Api['Aviso'][];
  ocupado: boolean;
  ler: (id: number) => void;
  apagar: (id: number) => void;
  erro: string | null;
}) {
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const aviso = avisos.find((item) => item.id === selecionado);
  if (!avisos.length) return <AvisosVazios />;
  return (
    <>
      <Box sx={{ display: { xs: 'block', md: 'none' } }}>
        {avisos.map((item) => (
          <AvisoItem
            key={item.id}
            aviso={item}
            ocupado={ocupado}
            aoLer={() => ler(item.id)}
            aoApagar={() => apagar(item.id)}
          />
        ))}
      </Box>
      <TableContainer sx={{ display: { xs: 'none', md: 'block' } }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Título</TableCell>
              <TableCell>Tipo</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Criada</TableCell>
              <TableCell align="right">Ações</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {avisos.map((item) => (
              <TableRow key={item.id} hover>
                <TableCell sx={{ maxWidth: 360 }}>
                  <Button onClick={() => setSelecionado(item.id)} sx={{ p: 0, textAlign: 'left' }}>
                    {item.titulo}
                  </Button>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {item.mensagem}
                  </Typography>
                </TableCell>
                <TableCell>{tipoAvisoLabel[item.tipo]}</TableCell>
                <TableCell>
                  <Label variant="soft" color={item.lida ? 'success' : 'warning'}>
                    {item.lida ? 'Lida' : 'Não lida'}
                  </Label>
                </TableCell>
                <TableCell>{dataComunicacao(item.criadoEm)}</TableCell>
                <TableCell align="right">
                  {!item.lida && (
                    <Tooltip title="Marcar como lida">
                      <span>
                        <IconButton
                          disabled={ocupado}
                          aria-label="Marcar como lida"
                          onClick={() => ler(item.id)}
                        >
                          <Iconify icon="eva:checkmark-fill" />
                        </IconButton>
                      </span>
                    </Tooltip>
                  )}
                  <Tooltip title="Apagar">
                    <span>
                      <IconButton
                        disabled={ocupado}
                        aria-label="Apagar aviso"
                        onClick={() => apagar(item.id)}
                      >
                        <Iconify icon="solar:trash-bin-trash-bold" />
                      </IconButton>
                    </span>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <Dialog open={!!aviso} onClose={() => setSelecionado(null)} fullWidth maxWidth="sm">
        <DialogTitle>{aviso?.titulo}</DialogTitle>
        <DialogContent>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {aviso?.mensagem}
          </Typography>
          {erro && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {erro}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelecionado(null)}>Fechar</Button>
          {aviso && !aviso.lida && (
            <Button variant="contained" disabled={ocupado} onClick={() => ler(aviso.id)}>
              Marcar como lida
            </Button>
          )}
        </DialogActions>
      </Dialog>
    </>
  );
}
