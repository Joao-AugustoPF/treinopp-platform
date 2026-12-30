'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { Box, Tab, Card, Tabs, Alert, Stack, Button } from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';
import { usePathname, useSearchParams } from 'src/routes/hooks';

import { CONFIG } from 'src/global-config';
import { DashboardContent } from 'src/layouts/dashboard';
import { ApiError, errorMessage } from 'src/lib/treinopp';
import { AlunoFinanceiro } from 'src/features/financeiro/aluno-financeiro';

import { Iconify } from 'src/components/iconify';
import { EmptyContent } from 'src/components/empty-content';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { useFotoCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useAuthContext } from 'src/auth/hooks';

import { ProfileCover } from '../profile-cover';
import { statusLabels } from '../table-columns';
import { podeGerenciarAlunos } from '../../alunos-dados';
import { AlunoProfileHome } from '../aluno-profile-home';
import { useAlunoById } from '../../hooks/use-aluno-by-id';
import { AlunoProfileHistory } from '../aluno-profile-history';
import { type AcaoAluno, AlunoAcoesDialog } from '../aluno-acoes';

const TriagemAluno = dynamic(() =>
  import('src/features/treinos/triagem-aluno').then((m) => m.TriagemAluno)
);

export function AlunoDetailsView({ id }: { id: string }) {
  const pathname = usePathname();
  const search = useSearchParams();
  const { selection, membership } = useAuthContext();
  const gerencia = podeGerenciarAlunos(selection?.role);
  const { aluno, isLoading, error, mutate } = useAlunoById(id);
  const foto = useFotoCadastro(aluno?.FotoId);
  const [acao, setAcao] = useState<AcaoAluno | null>(null);
  const permiteFicha =
    aluno?.Status === 'ACTIVE' &&
    (selection?.role === 'OWNER' ||
      (selection?.role === 'TRAINER' &&
        !!membership?.treinadorId &&
        String(membership.treinadorId) === aluno.TreinadorId));
  const requested = search.get('tab') ?? '';
  const tab =
    requested === 'history' ||
    (requested === 'triagem' && permiteFicha) ||
    (requested === 'financeiro' && gerencia)
      ? requested
      : '';
  if (isLoading) return <DashboardContent>Carregando aluno...</DashboardContent>;
  if (error && !(error instanceof ApiError && error.status === 404))
    return (
      <DashboardContent>
        <Alert severity="error" action={<Button onClick={() => mutate()}>Tentar novamente</Button>}>
          {errorMessage(error)}
        </Alert>
      </DashboardContent>
    );
  if (!aluno)
    return (
      <DashboardContent>
        <EmptyContent
          title="Aluno não encontrado"
          description="Volte à lista para consultar os alunos disponíveis."
          action={
            <Button component={RouterLink} href={paths.aluno.list} sx={{ mt: 2 }}>
              Voltar para alunos
            </Button>
          }
          sx={{ py: 5 }}
        />
      </DashboardContent>
    );
  const tabs = [
    { value: '', label: 'Informações', icon: 'solar:user-id-bold' },
    ...(permiteFicha
      ? [{ value: 'triagem', label: 'Triagem', icon: 'solar:document-text-bold-duotone' }]
      : []),
    { value: 'history', label: 'Histórico', icon: 'solar:history-bold' },
    ...(gerencia
      ? [{ value: 'financeiro', label: 'Mensalidades', icon: 'solar:dollar-minimalistic-bold' }]
      : []),
  ];
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading={aluno.Nome}
        links={[
          { name: 'Dashboard', href: paths.dashboard.root },
          { name: 'Alunos', href: paths.aluno.list },
          { name: aluno.Nome },
        ]}
        sx={{ mb: 3 }}
      />
      <Card sx={{ mb: 3, position: 'relative' }}>
        <ProfileCover
          avatarUrl={foto.url || ''}
          role={statusLabels[aluno.Status]}
          name={aluno.Nome}
          coverUrl={CONFIG.assetsDir + '/assets/images/banners/aluno-banner.jpg'}
        />
        <Box
          sx={{
            display: 'flex',
            justifyContent: { xs: 'center', md: 'flex-end' },
            bgcolor: 'background.paper',
            width: 1,
          }}
        >
          <Tabs value={tab} variant="scrollable" scrollButtons="auto" aria-label="Seções do aluno">
            {tabs.map((t) => (
              <Tab
                key={t.value}
                value={t.value}
                label={t.label}
                icon={<Iconify width={24} icon={t.icon} />}
                component={RouterLink}
                href={pathname + (t.value ? '?tab=' + t.value : '')}
              />
            ))}
          </Tabs>
        </Box>
      </Card>
      {gerencia && (
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap', mb: 3 }}>
          <Button variant="contained" onClick={() => setAcao('editar')}>
            Editar
          </Button>
          <Button onClick={() => setAcao(aluno.Status === 'INACTIVE' ? 'reativar' : 'inativar')}>
            {aluno.Status === 'INACTIVE' ? 'Reativar' : 'Inativar'}
          </Button>
          <Button
            disabled={aluno.Status !== 'ACTIVE' && aluno.Status !== 'PENDING'}
            onClick={() => setAcao('convite')}
          >
            Convite
          </Button>
        </Stack>
      )}
      {tab === '' && <AlunoProfileHome info={aluno} />}
      {tab === 'triagem' && permiteFicha && (
        <TriagemAluno
          key={[selection?.accountId, selection?.academyId, selection?.role, aluno.Id].join(':')}
          alunoId={Number(aluno.Id)}
          nome={aluno.Nome}
        />
      )}
      {tab === 'history' && <AlunoProfileHistory info={aluno} />}
      {tab === 'financeiro' && gerencia && <AlunoFinanceiro alunoId={Number(aluno.Id)} />}
      {acao && (
        <AlunoAcoesDialog key={acao} acao={acao} aluno={aluno} onClose={() => setAcao(null)} />
      )}
    </DashboardContent>
  );
}
