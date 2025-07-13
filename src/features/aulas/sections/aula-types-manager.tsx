'use client';

import { useState, useCallback } from 'react';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Dialog from '@mui/material/Dialog';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import IconButton from '@mui/material/IconButton';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import FormControlLabel from '@mui/material/FormControlLabel';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Paper from '@mui/material/Paper';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';

import { Iconify } from 'src/components/iconify';

import { useAulaTypesStore, type IAulaType } from '../stores/aula-types.store';

type Props = {
  open: boolean;
  onClose: VoidFunction;
};

type FormData = {
  name: string;
  label: string;
};

export function AulaTypesManager({ open, onClose }: Props) {
  const { types, addType, updateType, deleteType, toggleTypeActive } = useAulaTypesStore();
  const [isAdding, setIsAdding] = useState(false);
  const [editingType, setEditingType] = useState<IAulaType | null>(null);
  const [formData, setFormData] = useState<FormData>({ name: '', label: '' });

  const handleAddNew = useCallback(() => {
    setIsAdding(true);
    setFormData({ name: '', label: '' });
  }, []);

  const handleEdit = useCallback((type: IAulaType) => {
    setEditingType(type);
    setFormData({ name: type.name, label: type.label });
  }, []);

  const handleSave = useCallback(() => {
    if (!formData.name.trim() || !formData.label.trim()) return;

    if (editingType) {
      updateType(editingType.id, {
        name: formData.name.toLowerCase().replace(/\s+/g, '_'),
        label: formData.label,
      });
      setEditingType(null);
    } else {
      addType({
        name: formData.name.toLowerCase().replace(/\s+/g, '_'),
        label: formData.label,
        isDefault: false,
        isActive: true,
      });
      setIsAdding(false);
    }

    setFormData({ name: '', label: '' });
  }, [formData, editingType, addType, updateType]);

  const handleCancel = useCallback(() => {
    setIsAdding(false);
    setEditingType(null);
    setFormData({ name: '', label: '' });
  }, []);

  const handleDelete = useCallback((type: IAulaType) => {
    if (type.isDefault) return; // Não permitir deletar tipos padrão
    deleteType(type.id);
  }, [deleteType]);

  const handleToggleActive = useCallback((type: IAulaType) => {
    if (type.isDefault && type.name === 'outro') return; // Manter "Outro" sempre ativo
    toggleTypeActive(type.id);
  }, [toggleTypeActive]);

  const activeTypes = types.filter((type) => type.isActive);
  const defaultTypes = types.filter((type) => type.isDefault);
  const customTypes = types.filter((type) => !type.isDefault);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Stack direction="row" alignItems="center" justifyContent="space-between">
          <Typography variant="h6">Gerenciar Tipos de Aula</Typography>
          <Button
            variant="contained"
            startIcon={<Iconify icon="eva:plus-fill" />}
            onClick={handleAddNew}
            disabled={isAdding}
          >
            Adicionar Tipo
          </Button>
        </Stack>
      </DialogTitle>

      <DialogContent>
        <Stack spacing={3}>
          {/* Formulário para adicionar/editar */}
          {(isAdding || editingType) && (
            <Paper sx={{ p: 2, bgcolor: 'background.neutral' }}>
              <Typography variant="subtitle2" sx={{ mb: 2 }}>
                {editingType ? 'Editar Tipo' : 'Novo Tipo'}
              </Typography>
              <Stack spacing={2}>
                <TextField
                  fullWidth
                  label="Nome (identificador)"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: crossfit, musculacao"
                  helperText="Nome único para identificar o tipo (será convertido para minúsculas)"
                />
                <TextField
                  fullWidth
                  label="Rótulo (exibição)"
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  placeholder="Ex: CrossFit, Musculação"
                  helperText="Nome que será exibido no sistema"
                />
                <Stack direction="row" spacing={1}>
                  <Button variant="contained" onClick={handleSave}>
                    {editingType ? 'Salvar' : 'Adicionar'}
                  </Button>
                  <Button variant="outlined" onClick={handleCancel}>
                    Cancelar
                  </Button>
                </Stack>
              </Stack>
            </Paper>
          )}

          {/* Tipos Padrão */}
          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              Tipos Padrão
            </Typography>
            <TableContainer component={Paper}>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>Rótulo</TableCell>
                    <TableCell>Nome</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell align="center">Ações</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {defaultTypes.map((type) => (
                    <TableRow key={type.id}>
                      <TableCell>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Typography variant="body2">{type.label}</Typography>
                          {type.name === 'outro' && (
                            <Chip label="Sempre ativo" size="small" color="primary" />
                          )}
                        </Stack>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {type.name}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <FormControlLabel
                          control={
                            <Switch
                              checked={type.isActive}
                              onChange={() => handleToggleActive(type)}
                              disabled={type.name === 'outro'}
                            />
                          }
                          label={type.isActive ? 'Ativo' : 'Inativo'}
                        />
                      </TableCell>
                      <TableCell align="center">
                        <IconButton
                          onClick={() => handleEdit(type)}
                          disabled={type.name === 'outro'}
                        >
                          <Iconify icon="eva:edit-fill" />
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>

          {/* Tipos Customizados */}
          {customTypes.length > 0 && (
            <Box>
              <Typography variant="h6" sx={{ mb: 2 }}>
                Tipos Customizados
              </Typography>
              <TableContainer component={Paper}>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell>Rótulo</TableCell>
                      <TableCell>Nome</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="center">Ações</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {customTypes.map((type) => (
                      <TableRow key={type.id}>
                        <TableCell>
                          <Typography variant="body2">{type.label}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" color="text.secondary">
                            {type.name}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <FormControlLabel
                            control={
                              <Switch
                                checked={type.isActive}
                                onChange={() => handleToggleActive(type)}
                              />
                            }
                            label={type.isActive ? 'Ativo' : 'Inativo'}
                          />
                        </TableCell>
                        <TableCell align="center">
                          <Stack direction="row" spacing={1} justifyContent="center">
                            <IconButton onClick={() => handleEdit(type)}>
                              <Iconify icon="eva:edit-fill" />
                            </IconButton>
                            <IconButton
                              onClick={() => handleDelete(type)}
                              color="error"
                            >
                              <Iconify icon="eva:trash-2-fill" />
                            </IconButton>
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* Resumo */}
          <Paper sx={{ p: 2, bgcolor: 'background.neutral' }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Resumo
            </Typography>
            <Stack direction="row" spacing={2}>
              <Chip label={`${activeTypes.length} tipos ativos`} color="success" />
              <Chip label={`${defaultTypes.length} tipos padrão`} color="primary" />
              <Chip label={`${customTypes.length} tipos customizados`} color="secondary" />
            </Stack>
          </Paper>
        </Stack>
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
} 