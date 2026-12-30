import { useId, useState } from 'react';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import Typography from '@mui/material/Typography';

import { Label } from 'src/components/label';
import { Iconify } from 'src/components/iconify';

import { duracaoEmMeses } from '../financeiro-regras';

import type { PlanoGrade } from '../types/plan';

type Props = {
  plano: PlanoGrade;
  gerencia: boolean;
  onEdit: (plano: PlanoGrade) => void;
  onArchive: (plano: PlanoGrade) => void;
};

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function PlanCard({ plano, gerencia, onEdit, onArchive }: Props) {
  const [expandido, setExpandido] = useState(false);
  const condicoesId = useId();
  const longa = plano.Condicoes.length > 160;
  return (
    <Card sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
      <Stack
        direction="row"
        spacing={1}
        useFlexGap
        sx={{ alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap' }}
      >
        <Typography variant="h6" component="h3" sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
          {plano.Nome}
        </Typography>
        <Label color={plano.Ativo ? 'success' : 'default'}>
          {plano.Ativo ? 'Ativo' : 'Arquivado'}
        </Label>
      </Stack>
      <Box sx={{ overflowWrap: 'anywhere', minWidth: 0 }}>
        <Typography variant="h4">{moeda.format(plano.Valor)}</Typography>
        <Typography variant="body2" color="text.secondary">
          {duracaoEmMeses(plano.Duracao)}
        </Typography>
      </Box>
      <Divider sx={{ borderStyle: 'dashed' }} />
      <Box sx={{ flexGrow: 1, overflowWrap: 'anywhere', minWidth: 0 }}>
        <Typography variant="subtitle2">Condições</Typography>
        <Typography
          id={condicoesId}
          variant="body2"
          color="text.secondary"
          sx={{ whiteSpace: 'pre-wrap' }}
        >
          {longa && !expandido
            ? plano.Condicoes.slice(0, 160) + '…'
            : plano.Condicoes || 'Sem condições adicionais'}
        </Typography>
        {longa && (
          <Button
            size="small"
            aria-expanded={expandido}
            aria-controls={condicoesId}
            aria-label={`${expandido ? 'Recolher condições' : 'Ver condições completas'} de ${plano.Nome}`}
            onClick={() => setExpandido(!expandido)}
          >
            {expandido ? 'Recolher condições' : 'Ver condições completas'}
          </Button>
        )}
      </Box>
      {gerencia && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<Iconify icon="solar:pen-bold" />}
            aria-label={`Editar ${plano.Nome}`}
            onClick={() => onEdit(plano)}
          >
            Editar
          </Button>
          {plano.Ativo && (
            <Button
              size="small"
              color="inherit"
              startIcon={<Iconify icon="solar:archive-bold" />}
              aria-label={`Arquivar ${plano.Nome}`}
              onClick={() => onArchive(plano)}
            >
              Arquivar
            </Button>
          )}
        </Stack>
      )}
    </Card>
  );
}
