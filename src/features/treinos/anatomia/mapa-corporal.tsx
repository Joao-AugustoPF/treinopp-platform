import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Stack,
  Button,
  Tooltip,
  MenuItem,
  TextField,
  IconButton,
  Typography,
  ButtonBase,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';

import { Iconify } from 'src/components/iconify';

import silhuetas from './silhuetas.json';

type Pergunta = Api['PerguntaTriagem'];
type Figura = NonNullable<Pergunta['figura']>;
type Ponto = Api['PontoTriagem'];
type Lado = Ponto['lado'];
type Vista = 'Frente' | 'Costas' | 'Geral';
type Marca = Pick<Ponto, 'regiao' | 'lado'> & { cor: string };
type Regiao = { id: string; left?: string[]; right?: string[]; common?: string[] };

const lados: Record<Lado, string> = {
  esquerdo: 'Esquerdo',
  direito: 'Direito',
  ambos: 'Ambos',
  centro: 'Centro',
};
const cores = ['#d63d58', '#8b51ce', '#0578bf', '#008779', '#be6209', '#bf3f97'];

function Corpo({
  figura,
  vista,
  marcas,
  selecionar,
  opcoes,
}: {
  figura: Figura;
  vista: Vista;
  marcas: Marca[];
  selecionar?: (regiao: string, lado: Lado) => void;
  opcoes?: Pergunta['opcoes'];
}) {
  const [ampliado, setAmpliado] = useState(false);
  const vistas: Exclude<Vista, 'Geral'>[] = vista === 'Geral' ? ['Frente', 'Costas'] : [vista];
  return (
    <Box
      sx={{
        display: 'flex',
        position: 'relative',
        justifyContent: 'center',
        borderRadius: 2,
        bgcolor: 'background.neutral',
        minWidth: 0,
        p: 1,
        gap: 0.5,
      }}
    >
      {selecionar && vista !== 'Geral' && (
        <Tooltip title={ampliado ? 'Reduzir mapa' : 'Ampliar mapa'}>
          <IconButton
            aria-label={ampliado ? 'Reduzir mapa' : 'Ampliar mapa'}
            onClick={() => setAmpliado(!ampliado)}
            sx={{ position: 'absolute', right: 4, top: 4, zIndex: 1 }}
          >
            <Iconify
              icon={
                ampliado
                  ? 'solar:quit-full-screen-square-outline'
                  : 'solar:full-screen-square-outline'
              }
            />
          </IconButton>
        </Tooltip>
      )}
      {vistas.map((v) => {
        const costas = v === 'Costas';
        const modelo = silhuetas[`${figura}${v}`];
        const partes: Regiao[] = modelo.regioes;
        return (
          <Stack key={v} sx={{ minWidth: 0, alignItems: 'center', flex: 1 }}>
            {vista === 'Geral' && (
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                {v}
              </Typography>
            )}
            <Box
              component="svg"
              role="img"
              aria-label={'Corpo ' + figura + ' · ' + v}
              viewBox={modelo.viewBox}
              sx={{
                width: 1,
                height: 'auto',
                maxHeight: vista === 'Geral' ? 300 : ampliado ? 'min(76dvh, 720px)' : 345,
                aspectRatio: '1 / 2',
                '& g': {
                  fill: '#b8c9dc',
                  stroke: 'var(--palette-background-paper, white)',
                  strokeWidth: 3.5,
                  strokeLinejoin: 'round',
                  transition: 'fill .15s',
                },
                '& [data-area]': { cursor: selecionar ? 'pointer' : 'default' },
                '& [data-area]:hover': selecionar
                  ? { fill: 'var(--palette-primary-main, #1c5ebe)' }
                  : {},
                '[data-color-scheme="dark"] & g': { fill: '#607791' },
              }}
            >
              {partes.map((parte) => {
                const id = parte.id === 'hair' ? 'head' : parte.id;
                const nome = opcoes?.find((o) => o.valor === id)?.rotulo;
                return (['common', 'left', 'right'] as const).map((pos) => {
                  if (!parte[pos]) return null;
                  // Os caminhos usam a esquerda da imagem. Na frente ela é a direita da pessoa.
                  const lado: Lado =
                    pos === 'common'
                      ? 'centro'
                      : (pos === 'left') === costas
                        ? 'esquerdo'
                        : 'direito';
                  const marca = marcas.find(
                    (m) =>
                      m.regiao === id &&
                      (m.lado === lado ||
                        m.lado === 'ambos' ||
                        m.lado === 'centro' ||
                        id === 'head')
                  );
                  return (
                    <g
                      key={parte.id + pos}
                      data-area={id}
                      data-lado={lado}
                      style={{ fill: marca?.cor, stroke: marca ? '#fff' : undefined }}
                      onClick={selecionar ? () => selecionar(id, lado) : undefined}
                    >
                      {nome && <title>{nome + ' · ' + lados[lado]}</title>}
                      {parte[pos].map((d) => (
                        <path d={d} key={d} />
                      ))}
                    </g>
                  );
                });
              })}
            </Box>
          </Stack>
        );
      })}
    </Box>
  );
}

function Silhueta({ figura, mudar }: { figura: Figura; mudar: (v: Figura) => void }) {
  return (
    <ToggleButtonGroup
      size="small"
      exclusive
      fullWidth
      value={figura}
      color="primary"
      aria-label="Silhueta"
      onChange={(_, v: Figura | null) => v && mudar(v)}
    >
      <ToggleButton value="masculino">Masculino</ToggleButton>
      <ToggleButton value="feminino">Feminino</ToggleButton>
    </ToggleButtonGroup>
  );
}

export function EscolherRegiao({
  pergunta,
  ocupado,
  responder,
}: {
  pergunta: Pergunta;
  ocupado: boolean;
  responder: (valor: string, lado: Lado, figura: Figura) => void;
}) {
  const [figura, setFigura] = useState<Figura>(pergunta.figura ?? 'masculino');
  const [vista, setVista] = useState<Vista>('Frente');
  const [regiao, setRegiao] = useState('');
  const [lado, setLado] = useState<Lado>('centro');
  function escolher(id: string, l: Lado) {
    setRegiao(id);
    setLado(l);
    if (vista !== 'Geral' && !silhuetas[`${figura}${vista}`].regioes.some((r) => r.id === id))
      setVista('Geral');
  }
  return (
    <Stack spacing={1.5}>
      <Silhueta figura={figura} mudar={setFigura} />
      <ToggleButtonGroup
        size="small"
        exclusive
        fullWidth
        color="primary"
        value={vista}
        aria-label="Vista"
        onChange={(_, v: Vista | null) => v && setVista(v)}
      >
        <ToggleButton value="Frente">Frente</ToggleButton>
        <ToggleButton value="Costas">Costas</ToggleButton>
        <ToggleButton value="Geral">Geral</ToggleButton>
      </ToggleButtonGroup>
      <Corpo
        figura={figura}
        vista={vista}
        selecionar={escolher}
        opcoes={pergunta.opcoes}
        marcas={[{ regiao, lado, cor: cores[0] }]}
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0,1.5fr) minmax(0,1fr)', gap: 1 }}>
        <TextField
          label="Região"
          size="small"
          select
          value={regiao}
          onChange={(e) => escolher(e.target.value, lado)}
        >
          {pergunta.opcoes.map((o) => (
            <MenuItem key={o.valor} value={o.valor}>
              {o.rotulo}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Lado"
          size="small"
          select
          value={regiao ? lado : ''}
          disabled={!regiao}
          onChange={(e) => setLado(e.target.value as Lado)}
        >
          {Object.entries(lados).map(([valor, nome]) => (
            <MenuItem key={valor} value={valor}>
              {nome}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <Button
        variant="contained"
        color="primary"
        size="large"
        disabled={!regiao || ocupado}
        onClick={() => responder(regiao, lado, figura)}
      >
        Continuar
      </Button>
    </Stack>
  );
}

export function MapaLeitura({
  pontos,
  figura: inicial,
  compacto = false,
}: {
  pontos: Ponto[];
  figura?: Figura;
  compacto?: boolean;
}) {
  const [figura, setFigura] = useState<Figura>(inicial ?? 'masculino');
  const [ativo, setAtivo] = useState<number>();
  const marcas = pontos.flatMap((p, i) =>
    ativo === undefined || ativo === i ? [{ ...p, cor: cores[i] }] : []
  );
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: compacto ? '1fr' : 'repeat(auto-fit, minmax(min(100%, 275px),1fr))',
        gap: 1.5,
        alignItems: 'center',
      }}
    >
      <Stack spacing={1.25}>
        {!compacto && <Silhueta figura={figura} mudar={setFigura} />}
        <Corpo figura={figura} vista="Geral" marcas={marcas} />
      </Stack>
      <Stack spacing={1}>
        {!compacto && <Typography variant="subtitle1">Mapa corporal</Typography>}
        {pontos.map((p, i) => (
          <ButtonBase
            key={i}
            disabled={compacto}
            aria-pressed={ativo === i}
            onClick={() => setAtivo(ativo === i ? undefined : i)}
            sx={{
              textAlign: 'left',
              justifyContent: 'flex-start',
              gap: 1.5,
              py: 1.25,
              px: 1.5,
              borderRadius: 1.5,
              border: 1,
              borderColor: ativo === i ? cores[i] : 'divider',
              '&:hover,&:focus-visible': { bgcolor: 'action.hover' },
            }}
          >
            <Box
              sx={{ width: 12, height: 12, borderRadius: '50%', flexShrink: 0, bgcolor: cores[i] }}
            />
            <Box>
              <Typography component="span" variant="subtitle2" sx={{ display: 'block' }}>
                {p.local} · {lados[p.lado]}
              </Typography>
              <Typography component="span" color="text.secondary" variant="body2">
                {p.sensacao} · {p.intensidade} · {p.momento}
              </Typography>
            </Box>
          </ButtonBase>
        ))}
      </Stack>
    </Box>
  );
}
