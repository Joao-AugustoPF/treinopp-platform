'use client';

import { useState } from 'react';

import { Stack, Alert, Button, Collapse, MenuItem, TextField, Typography } from '@mui/material';

import { Iconify } from 'src/components/iconify';
import { CampoData } from 'src/components/campos-br/campo-data';

import { useBuscaAlunos } from './dados';
import {
  type Filtros,
  type Conversa,
  limparFiltrosConversa,
  quantidadeFiltrosAvancados,
} from './regras';

export function FiltrosAtendimento({
  escopo,
  academia,
  filtros,
  equipe,
  aplicar,
}: {
  escopo: string;
  academia: number;
  filtros: Filtros;
  equipe: { usuarioId: number; nome: string }[];
  aplicar: (f: Filtros) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState(filtros);
  const [datasInvalidas, setDatasInvalidas] = useState({ dia: false, inicio: false, fim: false });
  const [versaoDatas, setVersaoDatas] = useState(0);
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [buscar, setBuscar] = useState(false);
  const alunos = useBuscaAlunos(escopo, academia, termo);
  const quantidade = quantidadeFiltrosAvancados(filtros);
  function alterar<K extends keyof Filtros>(campo: K, valor: Filtros[K]) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }
  function limpar() {
    setDatasInvalidas({ dia: false, inicio: false, fim: false });
    setVersaoDatas((versao) => versao + 1);
    const novo = limparFiltrosConversa();
    setForm(novo);
    setBusca('');
    setTermo('');
    setBuscar(false);
    aplicar(novo);
  }
  const invalido = !!(form.inicio && form.fim && form.inicio > form.fim);
  return (
    <Stack spacing={1.5}>
      <TextField
        select
        fullWidth
        size="small"
        label="Estado"
        value={filtros.estado}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        onChange={(e) => {
          const estado = e.target.value as '' | Conversa['estado'];
          alterar('estado', estado);
          aplicar({ ...filtros, estado });
        }}
      >
        <MenuItem value="">Todos</MenuItem>
        <MenuItem value="aberta">Abertas</MenuItem>
        <MenuItem value="encerrada">Encerradas</MenuItem>
      </TextField>
      <Stack direction="row" sx={{ gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Button
          size="small"
          color="inherit"
          variant="outlined"
          onClick={() => setAberto((v) => !v)}
          aria-expanded={aberto}
          aria-controls="filtros-atendimento"
          startIcon={<Iconify icon="solar:tuning-2-bold-duotone" width={18} />}
        >
          {aberto ? 'Ocultar filtros' : 'Filtrar conversas'}
          {quantidade ? ' (' + quantidade + ')' : ''}
        </Button>
        {(quantidade > 0 || !!filtros.estado || filtros.minhas) && (
          <Button size="small" onClick={limpar}>
            Limpar filtros
          </Button>
        )}
      </Stack>
      <Collapse in={aberto} id="filtros-atendimento">
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Stack
            component="form"
            spacing={1}
            onSubmit={(e) => {
              e.preventDefault();
              setTermo(busca.trim());
              setBuscar(true);
            }}
          >
            <TextField
              fullWidth
              size="small"
              label="Buscar aluno pelo nome"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
            <Button type="submit" size="small" disabled={busca.trim().length < 2}>
              Buscar
            </Button>
          </Stack>
          {buscar && alunos.isLoading && <Typography>Buscando alunos...</Typography>}
          {buscar && alunos.error && (
            <Alert
              severity="error"
              action={<Button onClick={() => void alunos.mutate()}>Tentar</Button>}
            >
              Não foi possível buscar alunos.
            </Alert>
          )}
          {buscar && termo && alunos.data && (
            <Stack spacing={0.5}>
              {!alunos.data.items.length && <Typography>Nenhum aluno encontrado.</Typography>}
              {alunos.data.items.map((a) => (
                <Button
                  key={a.id}
                  sx={{ justifyContent: 'flex-start' }}
                  onClick={() => {
                    const novo = { ...form, estado: filtros.estado, aluno: String(a.id) };
                    setForm(novo);
                    aplicar(novo);
                    setBuscar(false);
                  }}
                >
                  {a.nome}
                </Button>
              ))}
            </Stack>
          )}
          {form.aluno && (
            <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography>Aluno selecionado #{form.aluno}</Typography>
              <Button
                onClick={() => {
                  alterar('aluno', '');
                  setBusca('');
                  setTermo('');
                }}
              >
                Remover aluno
              </Button>
            </Stack>
          )}
          <TextField
            select
            size="small"
            label="Responsável"
            value={form.responsavel}
            onChange={(e) => alterar('responsavel', e.target.value)}
          >
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="fila">Na fila</MenuItem>
            {equipe.map((a) => (
              <MenuItem key={a.usuarioId} value={String(a.usuarioId)}>
                {a.nome}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Canal"
            value={form.canal}
            onChange={(e) => alterar('canal', e.target.value as Filtros['canal'])}
          >
            <MenuItem value="">Todos</MenuItem>
            <MenuItem value="evolution">WhatsApp Evolution</MenuItem>
            <MenuItem value="oficial">WhatsApp Cloud API oficial</MenuItem>
          </TextField>
          <TextField
            size="small"
            label="Buscar no resumo"
            value={form.resumo}
            onChange={(e) => alterar('resumo', e.target.value)}
          />
          <CampoData
            size="small"
            label="Dia da última mensagem"
            key={versaoDatas}
            onInvalido={(dia) => setDatasInvalidas((anterior) => ({ ...anterior, dia }))}
            value={form.dia}
            onChange={(valor) => alterar('dia', valor)}
          />
          <Stack direction="row" spacing={1}>
            {(['inicio', 'fim'] as const).map((c) => (
              <CampoData
                tipo="hora"
                key={c + versaoDatas}
                onInvalido={(falha) =>
                  setDatasInvalidas((anterior) => ({ ...anterior, [c]: falha }))
                }
                size="small"
                label={c === 'inicio' ? 'De' : 'Até'}
                value={form[c]}
                onChange={(valor) => alterar(c, valor)}
              />
            ))}
          </Stack>
          {invalido && (
            <Alert severity="warning">O horário final deve ser posterior ao inicial.</Alert>
          )}
          <Button
            variant="contained"
            disabled={invalido || Object.values(datasInvalidas).some(Boolean)}
            onClick={() => {
              const novo = { ...form, estado: filtros.estado };
              setForm(novo);
              aplicar(novo);
              setAberto(false);
            }}
          >
            Aplicar filtros
          </Button>
        </Stack>
      </Collapse>
    </Stack>
  );
}
