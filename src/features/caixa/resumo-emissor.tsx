import type { Api } from 'src/lib/treinopp';

import { Box, Link, Stack, Alert, Button, Typography } from '@mui/material';

import { RouterLink } from 'src/routes/components';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { exibirDocumento } from './emissor-regras';

type Props = {
  config: Api['ConfiguracaoFiscal'];
  semPlanos: boolean;
  abrir: () => void;
};

export function ResumoEmissor({ config, semPlanos, abrir }: Props) {
  const { prestador, validadeCertificado, cadastro, ativa, disponivel, planosIds, ambiente } =
    config;
  const validade = validadeCertificado && new Date(validadeCertificado).toLocaleDateString('pt-BR');
  const podeCadastrar = cadastro === 'painel' && !ativa && !config.requerReativacao;
  const etapas = [
    {
      titulo: 'Prestador',
      feito: !!prestador || disponivel,
      texto: prestador
        ? prestador.nome + ' · ' + exibirDocumento(prestador.documento)
        : disponivel
          ? 'Perfil configurado no servidor.'
          : 'Identificação, endereço e dados fiscais de quem emite a nota.',
    },
    {
      titulo: 'Certificado A1',
      feito: disponivel,
      texto: validade
        ? (disponivel ? 'Válido até ' : 'Confira a validade em ') + validade
        : 'Arquivo .pfx ou .p12 e senha do titular.',
    },
    {
      titulo: 'Planos e ativação',
      feito: ativa && !semPlanos && planosIds.length > 0,
      texto: semPlanos
        ? 'Você precisa de pelo menos um plano ativo.'
        : ativa
          ? planosIds.length === 1
            ? '1 plano selecionado.'
            : planosIds.length + ' planos selecionados.'
          : 'Selecione os planos que geram nota após o pagamento.',
      abrirPlanos: semPlanos,
    },
  ];
  return (
    <>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        sx={{ justifyContent: 'space-between', alignItems: { xs: 'start', sm: 'center' }, gap: 1 }}
      >
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <Box
            sx={{
              color: 'primary.main',
              bgcolor: 'action.hover',
              borderRadius: 1.5,
              display: 'grid',
              placeItems: 'center',
              width: 48,
              height: 48,
              flexShrink: 0,
            }}
          >
            <Iconify icon="solar:document-text-bold-duotone" width={28} />
          </Box>
          <Box>
            <Typography variant="h6">Emissão automática de NFS-e</Typography>
            <Typography variant="body2" color="text.secondary">
              Emissor Nacional{' '}
              {ambiente === 'producao'
                ? '· Produção'
                : ambiente === 'homologacao'
                  ? '· Homologação'
                  : ''}
            </Typography>
          </Box>
        </Stack>
        <Label
          color={ativa ? 'success' : disponivel && !config.requerReativacao ? 'default' : 'warning'}
        >
          {ativa
            ? 'Ativa'
            : config.requerReativacao
              ? 'Revisão necessária'
              : disponivel
                ? 'Desativada'
                : 'Configuração pendente'}
        </Label>
      </Stack>
      {podeCadastrar && (
        <Button
          variant={disponivel ? 'outlined' : 'contained'}
          color="primary"
          sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
          onClick={abrir}
          startIcon={<Iconify icon="solar:upload-bold" />}
        >
          {prestador ? 'Atualizar emissor e certificado' : 'Configurar emissor'}
        </Button>
      )}
      <Box
        component="ol"
        aria-label="Etapas de configuração"
        sx={{
          listStyle: 'none',
          p: 0,
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3,minmax(0,1fr))' },
          gap: { xs: 1, md: 1.5 },
        }}
      >
        {etapas.map((etapa, i) => (
          <Stack
            component="li"
            spacing={1.5}
            direction="row"
            key={etapa.titulo}
            sx={{
              border: 1,
              borderColor: etapa.feito
                ? 'divider'
                : etapas.findIndex((e) => !e.feito) === i
                  ? 'primary.main'
                  : 'divider',
              borderRadius: 1.5,
              p: { xs: 1.5, sm: 2 },
            }}
          >
            {etapa.feito ? (
              <Iconify
                icon="solar:check-circle-bold-duotone"
                width={26}
                sx={{ color: 'success.main', flexShrink: 0 }}
              />
            ) : (
              <Box
                sx={{
                  width: 26,
                  height: 26,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  typography: 'subtitle2',
                  color: 'primary.main',
                  borderRadius: '50%',
                  bgcolor: 'action.hover',
                }}
              >
                {i + 1}
              </Box>
            )}
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              <Typography variant="subtitle2">{etapa.titulo}</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                {etapa.texto}
              </Typography>
              {etapa.abrirPlanos && (
                <Link
                  component={RouterLink}
                  href="/plans/list/"
                  variant="subtitle2"
                  underline="always"
                  sx={{
                    display: 'inline-block',
                    mt: 0.75,
                    '[data-color-scheme="dark"] &': { color: '#a9d5ff' },
                  }}
                >
                  Gerenciar planos
                </Link>
              )}
            </Box>
          </Stack>
        ))}
      </Box>
      {cadastro === 'bloqueado' ? (
        <Alert severity="error">
          O servidor não conseguiu abrir o certificado salvo. Peça ao responsável técnico para
          restaurar a chave de proteção original.
        </Alert>
      ) : cadastro === 'indisponivel' && !disponivel ? (
        <Alert severity="warning">
          O envio de certificados ainda não foi habilitado neste servidor. Peça ao responsável
          técnico para configurar a chave de proteção fiscal da API.
        </Alert>
      ) : cadastro === 'operador' ? (
        <Typography variant="body2" color="text.secondary">
          O servidor gerencia o perfil e o certificado deste espaço. Para renová-los, fale com o
          responsável técnico.
        </Typography>
      ) : null}
      {cadastro === 'painel' && config.producaoPainel && (
        <Alert severity="warning">
          O próximo cadastro de certificado neste espaço será para produção. Confira a homologação,
          a série e o próximo número da DPS antes de continuar. O ambiente atual só muda ao salvar o
          novo cadastro.
        </Alert>
      )}
      {cadastro === 'painel' &&
        !config.producaoPainel &&
        !disponivel &&
        !config.requerReativacao && (
          <Typography variant="body2" color="text.secondary">
            {validade ? 'Renove o certificado para voltar a emitir. ' : ''}O painel configura o
            ambiente de testes (homologação). Para emitir em produção, solicite a configuração no
            servidor.
          </Typography>
        )}
      {ambiente === 'homologacao' && (
        <Alert severity="info">
          Ambiente de testes. A configuração atual não emite notas de produção.
          {!config.producaoPainel &&
            ' Após a homologação, o operador deve habilitar este espaço em NFSE_A1_PRODUCAO. Desative a emissão antes de importar o A1 novamente.'}
        </Alert>
      )}
      {(ativa || config.requerReativacao) && cadastro === 'painel' && (
        <Typography variant="body2" color="text.secondary">
          Para trocar o certificado ou os dados fiscais, desative a emissão e confirme a alteração.
        </Typography>
      )}
    </>
  );
}
