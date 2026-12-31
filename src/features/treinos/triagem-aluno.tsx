'use client';

import type { Api } from 'src/lib/treinopp';

import Link from 'next/link';
import { useRef, useState, useEffect } from 'react';

import {
  Box,
  Card,
  Alert,
  Stack,
  Button,
  Dialog,
  Skeleton,
  Checkbox,
  TextField,
  Typography,
  DialogTitle,
  DialogActions,
  DialogContent,
  FormControlLabel,
} from '@mui/material';

import { paths } from 'src/routes/paths';

import { request, academyPath } from 'src/lib/treinopp';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { formularioPrescricao } from './regras';
import { ResumoTriagem } from './resumo-triagem';
import { PrescricaoForm } from './prescricao-form';
import { SugestaoTreino } from './sugestao-treino';
import { PerguntaTriagem } from './pergunta-triagem';
import { useDadosTreino, mensagemTreinos, useRecursoTreino } from './dados';

import type { FormularioPrescricao } from './regras';

type Ficha = Api['FichaTriagem'];
type Modo = NonNullable<Ficha['modo']>;
const canais: Record<Modo, string> = {
  app: 'App do aluno',
  presencial: 'No balcão',
  link: 'Link individual',
  whatsapp: 'WhatsApp',
};
const situacoes: Record<Ficha['estado'], string> = {
  nova: 'Sem ficha',
  aberta: 'Em andamento',
  concluida: 'Concluída',
  cancelada: 'Cancelada',
  expirada: 'Expirada',
  recusada: 'Recusada',
};

function Compartilhar({ url }: { url: string }) {
  const [aviso, setAviso] = useState('');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setAviso('Link copiado.');
    } catch {
      setAviso('Selecione e copie o link acima.');
    }
  };
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Typography variant="body2">
        Só compartilhe com o aluno. O link vale por 48 horas e aparece uma única vez.
      </Typography>
      {local && <Alert severity="info">Neste ambiente, o link só abre neste computador.</Alert>}
      <TextField
        fullWidth
        label="Link individual"
        value={url}
        onFocus={(e) => e.target.select()}
        slotProps={{ input: { readOnly: true } }}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button
          variant="outlined"
          startIcon={<Iconify icon="solar:copy-bold" />}
          onClick={() => void copiar()}
        >
          Copiar link
        </Button>
        {!local && (
          <Button
            color="success"
            variant="contained"
            startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
            component="a"
            target="_blank"
            rel="noopener noreferrer"
            href={
              'https://wa.me/?text=' +
              encodeURIComponent('Preencha sua ficha de treino no TreinOPP. ' + url)
            }
          >
            Abrir WhatsApp
          </Button>
        )}
      </Stack>
      <Typography role="status" variant="caption">
        {aviso}
      </Typography>
    </Stack>
  );
}

export function TriagemAluno({ alunoId, nome }: { alunoId: number; nome: string }) {
  const { academia, papel } = useDadosTreino();
  const caminho = '/alunos/' + alunoId + '/triagem';
  const { data: ficha, error, atualizar } = useRecursoTreino<Ficha>(caminho);
  const [janela, setJanela] = useState<'perguntas' | 'whatsapp' | 'cancelar' | 'trocar' | 'link'>();
  const [personalizar, setPersonalizar] = useState(false);
  const { data: config } = useRecursoTreino<Api['ConfiguracaoIA']>('/ia/configuracao');
  const podePersonalizar =
    !!config?.treinosHabilitados &&
    config.cotaRestante > 0 &&
    config.provedoresDisponiveis.includes(config.provedor);
  const [nova, setNova] = useState(false);
  const [url, setUrl] = useState('');
  const [form, setForm] = useState<{ inicial: FormularioPrescricao; versao: number }>();
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const emCurso = useRef(false);
  const remota = ficha?.estado === 'aberta' && ficha.modo !== 'presencial';
  useEffect(() => {
    if (!remota || ocupado || error) return undefined;
    const id = window.setInterval(() => {
      if (!document.hidden) void atualizar();
    }, 8000);
    return () => window.clearInterval(id);
  }, [remota, atualizar, ocupado, error]);
  function fechar() {
    if (emCurso.current) return;
    setUrl('');
    setJanela(undefined);
    setErro('');
  }
  async function acao(entrada: Omit<Api['AcaoTriagem'], 'versao'>) {
    if (!academia || !ficha || emCurso.current) return;
    emCurso.current = true;
    setOcupado(true);
    setErro('');
    try {
      const { token, ...resultado } = await request<Ficha>(academyPath(academia, caminho), {
        method: 'POST',
        body: {
          ...entrada,
          versao: ficha.versao,
          ...(entrada.acao === 'iniciar' && podePersonalizar && personalizar
            ? { personalizar: true }
            : {}),
        },
      });
      await atualizar(resultado, { revalidate: false });
      setNova(false);
      setPersonalizar(false);
      if (token) {
        setUrl(window.location.origin + '/triagem/#' + token);
        setJanela('link');
      } else setJanela(resultado.pergunta ? 'perguntas' : undefined);
    } catch (e) {
      setErro(mensagemTreinos(e));
      await atualizar();
    } finally {
      emCurso.current = false;
      setOcupado(false);
    }
  }
  if (error)
    return (
      <Alert
        severity="warning"
        action={<Button onClick={() => void atualizar()}>Atualizar</Button>}
      >
        {mensagemTreinos(error)}
      </Alert>
    );
  if (!ficha) return <Skeleton variant="rounded" height={122} />;
  const concluida = ficha.estado === 'concluida';
  const aberta = ficha.estado === 'aberta';
  const pendente = ficha.envio === 'pendente';
  const indisponivel =
    ficha.envio === 'falha' || (ficha.modo === 'whatsapp' && !ficha.whatsapp && !pendente);
  const canaisAbertos = nova || (!aberta && !concluida);
  const titulos = {
    perguntas: 'Ficha de treino',
    link: 'Compartilhar ficha',
    whatsapp: 'Triagem pelo WhatsApp',
    cancelar: 'Cancelar triagem?',
    trocar: 'Substituir ficha?',
  };
  return (
    <Card sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack spacing={2.5}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              display: 'grid',
              placeItems: 'center',
              width: 44,
              height: 44,
              borderRadius: 1.5,
              bgcolor: 'primary.lighter',
              color: 'primary.dark',
              flexShrink: 0,
            }}
          >
            <Iconify icon="solar:document-text-bold-duotone" width={26} />
          </Box>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h6">Triagem de treino</Typography>
            <Typography color="text.secondary" variant="body2">
              {ficha.idade} anos{ficha.modo && ' · ' + canais[ficha.modo]}
              {ficha.atualizadaEm &&
                ' · ' + new Date(ficha.atualizadaEm).toLocaleDateString('pt-BR')}
            </Typography>
          </Box>
          <Label color={concluida ? 'success' : aberta ? 'info' : 'default'}>
            {situacoes[ficha.estado]}
          </Label>
        </Stack>
        {erro && !janela && <Alert severity="error">{erro}</Alert>}
        {canaisAbertos && (
          <>
            {podePersonalizar && (
              <FormControlLabel
                sx={{ m: 0 }}
                control={
                  <Checkbox
                    disabled={ocupado}
                    checked={personalizar}
                    onChange={(_, v) => setPersonalizar(v)}
                  />
                }
                label={<Typography variant="body2">Perguntas extras com IA · 1 uso</Typography>}
              />
            )}
            {ficha.idade < 18 && (
              <Typography variant="body2">Preencha com o responsável no balcão.</Typography>
            )}
            <Stack direction={{ xs: 'column', sm: 'row' }} sx={{ flexWrap: 'wrap', gap: 1 }}>
              <Button
                variant={ficha.aplicativo ? 'outlined' : 'contained'}
                color="primary"
                startIcon={<Iconify icon="solar:pen-2-linear" />}
                disabled={ocupado}
                onClick={() => void acao({ acao: 'iniciar', modo: 'presencial' })}
              >
                No balcão
              </Button>
              {ficha.idade >= 18 && (
                <>
                  {ficha.aplicativo && (
                    <Button
                      variant="contained"
                      color="primary"
                      startIcon={<Iconify icon="solar:clipboard-check-bold-duotone" />}
                      disabled={ocupado}
                      onClick={() => void acao({ acao: 'iniciar', modo: 'app' })}
                    >
                      App do aluno
                    </Button>
                  )}
                  <Button
                    variant="outlined"
                    startIcon={<Iconify icon="solar:copy-bold" />}
                    disabled={ocupado}
                    onClick={() => void acao({ acao: 'iniciar', modo: 'link' })}
                  >
                    Gerar link
                  </Button>
                  <Button
                    variant="soft"
                    color="success"
                    startIcon={<Iconify icon="solar:chat-round-dots-bold-duotone" />}
                    disabled={ocupado}
                    onClick={() => setJanela('whatsapp')}
                  >
                    WhatsApp
                  </Button>
                </>
              )}
              {nova && (
                <Button disabled={ocupado} onClick={() => setNova(false)}>
                  Voltar
                </Button>
              )}
            </Stack>
          </>
        )}
        {aberta && (
          <>
            {remota && (
              <Typography variant="body2" role="status">
                {indisponivel
                  ? 'Envio interrompido. Confira a conversa e a autorização.'
                  : pendente
                    ? 'Enviando pergunta…'
                    : ficha.modo === 'app'
                      ? 'Ficha disponível no início do app do aluno.'
                      : 'Aguardando o aluno.'}
              </Typography>
            )}
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              {ficha.pergunta && (
                <Button variant="contained" color="primary" onClick={() => setJanela('perguntas')}>
                  Continuar ficha
                </Button>
              )}
              {remota && (
                <Button
                  variant="soft"
                  color="primary"
                  startIcon={<Iconify icon="solar:restart-bold" />}
                  onClick={() => void atualizar()}
                >
                  Atualizar
                </Button>
              )}
              {indisponivel && (
                <Button component={Link} href={'/atendimento/?alunoId=' + alunoId}>
                  Ver conversa
                </Button>
              )}
              <Button
                sx={{ ml: { sm: 'auto' } }}
                color="error"
                onClick={() => setJanela('cancelar')}
              >
                Cancelar triagem
              </Button>
            </Stack>
          </>
        )}
        {concluida && !nova && (
          <>
            {ficha.roteiro === 'padrao' && (
              <Typography color="text.secondary" variant="caption">
                IA indisponível na entrevista. A ficha seguiu o roteiro padrão.
              </Typography>
            )}
            <ResumoTriagem ficha={ficha} />
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              sx={{ gap: 1.5, alignItems: { sm: 'center' }, flexWrap: 'wrap' }}
            >
              {ficha.treinoId ? (
                <Button
                  component={Link}
                  href={paths.treino.details(String(ficha.treinoId))}
                  variant="contained"
                  color="primary"
                >
                  Ver treino
                </Button>
              ) : (
                <>
                  <SugestaoTreino
                    key={ficha.versao}
                    alunoId={alunoId}
                    ficha={ficha}
                    aplicar={(inicial) => setForm({ inicial, versao: ficha.versao })}
                  />
                  <Button
                    variant="outlined"
                    startIcon={<Iconify icon="solar:pen-2-linear" />}
                    onClick={() =>
                      setForm({
                        inicial: {
                          ...formularioPrescricao(),
                          frequencia: String(ficha.frequenciaSemanal),
                        },
                        versao: ficha.versao,
                      })
                    }
                  >
                    Montar manualmente
                  </Button>
                </>
              )}
              <Button
                color="inherit"
                startIcon={<Iconify icon="solar:restart-bold" />}
                sx={{ ml: { sm: 'auto' } }}
                onClick={() => setJanela('trocar')}
              >
                Nova ficha
              </Button>
            </Stack>
          </>
        )}
      </Stack>
      {form && (
        <PrescricaoForm
          individual={{ ...form, alunoId, nome }}
          onClose={() => setForm(undefined)}
        />
      )}
      {janela && (
        <Dialog open onClose={fechar} fullWidth maxWidth="xs" aria-labelledby="triagem-titulo">
          <DialogTitle id="triagem-titulo">
            {titulos[janela]}
            <Typography
              variant="body2"
              color="text.secondary"
              component="span"
              sx={{ display: 'block' }}
            >
              {nome}
            </Typography>
          </DialogTitle>
          <DialogContent dividers>
            {erro && (
              <Alert severity="error" sx={{ mb: 2 }}>
                {erro}
              </Alert>
            )}
            {janela === 'perguntas' && ficha.pergunta && (
              <PerguntaTriagem
                pergunta={ficha.pergunta}
                ocupado={ocupado}
                responder={(opcao, lado, figura) =>
                  void acao({
                    lado,
                    figura,
                    acao: 'responder',
                    pergunta: ficha.pergunta?.id,
                    opcao,
                  })
                }
              />
            )}
            {janela === 'link' && <Compartilhar url={url} />}
            {janela === 'whatsapp' &&
              (ficha.whatsapp ? (
                <Typography variant="body2">
                  O agente vai pedir autorização e fazer uma pergunta por vez na conversa do aluno.
                </Typography>
              ) : (
                <Stack spacing={1}>
                  <Typography variant="body2">
                    Assuma a conversa e confira a autorização do aluno.
                  </Typography>
                  <Button
                    variant="outlined"
                    component={Link}
                    href={'/atendimento/?alunoId=' + alunoId}
                  >
                    Abrir atendimento
                  </Button>
                  {papel === 'OWNER' && (
                    <Button component={Link} href={'/atendimento/automacao/?alunoId=' + alunoId}>
                      Ver autorização
                    </Button>
                  )}
                </Stack>
              ))}
            {janela === 'cancelar' && (
              <Typography variant="body2">
                As respostas parciais serão apagadas e o acesso será encerrado.
              </Typography>
            )}
            {janela === 'trocar' && (
              <Typography variant="body2">
                Ao iniciar outra triagem, as respostas atuais serão substituídas. Os treinos ficam
                salvos.
              </Typography>
            )}
          </DialogContent>
          <DialogActions>
            <Button disabled={ocupado} onClick={fechar}>
              {janela === 'perguntas' ? 'Pausar' : 'Fechar'}
            </Button>
            {janela === 'whatsapp' && ficha.whatsapp && (
              <Button
                color="success"
                variant="contained"
                disabled={ocupado}
                onClick={() => void acao({ acao: 'iniciar', modo: 'whatsapp' })}
              >
                Enviar primeira pergunta
              </Button>
            )}
            {janela === 'cancelar' && (
              <Button
                color="error"
                variant="contained"
                disabled={ocupado}
                onClick={() => void acao({ acao: 'cancelar' })}
              >
                Descartar respostas
              </Button>
            )}
            {janela === 'trocar' && (
              <Button
                variant="contained"
                onClick={() => {
                  fechar();
                  setNova(true);
                }}
              >
                Escolher canal
              </Button>
            )}
          </DialogActions>
        </Dialog>
      )}
    </Card>
  );
}
