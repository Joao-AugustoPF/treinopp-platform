import { usePopover } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuList from '@mui/material/MenuList';
import MenuItem from '@mui/material/MenuItem';

import { Iconify } from 'src/components/iconify';
import { CustomPopover } from 'src/components/custom-popover';

import { ordensAluno } from '../alunos-dados';

type Props = {
  sort: string;
  direction: 'asc' | 'desc';
  onSort: (field: string, direction: 'asc' | 'desc') => void;
};

export function AlunoSort({ sort, direction, onSort }: Props) {
  const menuActions = usePopover();

  const sortLabel = ordensAluno.find((option) => option.campo === sort)?.label;
  const direcoes = [
    { valor: 'asc', label: 'crescente' },
    { valor: 'desc', label: 'decrescente' },
  ] as const;

  const renderMenuActions = () => (
    <CustomPopover
      open={menuActions.open}
      anchorEl={menuActions.anchorEl}
      onClose={menuActions.onClose}
    >
      <MenuList>
        {ordensAluno.flatMap(({ campo, label }) =>
          direcoes.map((opcao) => (
            <MenuItem
              key={campo + opcao.valor}
              selected={campo === sort && opcao.valor === direction}
              onClick={() => {
                menuActions.onClose();
                onSort(campo, opcao.valor);
              }}
            >
              {label} · {opcao.label}
            </MenuItem>
          ))
        )}
      </MenuList>
    </CustomPopover>
  );

  return (
    <>
      <Button
        disableRipple
        color="inherit"
        aria-haspopup="menu"
        aria-expanded={menuActions.open}
        onClick={menuActions.onOpen}
        endIcon={
          <Iconify
            icon={menuActions.open ? 'eva:arrow-ios-upward-fill' : 'eva:arrow-ios-downward-fill'}
          />
        }
        sx={{ fontWeight: 'fontWeightSemiBold' }}
      >
        Ordenar por
        <Box component="span" sx={{ ml: 0.5, fontWeight: 'fontWeightBold' }}>
          {sortLabel} {direction === 'asc' ? '↑' : '↓'}
        </Box>
      </Button>

      {renderMenuActions()}
    </>
  );
}
