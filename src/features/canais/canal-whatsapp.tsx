'use client';

import useSWR from 'swr';
import { useState, useEffect } from 'react';

import {
  Box,
  Alert,
  Stack,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  CardContent,
  DialogTitle,
  DialogContent,
  DialogActions,
  CircularProgress,
} from '@mui/material';

import { request, type Api, errorMessage } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { formatarTelefone } from 'src/components/campos-br/formatacao';

import { canalPath, chaveCanais } from './dados';
import {
  qrValido,
  dadosOficiais,
  acaoPareamento,
  provedorInicial,
  selecionarProvedor,
} from './regras';

type Canal = Api['CanalWhatsApp'];
type Contexto = { conta: string; academia: string; papel: string };
function semQr(canal: Canal): Canal {
  const copia = { ...canal };
  delete copia.qrCode;
  return copia;
}

export function CanalWhatsApp({ conta, academia, papel }: Contexto) {
  const caminho = canalPath(academia);
  const canal = useSWR(chaveCanais('canal', conta, academia, papel), async () =>
    semQr(await request<Canal>(caminho))
  );
  const [provedor, setProvedor] = useState<'evolution' | 'oficial'>();
  const [qr, setQr] = useState<string>();
  const [aguardando, setAguardando] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [waba, setWaba] = useState('');
  const [numero, setNumero] = useState('');
  const [token, setToken] = useState('');
  const [ajuda, setAjuda] = useState(false);
  const [verificado, setVerificado] = useState(false);
  const atual = canal.data;
  const escolhido = atual && provedorInicial({ ...atual, provedor: provedor ?? atual.provedor });
  const pendente = aguardando || atual?.estado === 'criando' || atual?.estado === 'conectando';
  const ativo = atual?.conectado || pendente;
  const renovar = atual && acaoPareamento(atual, aguardando);
  const { mutate: atualizarCanal } = canal;

  useEffect(() => {
    if (!pendente) return undefined;
    const timer = window.setInterval(() => {
      void atualizarCanal()
        .then((v) => {
          if (!v) return;
          if (v.conectado) {
            setAguardando(false);
            setQr(undefined);
          } else if (v.estado === 'desconectado' || !v.disponivelEvolution) {
            setAguardando(false);
            setQr(undefined);
            setErro('Conexão encerrada. Gere outro QR Code.');
          }
        })
        .catch(() => {
          setErro('Falha ao atualizar. Tente novamente ou desconecte.');
        });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pendente, atualizarCanal]);

  async function executar(acao: () => Promise<void>) {
    if (ocupado) return;
    setOcupado(true);
    setErro('');
    try {
      await acao();
    } catch (e) {
      setErro(errorMessage(e));
    } finally {
      setOcupado(false);
    }
  }

  function parear() {
    void executar(async () => {
      const v = await request<Canal>(caminho + '/evolution', { method: 'POST' });
      await canal.mutate(semQr(v), false);
      setQr(qrValido(v.qrCode) ? v.qrCode : undefined);
      setAguardando(!v.conectado);
      if (v.qrCode && !qrValido(v.qrCode)) setErro('O QR recebido é inválido. Renove o código.');
    });
  }

  function conectarOficial() {
    const dados = dadosOficiais(waba, numero, token);
    if (!dados) {
      setErro('Informe IDs válidos e um token de pelo menos 8 caracteres.');
      return;
    }
    void executar(async () => {
      const v = await request<Canal>(caminho, { method: 'PUT', body: dados });
      setToken('');
      await canal.mutate(semQr(v), false);
      setQr(undefined);
      setAguardando(false);
    });
  }

  function desconectar() {
    void executar(async () => {
      await request(caminho, { method: 'DELETE' });
      setQr(undefined);
      setAguardando(false);
      setToken('');
      setWaba('');
      setNumero('');
      setProvedor(undefined);
      setConfirmar(false);
      await canal.mutate();
    });
  }

  return (
    <CardContent sx={{ p: { xs: 2, sm: 3 }, flexGrow: 1 }}>
      <Stack spacing={2.5}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
          <Iconify icon="mingcute:whatsapp-fill" width={26} sx={{ color: 'success.main' }} />
          <Typography component="h2" variant="h6" sx={{ flexGrow: 1 }}>
            Conexão
          </Typography>
          {atual && (
            <Label
              role="status"
              color={atual.conectado ? 'success' : pendente ? 'warning' : 'default'}
            >
              {atual.conectado
                ? 'Conectado'
                : pendente
                  ? 'Pareando'
                  : atual.disponivel
                    ? 'Desconectado'
                    : 'Indisponível'}
            </Label>
          )}
        </Stack>
        {canal.isLoading && <CircularProgress size={24} aria-label="Consultando WhatsApp" />}
        {canal.error && (
          <Alert
            severity="error"
            action={<Button onClick={() => canal.mutate()}>Tentar novamente</Button>}
          >
            {errorMessage(canal.error)}
          </Alert>
        )}
        {erro && <Alert severity="error">{erro}</Alert>}
        {atual &&
          (ativo ? (
            <Stack spacing={2}>
              {qr && !atual.conectado && (
                <Box
                  component="img"
                  src={qr}
                  alt="QR para parear o WhatsApp"
                  sx={{ alignSelf: 'center', width: 220, maxWidth: 1, aspectRatio: '1' }}
                />
              )}
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Box sx={{ flex: '1 1 140px' }}>
                  {atual.telefone && (
                    <Typography variant="subtitle1">{formatarTelefone(atual.telefone)}</Typography>
                  )}
                  <Typography variant="body2" color="text.secondary">
                    {atual.provedor === 'evolution' ? 'Evolution' : 'WhatsApp Cloud API oficial'}
                  </Typography>
                </Box>
                {renovar && (
                  <Button
                    variant="soft"
                    disabled={ocupado || !atual.disponivelEvolution}
                    onClick={parear}
                  >
                    {renovar}
                  </Button>
                )}
                <Button color="error" disabled={ocupado} onClick={() => setConfirmar(true)}>
                  Desconectar
                </Button>
              </Stack>
            </Stack>
          ) : (
            <Stack spacing={2}>
              {atual.disponivel && escolhido ? (
                <>
                  <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    sx={{ alignItems: { sm: 'center' } }}
                  >
                    <TextField
                      select
                      label="Provedor"
                      fullWidth
                      size="small"
                      value={escolhido}
                      disabled={ocupado}
                      onChange={(e) => {
                        const valor = selecionarProvedor(e.target.value);
                        if (
                          !valor ||
                          (valor === 'evolution'
                            ? !atual.disponivelEvolution
                            : !atual.disponivelOficial)
                        )
                          return;
                        setProvedor(valor);
                        setToken('');
                        setErro('');
                      }}
                    >
                      <MenuItem value="evolution" disabled={!atual.disponivelEvolution}>
                        Evolution
                      </MenuItem>
                      <MenuItem value="oficial" disabled={!atual.disponivelOficial}>
                        WhatsApp Cloud API oficial
                      </MenuItem>
                    </TextField>

                    {escolhido === 'evolution' && (
                      <Button disabled={ocupado} variant="contained" onClick={parear}>
                        Conectar
                      </Button>
                    )}
                  </Stack>
                  {escolhido === 'oficial' && (
                    <>
                      <TextField
                        size="small"
                        label="ID da conta WhatsApp (WABA)"
                        fullWidth
                        disabled={ocupado}
                        value={waba}
                        onChange={(e) => setWaba(e.target.value)}
                      />
                      <TextField
                        size="small"
                        label="ID do número"
                        disabled={ocupado}
                        value={numero}
                        onChange={(e) => setNumero(e.target.value)}
                      />
                      <TextField
                        size="small"
                        label="Token de acesso"
                        disabled={ocupado}
                        fullWidth
                        type="password"
                        autoComplete="new-password"
                        value={token}
                        onChange={(e) => setToken(e.target.value)}
                      />
                      <Button
                        variant="contained"
                        disabled={ocupado}
                        sx={{ alignSelf: 'flex-end' }}
                        onClick={conectarOficial}
                      >
                        Conectar
                      </Button>
                    </>
                  )}
                </>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  Ative a Evolution ou a Cloud API no servidor.
                </Typography>
              )}
              {(!atual.disponivelEvolution || !atual.disponivelOficial) && (
                <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Button
                    size="small"
                    color="primary"
                    onClick={() => setAjuda(true)}
                    startIcon={<Iconify icon="solar:question-circle-bold-duotone" />}
                  >
                    {atual.disponivel ? 'Ativar outro provedor' : 'Como ativar'}
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={ocupado || canal.isValidating}
                    loading={canal.isValidating}
                    onClick={() => {
                      setVerificado(true);
                      void canal.mutate();
                    }}
                    startIcon={<Iconify icon="mingcute:refresh-1-line" />}
                  >
                    Verificar
                  </Button>
                  {verificado && !canal.error && !canal.isValidating && (
                    <Typography variant="caption" role="status" color="text.secondary">
                      {atual.disponivel ? 'Apenas um provedor ativo.' : 'Nenhum provedor ativo.'}
                    </Typography>
                  )}
                  <Dialog open={ajuda} onClose={() => setAjuda(false)} fullWidth maxWidth="sm">
                    <DialogTitle>Ativar WhatsApp no servidor</DialogTitle>
                    <DialogContent sx={{ overflowWrap: 'anywhere' }}>
                      {!atual.disponivelEvolution && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          <strong>Evolution</strong> · Defina EVOLUTION_URL, EVOLUTION_API_KEY,
                          EVOLUTION_WEBHOOK_ORIGIN e EVOLUTION_WEBHOOK_SECRET. Use a origem pública
                          HTTPS da API para receber as mensagens.
                        </Typography>
                      )}
                      {!atual.disponivelOficial && (
                        <Typography variant="body2" sx={{ mt: 1 }}>
                          <strong>Cloud API</strong> · Defina WA_APP_SECRET, WA_VERIFY_TOKEN e
                          WA_TOKEN_KEY. Cadastre o webhook HTTPS da API em /whatsapp/webhook na
                          Meta.
                        </Typography>
                      )}
                      <Typography variant="body2" sx={{ mt: 1 }}>
                        Reinicie o serviço de mensagens e clique em Verificar. Nunca envie as chaves
                        por mensagem.
                      </Typography>
                    </DialogContent>
                    <DialogActions>
                      <Button variant="contained" onClick={() => setAjuda(false)}>
                        Fechar
                      </Button>
                    </DialogActions>
                  </Dialog>
                </Stack>
              )}
            </Stack>
          ))}
        <Dialog open={confirmar} onClose={() => !ocupado && setConfirmar(false)}>
          <DialogTitle>Desconectar WhatsApp?</DialogTitle>
          <DialogContent>
            A conexão será revogada. Para voltar a atender, reconecte o número.
          </DialogContent>
          <DialogActions>
            <Button disabled={ocupado} onClick={() => setConfirmar(false)}>
              Cancelar
            </Button>
            <Button variant="contained" color="error" disabled={ocupado} onClick={desconectar}>
              Desconectar
            </Button>
          </DialogActions>
        </Dialog>
      </Stack>
    </CardContent>
  );
}
