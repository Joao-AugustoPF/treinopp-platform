'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';

import { Box, Tab, Card, Tabs, Alert, Stack, Button, Avatar, Typography } from '@mui/material';

import { paths } from 'src/routes/paths';
import { RouterLink } from 'src/routes/components';
import { usePathname, useSearchParams } from 'src/routes/hooks';

import { CONFIG } from 'src/global-config';
import { DashboardContent } from 'src/layouts/dashboard';
import { ApiError, errorMessage } from 'src/lib/treinopp';
import { AlunoFinanceiro } from 'src/features/financeiro/aluno-financeiro';

import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';
import { EmptyContent } from 'src/components/empty-content';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { ProfileCover } from 'src/components/foto-cadastro/profile-cover';
import { useFotoCadastro } from 'src/components/foto-cadastro/avatar-cadastro';

import { useAuthContext } from 'src/auth/hooks';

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
  const financeiro = tab === 'financeiro';
  const inativo = aluno.Status === 'INACTIVE';
  const menuAluno = gerencia && (
    <MenuAcoes
      nome={financeiro ? 'Aluno' : 'Opções do aluno'}
      texto={financeiro ? 'Aluno' : undefined}
      opcoes={[
        financeiro && {
          rotulo: 'Editar cadastro',
          icone: 'solar:pen-2-linear',
          executar: () => setAcao('editar'),
        },
        {
          rotulo: 'Convite',
          icone: 'solar:letter-bold',
          desabilitada: aluno.Status !== 'ACTIVE' && aluno.Status !== 'PENDING',
          executar: () => setAcao('convite'),
        },
        {
          rotulo: inativo ? 'Reativar aluno' : 'Inativar aluno',
          icone: inativo ? 'solar:check-circle-bold' : 'solar:forbidden-bold-duotone',
          perigo: !inativo,
          executar: () => setAcao(inativo ? 'reativar' : 'inativar'),
        },
      ]}
    />
  );
  const tabs = [
    { value: '', label: 'Informações', curto: 'Dados', icon: 'solar:user-id-bold' },
    ...(permiteFicha
      ? [{ value: 'triagem', label: 'Triagem', icon: 'solar:document-text-bold-duotone' }]
      : []),
    { value: 'history', label: 'Histórico', icon: 'solar:history-bold' },
    ...(gerencia
      ? [
          {
            value: 'financeiro',
            label: 'Matrícula e mensalidades',
            curto: 'Matrícula',
            icon: 'solar:dollar-minimalistic-bold',
          },
        ]
      : []),
  ];
  return (
    <DashboardContent>
      <CustomBreadcrumbs
        heading={financeiro ? undefined : aluno.Nome}
        action={
          gerencia &&
          !financeiro && (
            <Stack direction="row" sx={{ gap: 0.5, alignItems: 'center' }}>
              <Button
                variant="outlined"
                startIcon={<Iconify icon="solar:pen-2-linear" />}
                onClick={() => setAcao('editar')}
              >
                Editar
              </Button>
              {menuAluno}
            </Stack>
          )
        }
        links={[
          { name: 'Dashboard', href: paths.dashboard.root },
          { name: 'Alunos', href: paths.aluno.list },
          { name: financeiro ? 'Matrícula' : aluno.Nome },
        ]}
        sx={{ mb: financeiro ? 2 : 3 }}
      />
      <Card
        sx={{
          mb: 3,
          position: 'relative',
          ...(financeiro && {
            boxShadow: 'none',
            borderRadius: 0,
            borderBottom: 1,
            borderColor: 'divider',
          }),
        }}
      >
        {financeiro ? (
          <Stack direction="row" sx={{ mb: 2, alignItems: 'center', gap: 1.5 }}>
            <Avatar
              alt={aluno.Nome}
              src={foto.url || ''}
              sx={{ width: 48, height: 48, bgcolor: 'primary.main', color: 'common.white' }}
            >
              {aluno.Nome[0]}
            </Avatar>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography component="h1" variant="h5" sx={{ overflowWrap: 'anywhere' }}>
                {aluno.Nome}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Cadastro · {statusLabels[aluno.Status]}
              </Typography>
            </Box>
            {menuAluno}
          </Stack>
        ) : (
          <ProfileCover
            avatarUrl={foto.url || ''}
            role={statusLabels[aluno.Status]}
            name={aluno.Nome}
            coverUrl={CONFIG.assetsDir + '/assets/images/banners/aluno.webp'}
          />
        )}
        <Box
          sx={{
            display: 'flex',
            justifyContent: financeiro ? 'flex-start' : { xs: 'center', md: 'flex-end' },
            bgcolor: 'background.paper',
            px: financeiro ? 0 : { sm: 2 },
            width: 1,
          }}
        >
          <Tabs
            value={tab}
            variant="scrollable"
            scrollButtons="auto"
            aria-label="Seções do aluno"
            sx={(theme) => ({
              [theme.breakpoints.down('sm')]: {
                width: 1,
                '& .MuiTabs-list': { gap: 0 },
                '& .MuiTab-root': {
                  flex: '1 1 0',
                  flexDirection: 'column',
                  gap: 0.5,
                  minWidth: 0,
                  fontSize: 12,
                },
                '& .MuiTab-icon': { margin: 0, width: 20, height: 20 },
              },
            })}
          >
            {tabs.map((t) => (
              <Tab
                key={t.value}
                value={t.value}
                label={
                  'curto' in t ? (
                    <span>
                      <Box component="span" sx={{ display: { xs: 'inline', sm: 'none' } }}>
                        {t.curto}
                      </Box>
                      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                        {t.label}
                      </Box>
                    </span>
                  ) : (
                    t.label
                  )
                }
                icon={<Iconify width={24} icon={t.icon} />}
                component={RouterLink}
                href={pathname + (t.value ? '?tab=' + t.value : '')}
              />
            ))}
          </Tabs>
        </Box>
      </Card>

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
