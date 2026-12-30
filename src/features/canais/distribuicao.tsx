'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Card,
  List,
  Alert,
  Stack,
  Button,
  Avatar,
  Divider,
  ListItem,
  MenuItem,
  TextField,
  Typography,
  CardContent,
  ListItemText,
  CircularProgress,
} from '@mui/material';

import { request, type Api, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { canalPath, chaveCanais } from './dados';

type Contexto = { conta: string; academia: string; papel: string };
type DistribuicaoApi = Api['DistribuicaoAtendimentoWhatsApp'];
type Modo = DistribuicaoApi['modo'];

const modos: { valor: Modo; nome: string; descricao: string }[] = [
  { valor: 'manual', nome: 'Manual', descricao: 'A equipe escolhe quem atende.' },
  {
    valor: 'menor_carga',
    nome: 'Menor carga',
    descricao: 'Atende quem tem menos conversas abertas.',
  },
  {
    valor: 'treinador',
    nome: 'Preferência ao treinador',
    descricao: 'Sem treinador disponível, vale a menor carga.',
  },
];

export function Distribuicao({ conta, academia, papel }: Contexto) {
  const base = canalPath(academia);
  const modo = useSWR(chaveCanais('distribuicao', conta, academia, papel), () =>
    request<DistribuicaoApi>(base + '/distribuicao')
  );
  const equipe = useSWR(chaveCanais('equipe', conta, academia, papel), () =>
    request<Api['EquipeAtendimentoWhatsApp']>(base + '/equipe')
  );
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function alterar(valor: Modo) {
    setOcupado(true);
    setErro('');
    try {
      const v = await request<DistribuicaoApi>(base + '/distribuicao', {
        method: 'PUT',
        body: { modo: valor },
      });
      await modo.mutate(v, false);
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Card>
      <CardContent sx={{ p: { xs: 2, sm: 3 }, '&:last-child': { pb: { xs: 2, sm: 3 } } }}>
        <Stack spacing={2}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 0.5 }}>
            <Iconify
              icon="solar:users-group-rounded-bold-duotone"
              width={26}
              sx={{ color: 'primary.main' }}
            />
            <Typography component="h2" variant="h6">
              Distribuição
            </Typography>
          </Stack>
          {modo.isLoading && <CircularProgress size={24} />}
          {modo.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => modo.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(modo.error)}
            </Alert>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
          {modo.data && (
            <TextField
              size="small"
              select
              helperText={modos.find((m) => m.valor === modo.data?.modo)?.descricao}
              sx={{ '& .MuiFormHelperText-root': { mx: 0 } }}
              fullWidth
              label="Modo de distribuição"
              value={modo.data.modo}
              disabled={ocupado}
              onChange={(e) => {
                const escolhido = modos.find((m) => m.valor === e.target.value);
                if (escolhido) void alterar(escolhido.valor);
              }}
            >
              {modos.map((m) => (
                <MenuItem key={m.valor} value={m.valor}>
                  {m.nome}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Divider sx={{ borderStyle: 'dashed' }} />
          <Typography variant="subtitle2" component="h3">
            Equipe disponível
          </Typography>
          {equipe.isLoading && <CircularProgress size={24} />}
          {equipe.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => equipe.mutate()}>Tentar novamente</Button>}
            >
              {errorMessage(equipe.error)}
            </Alert>
          )}
          {equipe.data &&
            (equipe.data.items.some((p) => p.disponivel) ? (
              <List
                aria-label="Equipe disponível"
                disablePadding
                sx={{ maxHeight: 176, overflow: 'auto' }}
              >
                {equipe.data.items
                  .filter((p) => p.disponivel)
                  .map((p) => (
                    <ListItem
                      key={p.usuarioId}
                      disableGutters
                      disablePadding
                      sx={{ flexWrap: 'wrap', gap: 1.25, '& + li': { mt: 1.5 } }}
                    >
                      <Avatar
                        sx={{
                          height: 32,
                          width: 32,
                          fontSize: 14,
                          bgcolor: 'action.selected',
                          color: 'text.primary',
                        }}
                      >
                        {p.nome.trim().slice(0, 1).toUpperCase()}
                      </Avatar>
                      <ListItemText
                        primary={p.nome}
                        slotProps={{ primary: { variant: 'body2' } }}
                        sx={{ flex: '1 1 96px', overflowWrap: 'anywhere' }}
                      />
                      <Label color={p.carga ? 'info' : 'default'}>
                        {p.carga} {p.carga === 1 ? 'conversa' : 'conversas'}
                      </Label>
                    </ListItem>
                  ))}
              </List>
            ) : (
              <Typography variant="body2">Nenhum atendente disponível.</Typography>
            ))}
        </Stack>
      </CardContent>
    </Card>
  );
}
