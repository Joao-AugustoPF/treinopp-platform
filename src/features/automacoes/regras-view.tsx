'use client';

import useSWR from 'swr';
import { useState } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Switch,
  Collapse,
  TextField,
  ButtonBase,
  Typography,
  CardContent,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { baseAutomacao } from './dados';
import { request, type Api, errorMessage } from '../../lib/treinopp';
import {
  nomes,
  previa,
  motivos,
  erroRegra,
  type Motivo,
  alterarRegra,
  type Configuracao,
} from './regras';

export function RegrasAutomacao({
  academia,
  oficial,
  contexto,
}: {
  academia: number;
  oficial: boolean;
  contexto: string;
}) {
  const { data, error, mutate } = useSWR(
    [contexto, baseAutomacao(academia) + '/automacao'],
    ([, path]) => request<Configuracao>(path)
  );
  if (error && !data)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void mutate()}>Tentar novamente</Button>}
      >
        {errorMessage(error)}
      </Alert>
    );
  if (!data) return <Typography>Carregando regras...</Typography>;
  return (
    <Editor
      inicial={data}
      academia={academia}
      oficial={oficial}
      atualizar={async () => {
        await mutate();
      }}
    />
  );
}

function Editor({
  inicial,
  academia,
  oficial,
  atualizar,
}: {
  inicial: Configuracao;
  academia: number;
  oficial: boolean;
  atualizar: () => Promise<void>;
}) {
  const [config, setConfig] = useState(inicial);
  const [aberta, setAberta] = useState<Motivo>();
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  function alterar(
    motivo: Motivo,
    campo: keyof Api['RegraAutomacaoWhatsApp'],
    valor: string | boolean | number
  ) {
    if (ocupado) return;
    setConfig((anterior) => alterarRegra(anterior, ocupado, motivo, campo, valor));
    setMensagem('');
  }
  async function salvar() {
    for (const motivo of motivos) {
      const falha = erroRegra(config[motivo], motivo, oficial);
      if (falha) {
        setAberta(motivo);
        setErro(nomes[motivo] + ' · ' + falha);
        return;
      }
    }
    setOcupado(true);
    setErro('');
    setMensagem('');
    try {
      await request<Configuracao>(baseAutomacao(academia) + '/automacao', {
        method: 'PUT',
        body: config,
      });
      setMensagem('Regras salvas. Nenhum envio realizado.');
      await atualizar();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }
  return (
    <Stack spacing={2}>
      {motivos.map((motivo) => {
        const r = config[motivo];
        return (
          <Card key={motivo}>
            <Stack
              direction="row"
              sx={{ px: { xs: 1.5, sm: 2.5 }, py: 1.5, alignItems: 'center', gap: 1 }}
            >
              <ButtonBase
                onClick={() => setAberta(aberta === motivo ? undefined : motivo)}
                aria-expanded={aberta === motivo}
                aria-controls={'regra-' + motivo}
                sx={{
                  textAlign: 'left',
                  flex: 1,
                  minWidth: 0,
                  gap: 1.5,
                  py: 0.5,
                  borderRadius: 1,
                  '&.Mui-focusVisible': { outline: '2px solid', outlineColor: 'primary.main' },
                }}
              >
                <Iconify
                  icon={
                    aberta === motivo
                      ? 'solar:alt-arrow-down-linear'
                      : 'solar:alt-arrow-right-linear'
                  }
                  width={18}
                />
                <Box component="span" sx={{ flex: 1 }}>
                  <Typography component="span" sx={{ display: 'block' }} variant="subtitle1">
                    {nomes[motivo]}
                  </Typography>
                  <Typography component="span" variant="body2" color="text.secondary">
                    {Number.isNaN(r.dias)
                      ? 'Confira os dias'
                      : r.dias === 0
                        ? 'No dia'
                        : r.dias +
                          (r.dias === 1 ? ' dia' : ' dias') +
                          (motivo === 'vencimento' ? ' antes' : ' depois')}{' '}
                    · {r.horario}
                  </Typography>
                </Box>
              </ButtonBase>
              <Switch
                checked={r.ativa}
                color="primary"
                disabled={ocupado}
                slotProps={{ input: { 'aria-label': nomes[motivo] } }}
                onChange={(_, ativo) => {
                  alterar(motivo, 'ativa', ativo);
                  if (ativo) setAberta(motivo);
                }}
              />
            </Stack>
            <Collapse in={aberta === motivo} id={'regra-' + motivo}>
              <CardContent sx={{ pt: 1 }}>
                <Stack spacing={2}>
                  <Box
                    sx={{
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        sm: 'repeat(2, minmax(0, 1fr))',
                      },
                      gap: 2,
                    }}
                  >
                    <TextField
                      fullWidth
                      disabled={ocupado}
                      label={motivo === 'vencimento' ? 'Dias antes' : 'Dias após'}
                      type="number"
                      value={Number.isNaN(r.dias) ? '' : r.dias}
                      onChange={(e) =>
                        alterar(
                          motivo,
                          'dias',
                          e.target.value === '' ? NaN : Number(e.target.value)
                        )
                      }
                    />
                    <CampoData
                      tipo="hora"
                      disabled={ocupado}
                      label="Horário"
                      value={r.horario}
                      onChange={(valor) => alterar(motivo, 'horario', valor)}
                    />
                  </Box>
                  {oficial ? (
                    <Stack spacing={2}>
                      <TextField
                        disabled={ocupado}
                        label="Nome do modelo aprovado na Cloud"
                        value={r.templateNome}
                        onChange={(e) => alterar(motivo, 'templateNome', e.target.value)}
                      />
                      <TextField
                        disabled={ocupado}
                        label="Idioma do modelo"
                        value={r.templateIdioma}
                        placeholder="pt_BR"
                        onChange={(e) => alterar(motivo, 'templateIdioma', e.target.value)}
                      />
                      <Typography variant="caption">
                        Parâmetros do modelo aprovado · nome e{' '}
                        {motivo === 'inatividade' ? 'dias' : 'vencimento ISO'}.
                      </Typography>
                    </Stack>
                  ) : (
                    <Stack spacing={2}>
                      <TextField
                        disabled={ocupado}
                        label="Texto Evolution"
                        multiline
                        minRows={2}
                        value={r.texto}
                        onChange={(e) => alterar(motivo, 'texto', e.target.value)}
                        helperText={
                          'Variáveis · {nome} e ' +
                          (motivo === 'inatividade' ? '{dias}' : '{vencimento}')
                        }
                      />
                      <Box
                        component="details"
                        sx={{
                          typography: 'body2',
                          overflowWrap: 'anywhere',
                          '& summary': { cursor: 'pointer', typography: 'subtitle2', mb: 1 },
                        }}
                      >
                        <summary>Prévia da mensagem</summary>
                        {previa(r, motivo, 'Nome do aluno', '2026-12-31')}
                      </Box>
                    </Stack>
                  )}
                </Stack>
              </CardContent>
            </Collapse>
          </Card>
        );
      })}
      {erro && <Alert severity="error">{erro}</Alert>}
      {mensagem && <Alert severity="success">{mensagem}</Alert>}
      <Stack
        direction="row"
        sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5, justifyContent: 'space-between' }}
      >
        <Typography variant="caption" color="text.secondary">
          Somente contatos únicos com consentimento válido.
        </Typography>
        <Button variant="contained" disabled={ocupado} onClick={() => void salvar()}>
          Salvar regras
        </Button>
      </Stack>
    </Stack>
  );
}
