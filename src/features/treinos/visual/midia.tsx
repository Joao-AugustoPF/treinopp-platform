import type { Api } from 'src/lib/treinopp';

import Box from '@mui/material/Box';

import { CONFIG } from 'src/global-config';

import { IconeTreino } from './icone';
import { imagemPadrao, modelosEquipamento, movimentosIlustrados } from './opcoes';

import type { ImagemEquipamento } from './opcoes';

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

function Ilustracao({ arquivo, aparelho = false }: { arquivo: string; aparelho?: boolean }) {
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
        objectFit: aparelho ? 'contain' : 'cover',
        bgcolor: '#f6f8fa',
        p: aparelho ? 1.5 : 0,
      }}
    />
  );
}

function Foto({ arquivo, posicao }: { arquivo: 'aparelhos' | 'movimentos'; posicao: number }) {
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
        <IconeTreino nome={arquivo === 'aparelhos' ? 'equipamentos' : 'movimento'} width={38} />
      ) : (
        <Box
          component="span"
          sx={{
            height: '92%',
            aspectRatio: '1',
            maxWidth: '100%',
            alignSelf: 'center',
            backgroundImage: `url("${CONFIG.assetsDir}/assets/images/treinos/${arquivo}.png")`,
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

export function FotoEquipamento({
  imagem,
  tipo,
  nome,
}: {
  imagem?: ImagemEquipamento;
  tipo?: string;
  nome?: string;
}) {
  const chave = imagem ?? imagemPadrao(tipo);
  if (!chave && tipo === 'Polia') return <Ilustracao arquivo="rope-pushdown.png" aparelho />;
  if (!chave && tipo === 'Máquina' && /\bleg press\b/i.test(nome ?? '')) {
    return <Ilustracao arquivo="leg-press.png" aparelho />;
  }
  return (
    <Foto arquivo="aparelhos" posicao={modelosEquipamento.findIndex((m) => m.imagem === chave)} />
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
  if (indice >= 0) return <Foto arquivo="movimentos" posicao={indice} />;
  if (ficha && quadros.has(ficha.id)) return <Ilustracao arquivo={`movimentos/${ficha.id}.webp`} />;
  const imagem = mostrarEquipamento && ficha?.equipamentos.map(imagemPadrao).find(Boolean);
  return imagem ? <FotoEquipamento imagem={imagem} /> : <Foto arquivo="movimentos" posicao={-1} />;
}
