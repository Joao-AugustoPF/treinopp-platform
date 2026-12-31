import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Dialog,
  Button,
  Divider,
  Tooltip,
  TextField,
  Typography,
  IconButton,
  DialogTitle,
  DialogActions,
  DialogContent,
  useMediaQuery,
} from '@mui/material';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';
import { MenuAcoes } from 'src/components/menu-acoes';

import { titulos, ocupada, identidade } from './agentes';

import type { Tarefa, Mudanca } from './agentes';

type Props = {
  tarefa: Tarefa;
  ocupado: boolean;
  habilitado: boolean;
  erro: string;
  fechar: () => void;
  mudar: (acao: Mudanca['acao'], texto?: string) => void;
  repassar: (texto: string) => void;
  usar: (texto: string) => void;
  resposta?: (texto: string) => void;
  aviso?: (texto: string) => void;
  editar: () => void;
};
const rotulos = {
  pendente: 'A fazer',
  fila: 'Na fila',
  gerando: 'Gerando',
  revisar: 'Para revisar',
  concluida: 'Concluída',
  falha: 'Requer atenção',
  arquivada: 'Arquivada',
};
export function RevisaoTarefa({
  tarefa,
  ocupado,
  habilitado,
  erro,
  fechar,
  mudar,
  usar,
  repassar,
  resposta,
  aviso,
  editar,
}: Props) {
  const { trabalho, estado } = tarefa;
  const entrega = trabalho.entregas.at(-1);
  const [texto, setTexto] = useState(entrega?.texto ?? '');
  const [ajuste, setAjuste] = useState('');
  const [arquivar, setArquivar] = useState(false);
  const celular = useMediaQuery((t) => t.breakpoints.down('sm'));
  const visual = identidade(trabalho.agente.nome);
  const revisar = estado === 'revisar';
  const final = estado === 'concluida';
  const alterado = texto !== entrega?.texto;
  const [copiado, mensagem] = useState('');
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      mensagem('Texto copiado.');
    } catch {
      mensagem('Selecione o texto para copiar manualmente.');
    }
  };
  return (
    <Dialog
      open
      fullWidth
      maxWidth="sm"
      fullScreen={celular}
      aria-labelledby="revisao-titulo"
      onClose={(_, reason) => {
        if (!ocupado && reason === 'escapeKeyDown' && !ajuste && (!revisar || !alterado)) fechar();
      }}
    >
      <DialogTitle
        id="revisao-titulo"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, overflowWrap: 'anywhere' }}
      >
        <Iconify icon={visual.icone} width={25} sx={{ color: visual.cor + '.main' }} />
        <Box component="span" sx={{ flex: 1 }}>
          {trabalho.titulo}
        </Box>
        <IconButton aria-label="Fechar" onClick={fechar} disabled={ocupado}>
          <Iconify icon="solar:close-linear" />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2.5} sx={{ overflowWrap: 'anywhere' }}>
          <Stack direction="row" useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1 }}>
            <Label color={visual.cor}>{trabalho.agente.nome}</Label>
            <Typography variant="subtitle2">{rotulos[estado]}</Typography>
          </Stack>
          {arquivar ? (
            <Alert severity="warning">
              Todas as versões sairão do quadro. Avisos e respostas salvos serão mantidos.
            </Alert>
          ) : (
            <>
              <Box
                component="details"
                open={!entrega}
                sx={{
                  typography: 'body2',
                  color: 'text.secondary',
                  '& summary': {
                    typography: 'subtitle2',
                    cursor: 'pointer',
                    color: 'text.primary',
                  },
                }}
              >
                <summary>Pedido e instruções</summary>
                <Typography sx={{ my: 1, whiteSpace: 'pre-wrap' }} variant="body2">
                  {trabalho.pedido}
                </Typography>
                {trabalho.agente.instrucoes}
                {trabalho.agente.conhecimento && (
                  <Typography sx={{ mt: 1, whiteSpace: 'pre-wrap' }} variant="body2">
                    <strong>Meu conhecimento</strong>
                    <br />
                    {trabalho.agente.conhecimento}
                  </Typography>
                )}
                {!!trabalho.agente.fontes.length && (
                  <Typography variant="body2" sx={{ mt: 1 }}>
                    Fontes · {trabalho.agente.fontes.map((f) => titulos[f]).join(', ')}
                  </Typography>
                )}
              </Box>
              {trabalho.falha && <Alert severity="error">{trabalho.falha}</Alert>}
              {ocupada(tarefa) && (
                <Alert severity="info" role="status">
                  {estado === 'fila' ? 'Na fila.' : 'Gerando texto…'} Você pode voltar depois.
                </Alert>
              )}
              {trabalho.ajuste && (
                <Typography variant="body2">Ajuste solicitado · {trabalho.ajuste}</Typography>
              )}
              {entrega && (
                <>
                  <Divider />
                  {entrega.ajuste && (
                    <Typography variant="body2">Ajuste · {entrega.ajuste}</Typography>
                  )}
                  {revisar ? (
                    <TextField
                      multiline
                      label="Revisar texto"
                      value={texto}
                      minRows={4}
                      maxRows={12}
                      onChange={(e) => setTexto(e.target.value)}
                      slotProps={{ htmlInput: { maxLength: 4000 } }}
                      helperText="Salva no quadro, sem enviar."
                    />
                  ) : (
                    <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>
                      {entrega.texto}
                    </Typography>
                  )}
                  {entrega.fontes.map((f) => (
                    <Box
                      component="details"
                      key={f.fonte}
                      sx={{
                        typography: 'body2',
                        '& summary': { cursor: 'pointer', fontWeight: 600 },
                      }}
                    >
                      <summary>
                        {titulos[f.fonte]} · {f.itens.length}
                      </summary>
                      {!f.itens.length && (
                        <Typography variant="body2" color="text.secondary">
                          Nenhum item disponível.
                        </Typography>
                      )}
                      {f.itens.map((x, i) => (
                        <Box key={i} sx={{ mt: 1 }}>
                          {x}
                        </Box>
                      ))}
                    </Box>
                  ))}
                  {trabalho.entregas.length > 1 && (
                    <Box
                      component="details"
                      sx={{
                        typography: 'body2',
                        '& summary': { cursor: 'pointer', fontWeight: 600 },
                      }}
                    >
                      <summary>Versões anteriores</summary>
                      {trabalho.entregas
                        .slice(0, -1)
                        .reverse()
                        .map((r) => (
                          <Box
                            key={r.criadaEm}
                            sx={{
                              p: 1.5,
                              bgcolor: 'background.neutral',
                              mt: 1,
                              whiteSpace: 'pre-wrap',
                            }}
                          >
                            {r.texto}
                          </Box>
                        ))}
                    </Box>
                  )}
                  {revisar && (
                    <>
                      <TextField
                        label="Pedir ajuste"
                        placeholder="Ex. Reduza o convite para duas frases"
                        value={ajuste}
                        disabled={alterado || !habilitado}
                        onChange={(e) => setAjuste(e.target.value)}
                        multiline
                        maxRows={4}
                        slotProps={{ htmlInput: { maxLength: 800 } }}
                        helperText={
                          alterado
                            ? 'Conclua e reabra para pedir ajustes.'
                            : '1 pedido por ajuste. Mantém as últimas 3 versões.'
                        }
                      />
                      {ajuste.trim() && (
                        <Button
                          variant="outlined"
                          onClick={() => mudar('ajustar', ajuste.trim())}
                          disabled={!habilitado || ocupado || alterado}
                        >
                          Enviar ajuste
                        </Button>
                      )}
                    </>
                  )}
                  {final && (
                    <Stack spacing={1}>
                      <Stack
                        direction="row"
                        useFlexGap
                        sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
                      >
                        <Button
                          color="primary"
                          variant="contained"
                          startIcon={<Iconify icon="solar:users-group-rounded-bold-duotone" />}
                          onClick={() => repassar(texto)}
                        >
                          Repassar
                        </Button>
                        <MenuAcoes
                          nome="Usar entrega"
                          texto="Usar entrega"
                          opcoes={[
                            {
                              rotulo: 'Levar ao chat',
                              icone: 'solar:chat-round-dots-bold-duotone',
                              executar: () => usar(texto),
                            },
                            aviso && {
                              rotulo: 'Preparar aviso',
                              icone: 'solar:letter-bold',
                              executar: () => aviso(texto),
                            },
                            resposta && {
                              rotulo: 'Resposta rápida',
                              icone: 'solar:bookmark-linear',
                              executar: () => resposta(texto),
                            },
                          ]}
                        />
                        <Tooltip title="Copiar entrega">
                          <IconButton aria-label="Copiar" onClick={() => void copiar()}>
                            <Iconify icon="solar:copy-bold" />
                          </IconButton>
                        </Tooltip>
                      </Stack>
                      {copiado && (
                        <Typography role="status" variant="caption">
                          {copiado}
                        </Typography>
                      )}
                    </Stack>
                  )}
                </>
              )}
              {estado === 'pendente' && (
                <Typography variant="body2" color="text.secondary">
                  1 pedido por execução. Revise antes de usar.
                </Typography>
              )}
              {!habilitado && !final && (
                <Alert severity="warning">Confira a cota e a configuração da IA.</Alert>
              )}
            </>
          )}
          {erro && <Alert severity="error">{erro}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ gap: 1, flexWrap: 'wrap' }}>
        {arquivar ? (
          <>
            <Button onClick={() => setArquivar(false)} disabled={ocupado}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              color="error"
              loading={ocupado}
              onClick={() => mudar('arquivar')}
            >
              Confirmar arquivamento
            </Button>
          </>
        ) : (
          <>
            {!ocupada(tarefa) && (
              <Button
                color="error"
                startIcon={<Iconify icon="solar:archive-down-linear" />}
                sx={{ mr: 'auto' }}
                disabled={ocupado}
                onClick={() => setArquivar(true)}
              >
                Arquivar
              </Button>
            )}
            {estado === 'fila' && (
              <Button onClick={() => mudar('retirar')} disabled={ocupado}>
                Retirar da fila
              </Button>
            )}
            {(estado === 'pendente' || estado === 'falha') && (
              <>
                {entrega ? (
                  <Button disabled={ocupado} onClick={() => mudar('reabrir')}>
                    Recuperar entrega
                  </Button>
                ) : (
                  <Button disabled={ocupado} onClick={editar}>
                    Editar
                  </Button>
                )}
                <Button
                  color="primary"
                  variant="contained"
                  loading={ocupado}
                  disabled={!habilitado}
                  onClick={() => mudar('executar')}
                >
                  {estado === 'falha' ? 'Tentar novamente' : 'Executar tarefa'}
                </Button>
              </>
            )}
            {revisar && (
              <Button
                color="primary"
                variant="contained"
                loading={ocupado}
                disabled={!texto.trim() || !!ajuste.trim()}
                onClick={() => mudar('concluir', texto)}
              >
                Concluir revisão
              </Button>
            )}
            {final && (
              <Button
                variant="outlined"
                startIcon={<Iconify icon="solar:restart-bold" />}
                loading={ocupado}
                onClick={() => mudar('reabrir')}
              >
                Reabrir tarefa
              </Button>
            )}
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
