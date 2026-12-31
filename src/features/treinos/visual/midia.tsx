import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import Box from '@mui/material/Box';

import { CONFIG } from 'src/global-config';

import { IconeTreino } from './icone';
import { fotosEquipamentos } from './fotos-equipamentos';
import { imagemPadrao, movimentosIlustrados } from './opcoes';

import type { TipoEquipamento, ImagemEquipamento } from './opcoes';

// Apenas ilustrações públicas licenciadas. Vídeos privados são lidos na ficha.
const quadros = new Set([
  '19',
  '38',
  '56',
  '74',
  '89',
  '107',
  '109',
  '120',
  '122',
  '174',
  '184',
  '191',
  '193',
  '198',
  '221',
  '223',
  '228',
  '255',
  '280',
  '297',
  '298',
  '303',
  '358',
  '380',
]);

function Ilustracao({ arquivo }: { arquivo: string }) {
  return (
    <Box
      component="img"
      loading="lazy"
      alt=""
      src={`${CONFIG.assetsDir}/assets/images/treinos/${arquivo}`}
      sx={{
        width: 1,
        height: 1,
        display: 'block',
        objectFit: 'cover',
        bgcolor: '#f6f8fa',
      }}
    />
  );
}

function Movimento({ posicao }: { posicao: number }) {
  return (
    <Box
      aria-hidden
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 1,
        height: 1,
        overflow: 'hidden',
        isolation: 'isolate',
        color: '#8495ad',
        background: 'linear-gradient(115deg,#f7f8fa,#eef2f6)',
      }}
    >
      {posicao < 0 ? (
        <IconeTreino nome="movimento" width={38} />
      ) : (
        <Box
          component="span"
          sx={{
            height: '92%',
            aspectRatio: '1',
            maxWidth: '100%',
            alignSelf: 'center',
            backgroundImage: `url("${CONFIG.assetsDir}/assets/images/treinos/movimentos.png")`,
            backgroundSize: '300% 200%',
            backgroundPosition: `${(posicao % 3) * 50}% ${Math.floor(posicao / 3) * 100}%`,
            backgroundRepeat: 'no-repeat',
            mixBlendMode: 'multiply',
          }}
        />
      )}
    </Box>
  );
}

type DadosFoto = {
  modelo?: string;
  imagem?: ImagemEquipamento;
  tipo?: TipoEquipamento;
  nome?: string;
};

const fotosAnteriores: Record<ImagemEquipamento, string> = {
  halter: 'halteres',
  banco: 'banco-regulavel',
  barra: 'barra-olimpica',
  anilha: 'anilhas',
  bola: 'suica',
  kettlebell: 'kettlebell',
};

const modelosPorTipo: Partial<Record<TipoEquipamento, string>> = {
  'Barra fixa': 'barra-fixa',
  'Barras paralelas': 'paralelas',
  Bastão: 'bastao',
  Bicicleta: 'bike',
  'Bola medicinal': 'medicinal',
  Cadeira: 'cadeira',
  Caixote: 'caixa',
  'Corda naval': 'naval',
  'Disco deslizante': 'discos',
  Elástico: 'elastico',
  'Fitas de suspensão': 'trx',
  Landmine: 'landmine',
  Mochila: 'mochila',
  Parede: 'parede',
  Polia: 'polia',
  'Poste ou bastão de apoio': 'apoio',
  'Rack de agachamento': 'rack',
  'Rolo de punho': 'rolo-punho',
  'Rolo miofascial': 'rolo',
  Toalha: 'toalha',
  Trenó: 'treno',
};

export function referenciaEquipamento({ modelo, imagem, tipo, nome }: DadosFoto) {
  if (imagem) return fotosEquipamentos.get(fotosAnteriores[imagem]);
  if (modelo) return fotosEquipamentos.get(modelo);
  if (!tipo) return undefined;
  const padrao = imagemPadrao(tipo);
  const codigo = padrao ? fotosAnteriores[padrao] : modelosPorTipo[tipo];
  if (codigo) return fotosEquipamentos.get(codigo);
  if (tipo === 'Máquina' && /\bleg press\b/i.test(nome ?? ''))
    return fotosEquipamentos.get('leg-45');
  return undefined;
}

export function FotoEquipamento(props: DadosFoto) {
  const referencia = referenciaEquipamento(props);
  const [indisponivel, setIndisponivel] = useState<string>();
  const foto = referencia?.foto;
  const ambiente = foto?.startsWith('https://images.unsplash.com/');
  return (
    <Box
      aria-hidden
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 1,
        height: 1,
        overflow: 'hidden',
        isolation: 'isolate',
        color: '#65758a',
        bgcolor: '#f6f8fb',
      }}
    >
      {foto && foto !== indisponivel ? (
        <Box
          component="img"
          key={foto}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          crossOrigin="anonymous"
          src={foto}
          onError={() => setIndisponivel(foto)}
          sx={{
            display: 'block',
            width: 1,
            height: 1,
            minHeight: 0,
            minWidth: 0,
            objectFit: ambiente ? 'cover' : 'contain',
            boxSizing: 'border-box',
            p: ambiente ? 0 : '5px',
            mixBlendMode: 'multiply',
          }}
        />
      ) : (
        <IconeTreino nome={foto ? 'imagem' : 'equipamentos'} width={30} />
      )}
    </Box>
  );
}

export function FotoExercicio({
  exercicio,
  mostrarEquipamento = true,
}: {
  exercicio: Pick<Api['Exercicio'], 'movekit'>;
  mostrarEquipamento?: boolean;
}) {
  const ficha = exercicio.movekit;
  const indice = movimentosIlustrados.indexOf(ficha?.id ?? '');
  if (indice >= 0) return <Movimento posicao={indice} />;
  if (ficha && quadros.has(ficha.id)) return <Ilustracao arquivo={`movimentos/${ficha.id}.webp`} />;
  const imagem = mostrarEquipamento && ficha?.equipamentos.map(imagemPadrao).find(Boolean);
  return imagem ? <FotoEquipamento imagem={imagem} /> : <Movimento posicao={-1} />;
}
