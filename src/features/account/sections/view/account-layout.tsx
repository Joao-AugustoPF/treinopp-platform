'use client';

import type { DashboardContentProps } from 'src/layouts/dashboard';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { removeLastSlash } from 'minimal-shared/utils';

import {
  Box,
  Tab,
  Tabs,
  Button,
  Dialog,
  DialogTitle,
  DialogActions,
  DialogContent,
} from '@mui/material';

import { paths } from 'src/routes/paths';
import { usePathname } from 'src/routes/hooks';
import { RouterLink } from 'src/routes/components';

import { DashboardContent } from 'src/layouts/dashboard';

import { Iconify } from 'src/components/iconify';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';

import { useAuthContext } from 'src/auth/hooks';

import { EdicaoConta, type Situacao, type NavegacaoConta } from '../../alteracoes-conta';

export function AccountLayout({ children, ...other }: DashboardContentProps) {
  const pathname = removeLastSlash(usePathname());
  const router = useRouter();
  const { membership, selection } = useAuthContext();
  const personal = membership?.tipo === 'personal';
  const [situacao, setSituacao] = useState<Situacao>('limpo');
  const [destino, setDestino] = useState('');
  const edicao = useMemo(() => {
    const aoNavegar: NavegacaoConta = (href) => (evento) => {
      if (situacao === 'limpo') return;
      evento.preventDefault();
      if (situacao === 'pendente' && pathname !== href) setDestino(href);
    };
    return { atualizar: setSituacao, aoNavegar };
  }, [pathname, situacao]);
  const abas = [
    {
      label: 'Meu perfil',
      curto: 'Perfil',
      descricao: 'Dados pessoais e privacidade',
      icon: 'solar:user-id-bold-duotone',
      href: paths.account.root,
    },
    {
      label: personal ? 'Meu espaço' : 'Minha academia',
      curto: personal ? 'Espaço' : 'Academia',
      descricao: 'Capa, contato e localização',
      icon: 'solar:home-2-bold-duotone',
      href: paths.account.root + '/academia',
    },
    {
      label: 'Notificações',
      curto: 'Notificações',
      descricao: 'Avisos e preferências do app',
      icon: 'solar:bell-bing-bold-duotone',
      href: paths.account.root + '/notifications',
    },
  ];
  const atual = abas.findIndex((a) => a.href === pathname);
  return (
    <DashboardContent {...other}>
      <CustomBreadcrumbs
        heading="Minha conta"
        links={[{ name: 'Dashboard', href: '/' }, { name: 'Minha conta' }]}
        sx={{ mb: { xs: 2.5, md: 3.5 } }}
      />
      <Tabs
        value={pathname}
        aria-label="Seções de Minha conta"
        variant="fullWidth"
        sx={{
          mb: { xs: 2.5, md: 3.5 },
          minHeight: 0,
          '& .MuiTabs-indicator': { display: 'none' },
          '& .MuiTabs-list': { gap: { xs: '6px', sm: '16px', md: '24px' } },
          '& .MuiTab-root': {
            flex: 1,
            maxWidth: 'none',
            minWidth: 0,
            flexDirection: { xs: 'column', sm: 'row' },
            alignItems: 'center',
            justifyContent: { xs: 'center', sm: 'flex-start' },
            textAlign: { xs: 'center', sm: 'left' },
            gap: { xs: 0.5, sm: 1.25, md: 1.75 },
            px: { xs: 0.25, sm: 1.5, md: 2.5 },
            py: { xs: 1.25, sm: 1.75 },
            borderRadius: 1.5,
            border: 1,
            borderColor: 'divider',
            color: 'text.secondary',
            textTransform: 'none',
            bgcolor: 'background.paper',
            '&.Mui-selected': {
              bgcolor: 'rgba(24, 103, 232, 0.07)',
              color: 'primary.main',
              borderColor: 'primary.main',
            },
            '&:hover': { bgcolor: 'action.hover' },
            '&.Mui-focusVisible': { outline: '2px solid currentColor', outlineOffset: -4 },
            '[data-color-scheme="dark"] &.Mui-selected': {
              color: '#a9d5ff',
              bgcolor: 'rgba(90, 161, 255, 0.12)',
              borderColor: '#80b9f7',
            },
          },
        }}
      >
        {abas.map((aba, i) => (
          <Tab
            component={RouterLink}
            key={aba.href}
            id={'conta-' + i}
            aria-label={aba.label}
            aria-controls={i === atual ? 'secao-conta' : undefined}
            icon={
              <Box
                component="span"
                sx={{
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  bgcolor: { sm: 'action.hover' },
                  width: { xs: 24, sm: 38 },
                  height: { xs: 24, sm: 38 },
                  borderRadius: 1.25,
                  m: '0 !important',
                }}
              >
                <Iconify width={23} icon={aba.icon} />
              </Box>
            }
            iconPosition="start"
            label={
              <Box component="span" sx={{ minWidth: 0 }}>
                <Box
                  component="span"
                  sx={{ display: { xs: 'none', sm: 'block' }, typography: 'subtitle2' }}
                >
                  {aba.label}
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: { sm: 'none' },
                    fontSize: 'clamp(11px,3.1vw,13px)',
                    fontWeight: 600,
                  }}
                >
                  {aba.curto}
                </Box>
                <Box
                  component="span"
                  sx={{
                    display: { xs: 'none', md: 'block' },
                    typography: 'caption',
                    mt: 0.25,
                    color: 'text.secondary',
                  }}
                >
                  {aba.descricao}
                </Box>
              </Box>
            }
            value={aba.href}
            href={aba.href}
            onNavigate={edicao.aoNavegar(aba.href)}
          />
        ))}
      </Tabs>
      <EdicaoConta.Provider value={edicao}>
        <Box
          role="tabpanel"
          id="secao-conta"
          aria-labelledby={'conta-' + atual}
          key={[selection?.accountId, selection?.academyId, selection?.role].join(':')}
        >
          {children}
        </Box>
      </EdicaoConta.Provider>
      <Dialog
        open={!!destino}
        onClose={() => setDestino('')}
        aria-labelledby="descartar-conta"
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle id="descartar-conta">Descartar alterações?</DialogTitle>
        <DialogContent>
          Se sair desta aba agora, você perderá as alterações que ainda não salvou.
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={() => setDestino('')}>Continuar editando</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              router.push(destino);
              setDestino('');
            }}
          >
            Descartar e sair
          </Button>
        </DialogActions>
      </Dialog>
    </DashboardContent>
  );
}
