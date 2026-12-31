import { useId } from 'react';

import { Box } from '@mui/material';

type Tipo = 'agua' | 'whey' | 'barra' | 'garrafa';

export const sugestoes = [
  ['agua', 'Água mineral', 'Água mineral 500 ml'],
  ['barra', 'Barra de proteína', 'Barra de proteína'],
  ['whey', 'Whey protein', 'Whey protein 900 g'],
  ['garrafa', 'Coqueteleira', 'Coqueteleira 600 ml'],
] as const;

// As silhuetas são dicas visuais do catálogo. Nenhum dado de produto é inferido ou enviado.
function simbolo(nome: string): Tipo | undefined {
  if (/whey|creatina|suplemento/i.test(nome)) return 'whey';
  if (/barra|barrinha/i.test(nome)) return 'barra';
  if (/água|agua|isotônico|isotonico/i.test(nome)) return 'agua';
  if (/coqueteleira|shaker|squeeze|garrafa/i.test(nome)) return 'garrafa';
  return undefined;
}

function Embalagem({ tipo }: { tipo: Tipo }) {
  const id = useId();
  const luz = 'url(#' + id + ')';
  return (
    <g>
      <defs>
        <linearGradient id={id}>
          <stop stopColor="#001c4c" stopOpacity=".13" />
          <stop offset=".25" stopColor="white" stopOpacity=".34" />
          <stop offset=".52" stopColor="white" stopOpacity="0" />
          <stop offset=".93" stopColor="#071c48" stopOpacity=".25" />
          <stop offset="1" stopColor="#092862" stopOpacity=".1" />
        </linearGradient>
      </defs>
      {tipo === 'whey' && (
        <>
          <rect x="13" y="22" width="74" height="75" rx="12" fill="#f2f6fb" />
          <rect x="13" y="34" width="74" height="53" fill="#142b4b" />
          <path fill="#2790ff" d="M13 86l74-41v14L31 87H13z" />
          <path fill="#083f9e" d="M87 57v30H30z" />
          <rect x="13" y="22" width="74" height="75" rx="12" fill={luz} />
          <rect x="12" y="12" width="76" height="15" rx="4" fill="#1a365a" />
          <rect x="12" y="12" width="76" height="15" rx="4" fill={luz} />
          <text
            x="50"
            y="59"
            textAnchor="middle"
            fontWeight="900"
            fontStyle="italic"
            fontSize="17"
            fill="white"
          >
            WHEY
          </text>
          <path stroke="#fff" opacity=".76" strokeWidth="1.5" d="M38 65h24" />
        </>
      )}
      {tipo === 'agua' && (
        <>
          <rect x="40" y="3" width="20" height="13" rx="3" fill="#2067d6" />
          <path
            d="M40 15h20c0 12 12 9 12 24v51q0 8-8 8H36q-8 0-8-8V39c0-15 12-12 12-24"
            fill="#a9e2ff"
          />
          <rect x="28" y="41" width="44" height="31" fill="#177be7" />
          <path d="M50 47q-15 18 0 19 15-1 0-19" fill="white" />
          <path stroke="#74bde9" strokeWidth="3" d="M28 79h44m-44 8h44" />
          <rect x="28" y="28" width="44" height="70" rx="9" fill={luz} />
        </>
      )}
      {tipo === 'garrafa' && (
        <>
          <path fill="#f7fafc" d="M20 28h60l-7 64q0 5-5 5H32q-5 0-5-5z" />
          <path fill="#1d76ea" d="M21 38h58l-6 54q0 5-5 5H32q-5 0-5-5z" />
          <path fill="#112f50" d="M15 25l5-9q2-4 7-4h46q5 0 7 4l5 9v6H15z" />
          <path fill="#3279e5" d="M30 4h28l11 9H26z" />
          <path fill={luz} d="M16 24l5-9h58l5 9-11 68q0 5-5 5H32q-5 0-5-5z" />
          <path fill="white" d="M34 62q32-19 31-14t-12 26q6-16-1-16z" />
        </>
      )}
      {tipo === 'barra' && (
        <g transform="rotate(-32 50 50)">
          <path d="M5 31l5 3h80l5-3v38l-5-3H10l-5 3z" fill="#ffb642" />
          <rect x="16" y="34" width="68" height="32" rx="3" fill="#f47432" />
          <path d="M16 34h28L25 66h-9z" fill="#542a34" />
          <rect x="5" y="34" width="90" height="32" fill={luz} />
          <text
            x="51"
            y="54"
            textAnchor="middle"
            fontWeight="900"
            fontStyle="italic"
            fontSize="13"
            fill="white"
          >
            PRO
          </text>
        </g>
      )}
    </g>
  );
}

export function Miniatura({ nome }: { nome: string }) {
  const tipo = simbolo(nome);
  return (
    <Box
      aria-hidden
      sx={{
        width: 48,
        height: 48,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        borderRadius: 1.5,
        bgcolor: 'background.neutral',
        color: 'primary.main',
        typography: 'h6',
      }}
    >
      {tipo ? (
        <svg width="41" height="41" viewBox="0 0 100 100">
          <Embalagem tipo={tipo} />
        </svg>
      ) : (
        nome.trim().charAt(0).toUpperCase()
      )}
    </Box>
  );
}

export function Vitrine() {
  return (
    <Box
      component="svg"
      aria-hidden
      viewBox="0 0 360 210"
      sx={{ width: { xs: 208, sm: 285, md: 340 }, maxWidth: 1, flexShrink: 0 }}
    >
      <circle cx="182" cy="106" r="98" fill="#2c93ff" opacity=".12" />
      <path
        d="M23 135Q-10 100 126 60T328 67Q377 101 241 144T23 135Z"
        stroke="#378eff"
        strokeWidth="1.6"
        fill="none"
        opacity=".25"
      />
      <ellipse cx="175" cy="184" rx="139" ry="13" fill="#1644a8" opacity=".13" />
      <g transform="translate(186 -2) rotate(12 90 110) scale(1.83)">
        <Embalagem tipo="garrafa" />
      </g>
      <g transform="translate(5 55) rotate(-12 65 80) scale(1.33)">
        <Embalagem tipo="agua" />
      </g>
      <g transform="translate(79 37) scale(1.55)">
        <Embalagem tipo="whey" />
      </g>
      <g transform="translate(194 106) rotate(21 60 60) scale(1.25)">
        <Embalagem tipo="barra" />
      </g>
      <path
        d="M92 11v20m-10-10h20M322 99v14m-7-7h14"
        stroke="#49a5fc"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="40" cy="58" r="4" fill="#f9a83c" />
      <circle cx="219" cy="32" r="5" fill="#65c0ff" />
    </Box>
  );
}
