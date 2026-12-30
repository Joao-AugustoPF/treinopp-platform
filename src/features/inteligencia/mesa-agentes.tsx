import type { Api, RequestOptions } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useRef, useState, useEffect, useImperativeHandle } from 'react';

import {
  Stack,
  Alert,
  Button,
  Tooltip,
  Skeleton,
  Snackbar,
  Typography,
  IconButton,
} from '@mui/material';

import { request, ApiError, academyPath, errorMessage } from 'src/lib/treinopp';

import { Iconify } from 'src/components/iconify';

import { useAuthContext } from 'src/auth/hooks';

import { Quadro } from './quadro';
import { RevisaoTarefa } from './revisao-tarefa';
import { EditorAgente, EditorTarefa } from './editor-agente';
import { ocupada, agentesBase, descreverFalha } from './agentes';

import type { Mesa, Ordem, Perfil, Agente, Tarefa, Mudanca } from './agentes';

type Modal =
  | { tipo: 'agente'; agente?: Agente; id: string }
  | { tipo: 'tarefa'; ordem: Ordem; tarefa?: Tarefa; id: string }
  | { tipo: 'abrir'; id: string; registro: Tarefa };
export type Delegar = { doChat: (texto: string) => void };
type Props = {
  ref: React.Ref<Delegar>;
  ativo: boolean;
  revisoes: (quantidade: number) => void;
  config: Api['AssistenteIA'];
  atualizar: () => void;
  resposta?: (texto: string) => void;
  aviso?: (texto: string) => void;
  chat: (texto: string) => void;
};
export function MesaAgentes({
  ref,
  ativo,
  revisoes,
  config,
  atualizar,
  resposta,
  aviso,
  chat,
}: Props) {
  const { selection } = useAuthContext();
  const base = selection ? academyPath(selection.academyId, '/ia') : '';
  const acessando = useRef(false);
  const consulta = useSWR<Mesa>(
    selection ? ['mesa-ia', selection.academyId, selection.accountId, selection.role] : null,
    () => request<Mesa>(base + '/mesa'),
    {
      refreshInterval: (dados) => (dados?.tarefas.some(ocupada) ? 2500 : 60000),
      dedupingInterval: 1500,
      shouldRetryOnError: false,
      onSuccess: (dados) => {
        const fila = dados.tarefas.some(ocupada);
        if (acessando.current && !fila) atualizar();
        acessando.current = fila;
      },
    }
  );
  const dados = consulta.data;
  const pendentes = dados?.tarefas.filter((t) => t.estado === 'revisar').length ?? 0;
  useEffect(() => {
    revisoes(pendentes);
  }, [pendentes, revisoes]);
  const [modal, abrir] = useState<Modal | null>(null);
  const [erro, falha] = useState('');
  const [ocupado, bloquear] = useState(false);
  const trava = useRef(false);
  const [mensagem, confirmar] = useState('');
  const conectado = config.chat && config.provedoresDisponiveis.includes(config.provedor);
  const habilitado = conectado && config.cotaRestante > 0;
  const atual = modal?.tipo === 'abrir' ? dados?.tarefas.find((t) => t.id === modal.id) : undefined;
  const tarefa = modal?.tipo === 'abrir' && !ocupada(modal.registro) ? modal.registro : atual;
  useEffect(() => {
    if (modal?.tipo === 'abrir' && dados && !tarefa) {
      abrir(null);
      confirmar('Essa tarefa não está mais no quadro.');
    }
  }, [modal, dados, tarefa]);
  function mostrar(proximo: Modal | null) {
    abrir(proximo);
    falha('');
    confirmar('');
  }
  async function gravar(url: string, opcoes: RequestOptions, sucesso: string) {
    if (trava.current) return;
    trava.current = true;
    bloquear(true);
    falha('');
    confirmar('');
    try {
      await request(base + url, opcoes);
      abrir(null);
      confirmar(sucesso);
      await consulta.mutate();
      atualizar();
    } catch (e) {
      const status = e instanceof ApiError ? e.status : undefined;
      falha(descreverFalha(status) || errorMessage(e));
      if (status === 409 || status === 404) void consulta.mutate();
    } finally {
      trava.current = false;
      bloquear(false);
    }
  }
  const acoes = { fechar: () => mostrar(null), ocupado, erro };
  const nova = (ordem: Ordem) => mostrar({ tipo: 'tarefa', ordem, id: crypto.randomUUID() });
  const agente = (item?: Agente) =>
    mostrar({ tipo: 'agente', agente: item, id: item?.id ?? crypto.randomUUID() });
  const mudar = (t: Tarefa, acao: Mudanca['acao'], extra: Partial<Mudanca> = {}) => {
    const body: Mudanca = { acao, versao: t.versao, ...extra };
    const mensagens = {
      executar: 'Tarefa na fila.',
      ajustar: 'Ajuste enviado ao agente.',
      retirar: 'Tarefa retirada da fila.',
      arquivar: 'Tarefa arquivada.',
      editar: 'Tarefa atualizada.',
      reabrir: 'Entrega reaberta para revisão.',
      concluir: 'Revisão concluída.',
    };
    return gravar('/tarefas/' + t.id, { method: 'PATCH', body }, mensagens[acao]);
  };
  function repassar(texto: string, origem?: Tarefa) {
    const agenteDestino =
      [...(dados?.agentes.map((a) => a.perfil) ?? []), agentesBase[2], agentesBase[0]].find(
        (a) => a.nome !== origem?.trabalho.agente.nome
      ) ?? agentesBase[0];
    nova({
      agente: agenteDestino,
      titulo: origem
        ? ('Revisar ' + origem.trabalho.titulo).slice(0, 100)
        : 'Revisar texto do chat',
      pedido: 'Adapte o texto sem alterar os fatos. Confira as fontes.\n\n' + texto,
    });
  }
  useImperativeHandle(ref, () => ({ doChat: repassar }));
  if (!ativo) return null;
  if (consulta.error && !dados)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void consulta.mutate()}>Repetir</Button>}
      >
        {errorMessage(consulta.error)}
      </Alert>
    );
  if (!dados) return <Skeleton variant="rounded" height={340} />;
  const levar = (fn: (texto: string) => void) => (texto: string) => {
    mostrar(null);
    fn(texto);
  };
  return (
    <Stack spacing={{ xs: 1.5, sm: 2.5 }} sx={{ minWidth: 0 }}>
      <Stack
        direction="row"
        useFlexGap
        sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}
      >
        <Tooltip title="Seu quadro é pessoal. A equipe compartilha a cota diária.">
          <Typography variant="body2" color="text.secondary" tabIndex={0}>
            Saldo de hoje ·{' '}
            <strong>
              {config.cotaRestante}/{config.limiteDiario}
            </strong>
          </Typography>
        </Tooltip>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Tooltip title="Atualizar quadro">
            <IconButton
              aria-label="Atualizar quadro"
              onClick={() => {
                void consulta.mutate();
                atualizar();
              }}
            >
              <Iconify icon="mingcute:refresh-1-line" />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            color="primary"
            onClick={() =>
              nova({ titulo: '', pedido: '', agente: dados.agentes[0]?.perfil ?? agentesBase[0] })
            }
            startIcon={<Iconify icon="solar:add-linear" />}
          >
            Nova tarefa
          </Button>
        </Stack>
      </Stack>
      {consulta.error && (
        <Alert severity="warning">O quadro está desatualizado. Tente atualizar.</Alert>
      )}
      <Snackbar
        open={!!mensagem}
        autoHideDuration={3800}
        onClose={() => confirmar('')}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert variant="filled" severity="success" onClose={() => confirmar('')}>
          {mensagem}
        </Alert>
      </Snackbar>
      {erro && !modal && <Alert severity="error">{erro}</Alert>}
      <Quadro
        key={dados.tarefas.length ? 'com' : 'sem'}
        dados={dados}
        abrir={(t) => mostrar({ tipo: 'abrir', id: t.id, registro: t })}
        nova={nova}
        agente={agente}
      />
      {modal?.tipo === 'agente' && (
        <EditorAgente
          {...acoes}
          agente={modal.agente}
          salvar={(perfil: Perfil) =>
            void gravar(
              '/agentes/' + modal.id,
              { method: 'PUT', body: { perfil, versao: modal.agente?.versao ?? 0 } },
              'Agente salvo.'
            )
          }
          remover={() =>
            void gravar('/agentes/' + modal.id, { method: 'DELETE' }, 'Agente removido.')
          }
        />
      )}
      {modal?.tipo === 'tarefa' && (
        <EditorTarefa
          {...acoes}
          agentes={dados.agentes}
          inicial={modal.ordem}
          tarefa={modal.tarefa}
          habilitado={habilitado}
          salvar={(ordem, executar) =>
            modal.tarefa
              ? void mudar(modal.tarefa, 'editar', { ordem })
              : void gravar(
                  '/tarefas/' + modal.id,
                  { method: 'PUT', body: { ordem, executar } },
                  executar ? 'Tarefa na fila.' : 'Tarefa salva para depois.'
                )
          }
        />
      )}
      {tarefa && (
        <RevisaoTarefa
          {...acoes}
          key={tarefa.id + ':' + tarefa.versao}
          tarefa={tarefa}
          habilitado={habilitado}
          mudar={(acao, texto) => void mudar(tarefa, acao, { texto })}
          editar={() => mostrar({ tipo: 'tarefa', tarefa, ordem: tarefa.trabalho, id: tarefa.id })}
          aviso={aviso ? levar(aviso) : undefined}
          resposta={resposta ? levar(resposta) : undefined}
          repassar={(texto) => repassar(texto, tarefa)}
          usar={levar(chat)}
        />
      )}
    </Stack>
  );
}
