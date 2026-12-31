'use client';

import useSWR from 'swr';

import { Card, Grid, Alert, Stack, Button, CardHeader, Typography } from '@mui/material';

import { request, type Api, academyPath, errorMessage } from 'src/lib/treinopp';

import { AvatarCadastro } from 'src/components/foto-cadastro/avatar-cadastro';
import { formatarCep, formatarCpf, formatarTelefone } from 'src/components/campos-br/formatacao';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

import { type IAluno } from '../types/aluno';
import { statusLabels } from './table-columns';

export function AlunoProfileHome({ info }: { info: IAluno }) {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const {
    data: treinador,
    error,
    mutate,
  } = useSWR(
    academia && account && selection && info.TreinadorId
      ? ['aluno-treinador', account.id, academia, selection.role, info.TreinadorId]
      : null,
    () => request<Api['Treinador']>(academyPath(academia!, '/treinadores/' + info.TreinadorId))
  );
  const endereco = Object.entries({
    Logradouro: info.Endereco.Logradouro,
    Número: info.Endereco.Numero,
    Complemento: info.Endereco.Complemento,
    Bairro: info.Endereco.Bairro,
    Cidade: info.Endereco.Cidade,
    Estado: info.Endereco.Estado,
    CEP: info.Endereco.CEP ? formatarCep(info.Endereco.CEP) : '',
  }).filter(([, v]) => !!v);
  const dados = [
    ['Nome', info.Nome],
    ['E-mail', info.Email],
    ['Telefone', info.Telefone ? formatarTelefone(info.Telefone) : ''],
    ['Nascimento', info.DataNascimento.split('-').reverse().join('/')],
    ['CPF', info.CPF ? formatarCpf(info.CPF) : ''],
    ['Status', statusLabels[info.Status]],
    ['Reservas', String(info.MaxBookings ?? 0)],
  ].filter(([, v]) => !!v);
  return (
    <Grid container spacing={3}>
      <Grid size={{ xs: 12, md: endereco.length ? 6 : 12 }}>
        <Card>
          <CardHeader title="Informações pessoais" />
          <Stack spacing={2} sx={{ p: 3, overflowWrap: 'anywhere' }}>
            {error && (
              <Alert
                severity="error"
                action={<Button onClick={() => mutate()}>Tentar novamente</Button>}
              >
                {errorMessage(error)}
              </Alert>
            )}
            <Stack
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 222px), 1fr))',
                gap: 2,
              }}
            >
              {dados.map(([label, value]) => (
                <Stack key={label} spacing={0.25}>
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="body2">{value}</Typography>
                </Stack>
              ))}
              {treinador && (
                <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', minWidth: 0 }}>
                  <AvatarCadastro
                    nome={treinador.nome}
                    fotoId={treinador.fotoId}
                    src={treinador.foto || undefined}
                    sx={{ width: 36, height: 36 }}
                  />
                  <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                    <Typography variant="caption" color="text.secondary">
                      Treinador
                    </Typography>
                    <Typography variant="body2">{treinador.nome}</Typography>
                  </Stack>
                </Stack>
              )}
            </Stack>
          </Stack>
        </Card>
      </Grid>
      {!!endereco.length && (
        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <CardHeader title="Endereço" />
            <Stack spacing={2} sx={{ p: 3, overflowWrap: 'anywhere' }}>
              {endereco.map(([label, value]) => (
                <Stack key={label} spacing={0.25}>
                  <Typography variant="caption" color="text.secondary">
                    {label}
                  </Typography>
                  <Typography variant="body2">{value}</Typography>
                </Stack>
              ))}
            </Stack>
          </Card>
        </Grid>
      )}
    </Grid>
  );
}
