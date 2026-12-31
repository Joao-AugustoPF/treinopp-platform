import type { Api } from 'src/lib/treinopp';

import useSWR from 'swr';
import { useState } from 'react';
import { useDebounce } from 'minimal-shared/hooks';

import {
  Alert,
  Stack,
  Button,
  MenuItem,
  TextField,
  Autocomplete,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';

import { moeda } from 'src/features/caixa/caixa-regras';
import { duracaoEmMeses } from 'src/features/gym-plans/financeiro-regras';
import { pages, request, academyPath, errorMessage } from 'src/lib/treinopp';

import { useAuthContext } from 'src/auth/hooks';

import type { Regras } from './regras';

type Pedido = Api['PedidoMatricula'];
type Props = {
  pedido: Pedido;
  editar: (p: Pedido) => void;
  atual: Api['Assinatura'];
  aluno: number;
  unidades: Api['Vinculo'][];
  regras: Regras;
};

export function Destino({ pedido, editar, atual, aluno, unidades, regras }: Props) {
  const { selection } = useAuthContext();
  const troca = pedido.acao === 'trocar';
  const unidade = pedido.academiaId !== undefined;
  const academia = troca ? selection?.academyId : pedido.academiaId;
  const { data, error, isLoading, mutate } = useSWR(
    academia
      ? ['matricula-planos', selection?.accountId, selection?.academyId, selection?.role, academia]
      : null,
    () => pages<Api['Plano']>(academyPath(String(academia), '/planos?ativo=true'))
  );
  const planos = (data ?? []).filter((p) => !troca || p.id !== atual.planoId);
  const transferir = (opcao: 'aluno' | 'unidade') => {
    editar({
      acao: 'transferir',
      motivo: pedido.motivo,
      ...(opcao === 'unidade' ? { academiaId: 0 } : {}),
    });
  };
  return (
    <Stack spacing={2}>
      {!troca && regras.transferirAluno && unidades.length > 0 && (
        <ToggleButtonGroup
          exclusive
          fullWidth
          color="primary"
          aria-label="Destino da transferência"
          value={unidade ? 'unidade' : 'aluno'}
          onChange={(_, v) => {
            if (v) transferir(v);
          }}
        >
          <ToggleButton value="aluno">Outro aluno</ToggleButton>
          <ToggleButton value="unidade">Outra unidade</ToggleButton>
        </ToggleButtonGroup>
      )}
      {unidade && (
        <TextField
          select
          fullWidth
          required
          label="Unidade de destino"
          value={pedido.academiaId || ''}
          onChange={(e) =>
            editar({ ...pedido, academiaId: Number(e.target.value), planoId: undefined })
          }
          helperText="O aluno deve ter cadastro ativo na unidade."
        >
          {unidades.map((u) => (
            <MenuItem key={u.academiaId} value={u.academiaId}>
              {u.nome}
            </MenuItem>
          ))}
        </TextField>
      )}
      {!troca && !unidade && <SelecionarAluno aluno={aluno} pedido={pedido} editar={editar} />}
      {!!academia &&
        (error ? (
          <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
            {errorMessage(error)}
          </Alert>
        ) : (
          <Autocomplete
            options={planos}
            loading={isLoading}
            fullWidth
            loadingText="Buscando planos…"
            noOptionsText="Nenhum plano ativo disponível"
            value={planos.find((p) => p.id === pedido.planoId) ?? null}
            getOptionLabel={(p) =>
              p.nome +
              (troca ? ' · ' + moeda(p.valorCentavos) + ' · ' + duracaoEmMeses(p.duracaoMeses) : '')
            }
            getOptionKey={(p) => p.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            onChange={(_, p) => editar({ ...pedido, planoId: p?.id })}
            renderInput={(params) => (
              <TextField
                {...params}
                required
                label={troca ? 'Novo plano' : 'Plano de destino'}
                helperText={
                  troca
                    ? regras.manterFimNaTroca
                      ? 'Mantém a data final da matrícula.'
                      : 'Inicia o prazo do novo plano hoje.'
                    : 'Mantém o valor mensal contratado e a data final.'
                }
              />
            )}
          />
        ))}
    </Stack>
  );
}

function SelecionarAluno({ aluno, pedido, editar }: Pick<Props, 'aluno' | 'pedido' | 'editar'>) {
  const { selection } = useAuthContext();
  const [busca, buscar] = useState('');
  const [escolhido, escolher] = useState<Pick<Api['Aluno'], 'id' | 'nome'> | null>(null);
  const q = useDebounce(busca.trim(), 250);
  const { data, error, isLoading, mutate } = useSWR(
    selection
      ? (['destino-aluno', selection.accountId, selection.academyId, selection.role, q] as const)
      : null,
    ([, , id]) =>
      request<Api['PaginaAluno']>(
        academyPath(id, '/alunos?status=ativo&pageSize=25&q=' + encodeURIComponent(q))
      )
  );
  const opcoes = (data?.items ?? []).filter((a) => a.id !== aluno);
  return (
    <>
      <Autocomplete
        fullWidth
        options={opcoes}
        filterOptions={(items) => items}
        loading={isLoading || busca.trim() !== q}
        value={escolhido}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        getOptionKey={(a) => a.id}
        getOptionLabel={(a) => a.nome + ' · #' + a.id}
        onInputChange={(_, v, motivo) => buscar(motivo === 'input' ? v : '')}
        onChange={(_, v) => {
          escolher(v);
          editar({ ...pedido, alunoId: v?.id });
        }}
        noOptionsText="Nenhum outro aluno ativo"
        loadingText="Buscando alunos…"
        renderInput={(params) => (
          <TextField
            {...params}
            label="Aluno de destino"
            required
            helperText="Busque pelo nome do novo titular."
          />
        )}
      />
      {error && (
        <Alert severity="error" action={<Button onClick={() => mutate()}>Repetir</Button>}>
          {errorMessage(error)}
        </Alert>
      )}
    </>
  );
}
