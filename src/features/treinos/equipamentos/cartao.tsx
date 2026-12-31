import { Box, Stack, Button, Checkbox, IconButton, Typography } from '@mui/material';

import { Label } from 'src/components/label';

import { IconeTreino } from '../visual/icone';
import { FotoEquipamento } from '../visual/midia';
import { linkCatalogo, type Visualizacao } from '../visual/controles';
import { type Modelo, type Equipamento, filtroEquipamento } from './regras';

export function CartaoEquipamento({
  item,
  categoria,
  gerencia,
  marcado,
  visual,
  abrir,
  marcar,
  abrirExercicios,
}: {
  item: Equipamento | Modelo;
  categoria: string;
  gerencia: boolean;
  marcado: boolean;
  visual: Visualizacao;
  abrir: () => void;
  marcar: (modelo: Modelo, v: boolean) => void;
  abrirExercicios: (tipo: string) => void;
}) {
  const sugestao = 'estado' in item ? item : undefined;
  const registro = 'id' in item ? item : undefined;
  const ativo = sugestao?.estado === 'disponivel';
  const selecionado = ativo && marcado;
  const emLista = visual === 'lista';

  return (
    <Box
      component="article"
      aria-label={item.nome}
      sx={{
        display: 'flex',
        flexDirection: emLista ? 'row' : 'column',
        alignItems: emLista ? 'center' : 'stretch',
        position: 'relative',
        minWidth: 0,
        bgcolor: 'background.paper',
        border: 1,
        borderColor: selecionado ? 'primary.main' : 'divider',
        borderRadius: 2,
        overflow: 'hidden',
        ...(selecionado && {
          boxShadow: (theme) => 'inset 0 0 0 1px ' + theme.vars.palette.primary.main,
        }),
      }}
    >
      <Box
        component={gerencia && (!sugestao || ativo) ? 'button' : 'div'}
        aria-label={
          sugestao ? (ativo ? 'Revisar sugestão ' + item.nome : undefined) : 'Editar ' + item.nome
        }
        onClick={gerencia && (!sugestao || ativo) ? abrir : undefined}
        sx={{
          height: emLista ? 95 : { xs: 104, sm: 147 },
          width: emLista ? { xs: 86, sm: 155 } : '100%',
          border: 0,
          p: 0,
          flexShrink: 0,
          display: 'block',
          overflow: 'hidden',
          ...(gerencia &&
            (!sugestao || ativo) && {
              cursor: 'pointer',
              '&:focus-visible': {
                outline: '2px solid',
                outlineColor: 'primary.main',
                outlineOffset: -3,
              },
            }),
        }}
      >
        <FotoEquipamento
          imagem={registro?.imagem}
          modelo={item.modelo}
          tipo={item.tipo}
          nome={item.nome}
        />
      </Box>
      {sugestao && ativo && (
        <Checkbox
          color="primary"
          checked={selecionado}
          slotProps={{ input: { 'aria-label': 'Selecionar ' + item.nome } }}
          onChange={(_, v) => marcar(sugestao, v)}
          sx={{
            position: 'absolute',
            top: 5,
            left: 5,
            p: 0.5,
            bgcolor: 'background.paper',
            borderRadius: 1,
            '&:hover': { bgcolor: 'background.paper' },
          }}
        />
      )}
      <Stack sx={{ flex: 1, gap: 0.5, minWidth: 0, p: { xs: 1.25, sm: 1.75 } }}>
        <Typography variant="caption" color="text.secondary">
          {categoria}
        </Typography>
        <Typography
          variant="subtitle1"
          sx={{
            fontSize: { xs: 14, sm: 16 },
            lineHeight: 1.35,
            overflowWrap: 'anywhere',
            flex: 1,
          }}
        >
          {item.nome}
        </Typography>
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 0.5,
            justifyContent: 'space-between',
            pt: 0.5,
          }}
        >
          {sugestao ? (
            ativo ? (
              <Button
                size="small"
                variant="soft"
                color="primary"
                startIcon={<IconeTreino nome="adicionar" />}
                onClick={abrir}
              >
                Cadastrar
              </Button>
            ) : (
              <Label color={sugestao.estado === 'ativo' ? 'success' : 'default'}>
                {sugestao.estado === 'ativo' ? 'Na academia' : 'Arquivado'}
              </Label>
            )
          ) : (
            <>
              {(item.totalExercicios ?? 0) > 0 && filtroEquipamento(item) ? (
                <Button
                  size="small"
                  sx={{ ...linkCatalogo, minWidth: 0, fontSize: 13 }}
                  onClick={() => abrirExercicios(filtroEquipamento(item))}
                >
                  {item.totalExercicios} {item.totalExercicios === 1 ? 'exercício' : 'exercícios'}
                </Button>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Sem exercícios
                </Typography>
              )}
              {gerencia && (
                <IconButton
                  size="small"
                  aria-label={'Editar equipamento ' + item.nome}
                  onClick={abrir}
                >
                  <IconeTreino nome="editar" width={18} />
                </IconButton>
              )}
            </>
          )}
        </Box>
      </Stack>
    </Box>
  );
}
