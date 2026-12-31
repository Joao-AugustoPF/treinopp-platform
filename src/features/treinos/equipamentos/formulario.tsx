'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import {
  Box,
  Stack,
  Alert,
  Button,
  Dialog,
  MenuItem,
  TextField,
  Typography,
  DialogTitle,
  Autocomplete,
  DialogContent,
  DialogActions,
} from '@mui/material';

import { ApiError } from 'src/lib/treinopp';

import { IconeTreino } from '../visual/icone';
import { PainelTreino } from '../visual/painel';
import { EstadoConsulta } from '../componentes';
import { botaoPrincipal } from '../visual/controles';
import { useAcaoTreino, useRecursoTreino } from '../dados';
import { FotoExercicio, FotoEquipamento, referenciaEquipamento } from '../visual/midia';
import {
  nomeTipo,
  destaques,
  imagemPadrao,
  tiposEquipamento,
  modelosEquipamento,
} from '../visual/opcoes';
import {
  type Modelo,
  corresponde,
  type Equipamento,
  dadosEquipamento,
  categoriaEquipamento,
} from './regras';

type Dados = Api['NovoEquipamentoTreino'];

function Relacionados({ tipo, modelo }: { tipo?: string; modelo?: string }) {
  const consulta = useRecursoTreino<Api['PaginaExercicio']>(
    modelo || tipo
      ? '/exercicios?' +
          new URLSearchParams({
            ...(modelo ? { modeloEquipamento: modelo } : { equipamento: tipo! }),
            destaques,
            page: '0',
            pageSize: '3',
          })
      : null
  );
  if (!tipo && !modelo)
    return (
      <Typography variant="body2" color="text.secondary">
        Selecione um tipo para consultar exercícios.
      </Typography>
    );
  if (!consulta.error && consulta.data?.total === 0)
    return (
      <Typography variant="body2" color="text.secondary">
        Sem exercícios vinculados na biblioteca.
      </Typography>
    );
  return (
    <Stack spacing={1.25}>
      <Typography sx={{ fontWeight: 700 }}>
        Exercícios relacionados {consulta.data && ' · ' + consulta.data.total}
      </Typography>
      <EstadoConsulta
        carregando={consulta.isLoading}
        erro={consulta.error}
        atualizar={() => {
          void consulta.atualizar();
        }}
        vazio={!consulta.data?.items.length}
      >
        {consulta.data?.items.map((e) => (
          <Stack direction="row" key={e.id} spacing={1.5} sx={{ alignItems: 'center' }}>
            <Box sx={{ width: 60, height: 52, borderRadius: 1, overflow: 'hidden', flexShrink: 0 }}>
              <FotoExercicio exercicio={e} mostrarEquipamento={false} />
            </Box>
            <Box>
              <Typography variant="subtitle2">{e.nome}</Typography>
              <Typography variant="caption" color="text.secondary">
                {e.movekit?.principais?.join(' · ')}
              </Typography>
            </Box>
          </Stack>
        ))}
      </EstadoConsulta>
    </Stack>
  );
}

export function FormularioEquipamento({
  modelos,
  registro,
  sugestao,
  fechar,
  alterado,
}: {
  modelos: Modelo[];
  registro?: Equipamento;
  sugestao?: Dados;
  fechar: () => void;
  alterado: (arquivado: boolean) => void;
}) {
  const origem = registro ?? sugestao;
  const [nome, setNome] = useState(origem?.nome ?? '');
  const [tipo, setTipo] = useState<Dados['tipo']>(origem?.tipo);
  const [imagem, setImagem] = useState<Dados['imagem']>(origem?.imagem);
  const [codigo, setCodigo] = useState(origem?.modelo);
  const modelo = modelos.find((m) => m.modelo === codigo);
  const [galeria, setGaleria] = useState(false);
  const [confirmar, setConfirmar] = useState(false);
  const acao = useAcaoTreino();
  const referencia = referenciaEquipamento({ imagem, tipo, nome, modelo: codigo });
  async function salvar(arquivar = false) {
    try {
      if (arquivar && registro)
        await acao.executar('/equipamentos-treino/' + registro.id, { method: 'DELETE' });
      else
        await acao.executar('/equipamentos-treino' + (registro ? '/' + registro.id : ''), {
          method: registro ? 'PUT' : 'POST',
          body: dadosEquipamento(nome, tipo, imagem, codigo),
        });
      alterado(arquivar);
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 409)
        acao.setErro('Esse nome já está em uso ou arquivado. Escolha outro nome.');
    }
  }
  return (
    <>
      <PainelTreino
        titulo={registro ? 'Editar equipamento' : 'Novo equipamento'}
        onFechar={fechar}
        ocupado={acao.ocupado}
        acoes={
          <>
            {registro && (
              <Button
                color="error"
                disabled={acao.ocupado}
                sx={{ mr: 'auto' }}
                startIcon={<IconeTreino nome="arquivar" />}
                onClick={() => setConfirmar(true)}
              >
                Arquivar
              </Button>
            )}
            <Button variant="outlined" onClick={fechar} disabled={acao.ocupado}>
              Cancelar
            </Button>
            <Button
              variant="contained"
              sx={botaoPrincipal}
              disabled={!nome.trim() || acao.ocupado}
              onClick={() => {
                void salvar();
              }}
            >
              {registro ? 'Salvar alterações' : 'Cadastrar'}
            </Button>
          </>
        }
      >
        <Stack spacing={2.5}>
          <Stack spacing={1}>
            <Box
              sx={{
                height: { xs: 188, sm: 220 },
                position: 'relative',
                overflow: 'hidden',
                borderRadius: 2,
              }}
            >
              <FotoEquipamento imagem={imagem} tipo={tipo} nome={nome} modelo={codigo} />
            </Box>
            <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              {referencia ? (
                <Button
                  component="a"
                  href={referencia.origem}
                  rel="noopener noreferrer"
                  target="_blank"
                  aria-label="Fonte da foto de referência (abre em nova aba)"
                  size="small"
                  color="inherit"
                  sx={{ color: 'text.secondary' }}
                >
                  Fonte da foto ↗
                </Button>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {modelo?.categoria ?? categoriaEquipamento(tipo)}
                </Typography>
              )}
              <Button
                size="small"
                variant="outlined"
                startIcon={<IconeTreino nome="imagem" />}
                aria-expanded={galeria}
                onClick={() => setGaleria(!galeria)}
                sx={{ ml: 'auto' }}
              >
                {galeria ? 'Fechar galeria' : referencia ? 'Trocar foto' : 'Escolher foto'}
              </Button>
            </Stack>
          </Stack>
          {galeria && (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: 1 }}>
              {codigo && (
                <Button
                  aria-pressed={!imagem}
                  sx={{ display: 'block' }}
                  onClick={() => {
                    setImagem(undefined);
                    setGaleria(false);
                  }}
                >
                  <Box sx={{ height: 60 }}>
                    <FotoEquipamento modelo={codigo} tipo={tipo} />
                  </Box>
                  Do modelo
                </Button>
              )}
              {modelosEquipamento.map((m) => (
                <Button
                  key={m.imagem}
                  aria-pressed={imagem === m.imagem}
                  onClick={() => {
                    setImagem(m.imagem);
                    setGaleria(false);
                  }}
                  sx={{ display: 'block', p: 0.5 }}
                >
                  <Box sx={{ height: 60 }}>
                    <FotoEquipamento imagem={m.imagem} />
                  </Box>
                  {m.nome}
                </Button>
              ))}
            </Box>
          )}
          <Autocomplete
            options={modelos}
            value={modelo ?? null}
            groupBy={(m) => m.categoria}
            getOptionLabel={(m) => m.nome}
            isOptionEqualToValue={(a, b) => a.modelo === b.modelo}
            filterOptions={(lista, { inputValue }) =>
              lista.filter((m) => corresponde(inputValue, m.nome, m))
            }
            clearText="Usar tipo geral"
            openText="Ver modelos"
            closeText="Fechar"
            noOptionsText="Nenhum modelo disponível"
            onChange={(_, m) => {
              if (m && (!nome.trim() || nome === modelo?.nome))
                setNome(m.estado === 'disponivel' ? m.nome : '');
              setCodigo(m?.modelo);
              setTipo(m?.tipo);
              setImagem(undefined);
              setGaleria(false);
            }}
            renderInput={(params) => (
              <TextField {...params} label="Modelo do catálogo" placeholder="Personalizado" />
            )}
          />
          <TextField
            label="Nome na academia"
            placeholder={modelo?.nome}
            helperText={
              modelo && modelo.estado !== 'disponivel' && !registro
                ? 'Use um nome diferente para identificar esta unidade.'
                : undefined
            }
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 160 } }}
          />
          {!codigo && (
            <TextField
              select
              label="Tipo de equipamento"
              value={tipo ?? ''}
              onChange={(e) => {
                const novo = e.target.value as Dados['tipo'];
                setTipo(novo || undefined);
                setImagem(imagemPadrao(novo));
              }}
              helperText="A biblioteca sugere os exercícios a partir deste tipo."
            >
              <MenuItem value="">Sem tipo</MenuItem>
              {tiposEquipamento.map((t) => (
                <MenuItem key={t} value={t}>
                  {nomeTipo(t)}
                </MenuItem>
              ))}
            </TextField>
          )}
          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2.5 }}>
            <Relacionados tipo={tipo} modelo={codigo} />
          </Box>
          {acao.erro && <Alert severity="error">{acao.erro}</Alert>}
        </Stack>
      </PainelTreino>
      <Dialog open={confirmar} onClose={() => setConfirmar(false)}>
        <DialogTitle>Arquivar equipamento?</DialogTitle>
        <DialogContent>O equipamento {registro?.nome} deixará de aparecer na lista.</DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmar(false)}>Cancelar</Button>
          <Button
            variant="contained"
            color="error"
            disabled={acao.ocupado}
            onClick={() => {
              void salvar(true);
              setConfirmar(false);
            }}
          >
            Arquivar
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
