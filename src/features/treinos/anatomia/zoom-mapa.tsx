import type { ReactNode, PointerEvent, KeyboardEvent } from 'react';

import { useRef, useState, useEffect } from 'react';

import { Box, Stack, Tooltip, IconButton, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';

type Ponto = { x: number; y: number };
const inicio = { x: 0, y: 0, escala: 1 };
const maximo = 4;

function gesto(toques: Map<number, Ponto>) {
  const [a, b] = toques.values();
  return b
    ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distancia: Math.hypot(a.x - b.x, a.y - b.y) }
    : { ...a, distancia: 0 };
}

function limitar(valor: number, tamanho: number, janela: number) {
  const limite = Math.max(0, (tamanho - janela) / 2);
  return Math.max(-limite, Math.min(limite, valor));
}

export function ZoomMapa({ children }: { children: ReactNode }) {
  const janela = useRef<HTMLDivElement>(null);
  const desenho = useRef<HTMLDivElement>(null);
  const toques = useRef(new Map<number, Ponto>());
  const deslizou = useRef(false);
  const [mapa, setMapa] = useState(inicio);

  useEffect(() => {
    const observador = new ResizeObserver(() => setMapa(inicio));
    if (janela.current) observador.observe(janela.current);
    return () => observador.disconnect();
  }, []);

  function mover(fator: number, dx = 0, dy = 0, foco: Ponto = inicio) {
    const caixa = janela.current!;
    const corpo = desenho.current!;
    const largura = caixa.clientWidth;
    const altura = caixa.clientHeight;
    const larguraCorpo = corpo.offsetWidth;
    const alturaCorpo = corpo.offsetHeight;

    setMapa((antes) => {
      const escala = Math.max(1, Math.min(maximo, antes.escala * fator));
      if (escala === 1) return inicio;
      const razao = escala / antes.escala;
      return {
        escala,
        x: limitar(foco.x + (antes.x - foco.x) * razao + dx, larguraCorpo * escala, largura),
        y: limitar(foco.y + (antes.y - foco.y) * razao + dy, alturaCorpo * escala, altura),
      };
    });
  }

  function posicao(e: PointerEvent<HTMLDivElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 };
  }

  function ajustar(passo: number) {
    mover((mapa.escala + passo) / mapa.escala);
  }

  function iniciar(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const dedos = toques.current;
    deslizou.current = dedos.size > 0;
    dedos.set(e.pointerId, posicao(e));
    // Capturar no próprio caminho mantém o toque simples na região original.
    if (e.target instanceof Element) e.target.setPointerCapture(e.pointerId);
  }

  function arrastar(e: PointerEvent<HTMLDivElement>) {
    const dedos = toques.current;
    const anterior = dedos.get(e.pointerId);
    if (!anterior) return;
    const p = posicao(e);
    if (!deslizou.current && Math.hypot(p.x - anterior.x, p.y - anterior.y) < 6) return;
    deslizou.current = true;
    const de = gesto(dedos);
    dedos.set(e.pointerId, p);
    const para = gesto(dedos);
    mover(de.distancia ? para.distancia / de.distancia : 1, para.x - de.x, para.y - de.y, de);
  }

  function finalizar(e: PointerEvent<HTMLDivElement>) {
    toques.current.delete(e.pointerId);
  }

  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '+' || e.key === '=') ajustar(1);
    else if (e.key === '-') ajustar(-1);
    else if (e.key === 'Home' || e.key === '0') setMapa(inicio);
    else if (mapa.escala === 1) return;
    else if (e.key === 'ArrowUp') mover(1, 0, 50);
    else if (e.key === 'ArrowDown') mover(1, 0, -50);
    else if (e.key === 'ArrowLeft') mover(1, 50);
    else if (e.key === 'ArrowRight') mover(1, -50);
    else return;
    e.preventDefault();
  }

  return (
    <Stack sx={{ bgcolor: 'background.neutral', borderRadius: 2, overflow: 'hidden' }}>
      <Box
        ref={janela}
        role="group"
        aria-label="Mapa corporal. Use mais e menos para ampliar ou reduzir, setas para mover e Home para restaurar."
        tabIndex={0}
        onKeyDown={teclado}
        onPointerDown={iniciar}
        onPointerMove={arrastar}
        onPointerUpCapture={(e) => {
          // Em telas de toque o navegador pode omitir o click logo após um arraste.
          const toque = toques.current.has(e.pointerId) && !deslizou.current;
          finalizar(e);
          if (!toque) e.stopPropagation();
        }}
        onPointerCancel={finalizar}
        onLostPointerCapture={finalizar}
        sx={{
          display: 'flex',
          justifyContent: 'center',
          overflow: 'hidden',
          touchAction: mapa.escala > 1 ? 'none' : 'pan-y',
          userSelect: 'none',
          cursor: mapa.escala > 1 ? 'grab' : undefined,
          '&:active': { cursor: mapa.escala > 1 ? 'grabbing' : undefined },
          '&:focus-visible': {
            outline: '2px solid',
            outlineOffset: -2,
            outlineColor: 'primary.main',
          },
        }}
      >
        <Box
          ref={desenho}
          sx={{
            maxWidth: 1,
            transform: `translate(${mapa.x}px, ${mapa.y}px) scale(${mapa.escala})`,
          }}
        >
          {children}
        </Box>
      </Box>
      <Stack
        direction="row"
        spacing={0.5}
        sx={{
          alignItems: 'center',
          justifyContent: 'center',
          py: 0.5,
          borderTop: 1,
          borderColor: 'divider',
          '& button': { width: 44, height: 44 },
        }}
      >
        <IconButton
          aria-label="Reduzir mapa"
          disabled={mapa.escala === 1}
          onClick={() => ajustar(-1)}
        >
          <Box
            component="span"
            sx={{ width: 16, height: 2, bgcolor: 'currentColor', borderRadius: 1 }}
          />
        </IconButton>
        <Typography
          variant="subtitle2"
          aria-live="polite"
          sx={{ width: 56, textAlign: 'center', fontVariantNumeric: 'tabular-nums' }}
        >
          {Math.round(mapa.escala * 100)}%
        </Typography>
        <IconButton
          aria-label="Ampliar mapa"
          disabled={mapa.escala === maximo}
          onClick={() => ajustar(1)}
        >
          <Iconify icon="solar:add-linear" width={22} />
        </IconButton>
        <Tooltip title="Restaurar zoom">
          <span>
            <IconButton
              aria-label="Restaurar zoom"
              disabled={mapa.escala === 1}
              onClick={() => setMapa(inicio)}
            >
              <Iconify icon="solar:restart-bold" width={20} />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Stack>
  );
}
