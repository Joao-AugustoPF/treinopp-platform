'use client';

import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  MenuItem,
  TextField,
  Typography,
  IconButton,
  Pagination,
  InputAdornment,
} from '@mui/material';

import { Label } from 'src/components/label';

import { Selecao } from './selecao';
import { CartaoEquipamento } from './cartao';
import { IconeTreino } from '../visual/icone';
import { EstadoConsulta } from '../componentes';
import { FormularioEquipamento } from './formulario';
import { useDadosTreino, useEquipamentosTreino, useCatalogoEquipamentos } from '../dados';
import { TituloCatalogo, type Visualizacao, AlternarVisualizacao } from '../visual/controles';
import {
  type Modelo,
  corresponde,
  paginaValida,
  alternarModelos,
  type Equipamento,
  categoriaEquipamento,
} from './regras';

type Form = { registro?: Equipamento; sugestao?: Modelo };
const primeiros = [
  'halteres',
  'leg-45',
  'esteira',
  'cabos',
  'banco-regulavel',
  'extensora',
  'smith',
  'bike',
  'barra-olimpica',
  'puxada-alta',
  'mesa-flexora',
  'kettlebell',
  'eliptico',
  'voador',
  'suica',
  'trx',
];
const prioridade = (e: Equipamento | Modelo) => {
  const i = primeiros.indexOf(e.modelo ?? '');
  return i < 0 ? primeiros.length : i;
};

export function Equipamentos({ abrirExercicios }: { abrirExercicios: (tipo: string) => void }) {
  const { papel } = useDadosTreino();
  const gerencia = papel === 'OWNER' || papel === 'TRAINER';
  const catalogo = useCatalogoEquipamentos();
  const inventario = useEquipamentosTreino();
  const modelos = catalogo.data?.items ?? [];
  const itens = inventario.data ?? [];
  const mapa = new Map(modelos.map((m) => [m.modelo, m]));
  const [modo, setModo] = useState<'academia' | 'catalogo'>();
  const explorar = gerencia && (modo ? modo === 'catalogo' : !itens.length);
  const [busca, setBusca] = useState('');
  const [categoria, setCategoria] = useState('');
  const [ordem, setOrdem] = useState('destaques');
  const [visual, setVisual] = useState<Visualizacao>('grade');
  const [pagina, setPagina] = useState(0);
  const [form, setForm] = useState<Form | null>(null);
  const [marcados, marcar] = useState<string[]>([]);
  const [aviso, setAviso] = useState('');
  const [disponiveis, setDisponiveis] = useState(false);
  const selecao = modelos.filter((m) => m.estado === 'disponivel' && marcados.includes(m.modelo));
  const familia = (item: Equipamento | Modelo) =>
    mapa.get(item.modelo ?? '')?.categoria ?? categoriaEquipamento(item.tipo);
  const lista: (Modelo | Equipamento)[] = explorar ? modelos : itens;
  const categorias = [...new Set(lista.map(familia))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const filtrados = lista.filter(
    (e) =>
      (!categoria || categoria === familia(e)) &&
      (!explorar || !disponiveis || ('estado' in e && e.estado === 'disponivel')) &&
      corresponde(busca, e.nome, mapa.get(e.modelo ?? ''))
  );
  filtrados.sort((a, b) => {
    const diferenca =
      ordem === 'exercicios'
        ? (b.totalExercicios ?? 0) - (a.totalExercicios ?? 0)
        : ordem === 'destaques'
          ? prioridade(a) - prioridade(b)
          : 0;
    return diferenca || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true });
  });
  const tamanho = 16;
  const atual = paginaValida(pagina, tamanho, filtrados.length);
  const limpar = () => {
    setCategoria('');
    setBusca('');
    setDisponiveis(false);
    setPagina(0);
  };
  const mudar = (visao: 'academia' | 'catalogo') => {
    limpar();
    setModo(visao);
    setAviso('');
  };
  const loading = inventario.isLoading || catalogo.isLoading;
  return (
    <>
      <TituloCatalogo
        titulo="Equipamentos"
        acao="Novo equipamento"
        acaoCurta="Novo"
        onNovo={gerencia ? () => setForm({}) : undefined}
      />
      <EstadoConsulta
        carregando={loading}
        erro={inventario.error || catalogo.error}
        vazio={false}
        atualizar={() => {
          void inventario.atualizar();
          void catalogo.atualizar();
        }}
      >
        <Stack spacing={2} sx={{ mb: 1.75 }}>
          {gerencia && (
            <Stack
              direction="row"
              sx={{
                alignSelf: { sm: 'flex-start' },
                p: 0.5,
                bgcolor: 'action.hover',
                borderRadius: 1.5,
                gap: 0.5,
              }}
            >
              {(['academia', 'catalogo'] as const).map((v) => {
                const ativo = explorar === (v === 'catalogo');
                return (
                  <Button
                    key={v}
                    aria-pressed={ativo}
                    onClick={() => mudar(v)}
                    sx={{
                      flex: { xs: 1, sm: 'none' },
                      gap: 1,
                      px: { xs: 0.5, sm: 2 },
                      py: 1,
                      whiteSpace: 'nowrap',
                      color: ativo ? 'text.primary' : 'text.secondary',
                      ...(ativo && {
                        bgcolor: 'background.paper',
                        boxShadow: 1,
                        '&:hover': { bgcolor: 'background.paper' },
                      }),
                    }}
                  >
                    {v === 'academia' ? 'Na academia' : 'Catálogo'}
                    <Label color={ativo ? 'primary' : 'default'}>
                      {v === 'academia' ? itens.length : modelos.length}
                    </Label>
                  </Button>
                );
              })}
            </Stack>
          )}
          {aviso && (
            <Alert role="status" severity="success" onClose={() => setAviso('')}>
              {aviso}
            </Alert>
          )}
          {!explorar && itens.length === 0 ? (
            <Box sx={{ p: 5, textAlign: 'center', borderRadius: 2, bgcolor: 'action.hover' }}>
              <Typography variant="h6">Nenhum equipamento cadastrado</Typography>
              {gerencia && (
                <Button
                  variant="contained"
                  color="primary"
                  sx={{ mt: 2 }}
                  onClick={() => mudar('catalogo')}
                >
                  Escolher no catálogo
                </Button>
              )}
            </Box>
          ) : (
            <Box
              sx={{
                display: 'flex',
                gap: 1.25,
                alignItems: 'center',
                flexWrap: 'wrap',
                '& .MuiOutlinedInput-root': { height: 44, fontSize: { xs: 14, sm: 15 } },
              }}
            >
              <TextField
                size="small"
                placeholder="Buscar equipamento"
                value={busca}
                onChange={(e) => {
                  setBusca(e.target.value);
                  setPagina(0);
                }}
                sx={{ minWidth: 0, flex: { xs: '1 1 calc(100% - 96px)', md: '1 1 226px' } }}
                slotProps={{
                  htmlInput: { 'aria-label': 'Buscar equipamento', maxLength: 160 },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <IconeTreino nome="busca" width={20} />
                      </InputAdornment>
                    ),
                    endAdornment: busca ? (
                      <IconButton
                        size="small"
                        aria-label="Limpar busca"
                        onClick={() => {
                          setBusca('');
                          setPagina(0);
                        }}
                      >
                        <IconeTreino nome="fechar" />
                      </IconButton>
                    ) : undefined,
                  },
                }}
              />
              <TextField
                select
                size="small"
                label="Categoria"
                value={categorias.includes(categoria) ? categoria : ''}
                sx={{
                  order: { xs: 1, md: 0 },
                  minWidth: 0,
                  flex: { xs: '1 1 calc(55% - 10px)', md: '0 1 215px' },
                }}
                onChange={(e) => {
                  setCategoria(e.target.value);
                  setPagina(0);
                }}
                slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}
              >
                <MenuItem value="">Todas</MenuItem>
                {categorias.map((c) => (
                  <MenuItem key={c} value={c}>
                    {c}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                size="small"
                select
                label="Ordenar por"
                value={ordem}
                onChange={(e) => {
                  setOrdem(e.target.value);
                  setPagina(0);
                }}
                sx={{
                  order: { xs: 1, md: 0 },
                  minWidth: 0,
                  flex: { xs: '1 1 calc(45% - 10px)', md: '0 1 172px' },
                }}
              >
                <MenuItem value="destaques">Destaques</MenuItem>
                <MenuItem value="nome">Nome</MenuItem>
                <MenuItem value="exercicios">Mais exercícios</MenuItem>
              </TextField>
              <AlternarVisualizacao valor={visual} onChange={setVisual} />
            </Box>
          )}
        </Stack>
        {explorar && (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
              <Button
                variant={disponiveis ? 'soft' : 'outlined'}
                size="small"
                color={disponiveis ? 'primary' : 'inherit'}
                aria-pressed={disponiveis}
                onClick={() => {
                  setDisponiveis(!disponiveis);
                  setPagina(0);
                }}
              >
                Só disponíveis
              </Button>
              <Typography variant="body2" color="text.secondary">
                {filtrados.length} {filtrados.length === 1 ? 'modelo' : 'modelos'}
              </Typography>
            </Box>
            <Selecao
              visiveis={filtrados.filter((e): e is Modelo => 'estado' in e)}
              selecionados={selecao}
              alterar={marcar}
              concluido={(r) => {
                marcar([]);
                mudar('academia');
                setAviso(
                  r.adicionados +
                    ' ' +
                    (r.adicionados === 1
                      ? 'equipamento adicionado.'
                      : 'equipamentos adicionados.') +
                    (r.ignorados ? ' Já cadastrados ou arquivados: ' + r.ignorados + '.' : '')
                );
              }}
            />
          </>
        )}
        {!filtrados.length && lista.length > 0 && (
          <Box sx={{ py: 6, textAlign: 'center' }}>
            <Typography variant="subtitle1">Nenhum equipamento encontrado</Typography>
            <Button onClick={limpar}>Limpar filtros</Button>
          </Box>
        )}
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns:
              visual === 'lista'
                ? 'minmax(0,1fr)'
                : {
                    xs: 'repeat(2,minmax(0,1fr))',
                    sm: 'repeat(3,minmax(0,1fr))',
                    md: 'repeat(4,minmax(0,1fr))',
                  },
            gap: { xs: 1.25, sm: 2 },
          }}
        >
          {filtrados.slice(atual * tamanho, (atual + 1) * tamanho).map((item) => (
            <CartaoEquipamento
              key={'id' in item ? item.id : item.modelo}
              item={item}
              categoria={familia(item)}
              gerencia={gerencia}
              visual={visual}
              marcado={!!item.modelo && marcados.includes(item.modelo)}
              abrir={() => setForm('id' in item ? { registro: item } : { sugestao: item })}
              marcar={(m, valor) => marcar((antes) => alternarModelos(antes, [m], valor))}
              abrirExercicios={abrirExercicios}
            />
          ))}
        </Box>
        {filtrados.length > tamanho && (
          <Pagination
            aria-label="Páginas de equipamentos"
            siblingCount={0}
            sx={{ mt: 3, display: 'flex', justifyContent: 'center' }}
            count={Math.ceil(filtrados.length / tamanho)}
            page={atual + 1}
            onChange={(_, n) => {
              setPagina(n - 1);
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </EstadoConsulta>
      {form && (
        <FormularioEquipamento
          {...form}
          modelos={modelos}
          fechar={() => setForm(null)}
          alterado={(arquivado) => {
            setForm(null);
            if (!form.registro) mudar('academia');
            if (arquivado) limpar();
            setAviso(
              arquivado
                ? 'Equipamento arquivado.'
                : form.registro
                  ? 'Alterações salvas.'
                  : 'Equipamento cadastrado.'
            );
          }}
        />
      )}
    </>
  );
}
