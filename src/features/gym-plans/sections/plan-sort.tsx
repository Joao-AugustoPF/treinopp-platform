import { usePopover } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuList from '@mui/material/MenuList';
import MenuItem from '@mui/material/MenuItem';

import { Iconify } from 'src/components/iconify';
import { CustomPopover } from 'src/components/custom-popover';

type Props = {
  sort: string;
  direction: 'asc' | 'desc';
  onSort: (field: string, direction: 'asc' | 'desc') => void;
  sortOptions: {
    value: string;
    label: string;
  }[];
};

export function PlanSort({ sort, direction, onSort, sortOptions }: Props) {
  const menuActions = usePopover();

  const sortLabel = sortOptions.find((option) => option.value === sort)?.label;

  const renderMenuActions = () => (
    <CustomPopover
      open={menuActions.open}
      anchorEl={menuActions.anchorEl}
      onClose={menuActions.onClose}
    >
      <MenuList>
        {sortOptions.flatMap((option) =>
          (
            [
              ['asc', 'crescente'],
              ['desc', 'decrescente'],
            ] as const
          ).map(([ordem, label]) => (
            <MenuItem
              key={option.value + ordem}
              selected={option.value === sort && ordem === direction}
              onClick={() => {
                menuActions.onClose();
                onSort(option.value, ordem);
              }}
            >
              {option.label} · {label}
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
        Ordenar por:
        <Box component="span" sx={{ ml: 0.5, fontWeight: 'fontWeightBold' }}>
          {sortLabel} {direction === 'asc' ? '↑' : '↓'}
        </Box>
      </Button>

      {renderMenuActions()}
    </>
  );
}
