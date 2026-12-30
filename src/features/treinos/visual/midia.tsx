import type { Api } from 'src/lib/treinopp';

import Box from '@mui/material/Box';

import { CONFIG } from 'src/global-config';

import { IconeTreino } from './icone';
import { imagemPadrao, modelosEquipamento, movimentosIlustrados } from './opcoes';

import type { ImagemEquipamento } from './opcoes';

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

export function FotoEquipamento({ imagem, tipo }: { imagem?: ImagemEquipamento; tipo?: string }) {
  const chave = imagem ?? imagemPadrao(tipo);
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
  const imagem = mostrarEquipamento && ficha?.equipamentos.map(imagemPadrao).find(Boolean);
  return imagem ? <FotoEquipamento imagem={imagem} /> : <Foto arquivo="movimentos" posicao={-1} />;
}
