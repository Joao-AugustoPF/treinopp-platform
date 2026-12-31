'use client';

import type { Api } from 'src/lib/treinopp';

import { useState } from 'react';

import Stack from '@mui/material/Stack';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useTheme } from '@mui/material/styles';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import useMediaQuery from '@mui/material/useMediaQuery';

import { request, errorMessage } from 'src/lib/treinopp';
import { CampoFuso } from 'src/features/academias/campo-fuso';
import { criarEspaco } from 'src/features/academias/criacao-espaco';

import { useAuthContext } from 'src/auth/hooks';
import { invitationRequest } from 'src/auth/session';

import { WorkspaceRelease } from './workspace-release';

export type MembershipAction = 'create' | 'invite';

export function MembershipDialog({
  action,
  onClose,
}: {
  action: MembershipAction | null;
  onClose: () => void;
}) {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const { account, checkUserSession, finishMembershipChange } = useAuthContext();
  const [name, setName] = useState('');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [choice, setChoice] = useState<'academia' | 'personal'>();
  const allowed = account?.liberacoes ?? [];
  const spaceType = choice ?? allowed[0];
  const waiting = action === 'create' && !allowed.includes(spaceType);
  const [email, setEmail] = useState('');
  const [kind, setKind] = useState<'aluno' | 'equipe'>('aluno');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function close() {
    if (submitting) return;
    setName('');
    setTimezone('America/Sao_Paulo');
    setChoice(undefined);
    setEmail('');
    setKind('aluno');
    setToken('');
    setError('');
    onClose();
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !action || waiting) return;
    setError('');
    setSubmitting(true);
    try {
      if (action === 'create') {
        const body = criarEspaco(name, timezone, spaceType, email);
        const academy = await request<Api['Academia']>('/academias', { method: 'POST', body });
        finishMembershipChange(academy.id);
      } else {
        const invitation = invitationRequest(kind, token);
        await request<void>(invitation.path, {
          method: 'POST',
          body: invitation.body,
        });
        finishMembershipChange();
      }
    } catch (cause) {
      setError(errorMessage(cause));
      if (action === 'create') await checkUserSession();
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={!!action} onClose={close} fullScreen={fullScreen} fullWidth maxWidth="sm">
      <Stack
        component="form"
        onSubmit={submit}
        sx={{ minHeight: 0, height: fullScreen ? '100%' : 'auto' }}
      >
        <DialogTitle>
          {waiting
            ? 'Liberar novo espaço'
            : action === 'create'
              ? 'Criar espaço'
              : 'Aceitar convite'}
        </DialogTitle>
        <DialogContent dividers sx={{ flex: 1 }}>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}
            {waiting ? (
              <WorkspaceRelease />
            ) : action === 'create' ? (
              <>
                <TextField
                  select
                  fullWidth
                  label="Tipo de espaço"
                  disabled={allowed.length === 1 || submitting}
                  value={spaceType}
                  onChange={(e) =>
                    setChoice(e.target.value === 'personal' ? 'personal' : 'academia')
                  }
                >
                  {allowed.includes('academia') && <MenuItem value="academia">Academia</MenuItem>}
                  {allowed.includes('personal') && (
                    <MenuItem value="personal">Personal trainer</MenuItem>
                  )}
                </TextField>
                {spaceType === 'personal' && (
                  <TextField
                    required
                    type="email"
                    fullWidth
                    label="E-mail profissional"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    helperText="Você será o treinador responsável."
                  />
                )}
                <TextField
                  required
                  fullWidth
                  label={spaceType === 'personal' ? 'Nome do personal' : 'Nome da academia'}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <CampoFuso value={timezone} onChange={setTimezone} disabled={submitting} />
              </>
            ) : (
              <>
                <TextField
                  select
                  fullWidth
                  label="Tipo de convite"
                  value={kind}
                  onChange={(e) => setKind(e.target.value === 'equipe' ? 'equipe' : 'aluno')}
                >
                  <MenuItem value="aluno">Aluno</MenuItem>
                  <MenuItem value="equipe">Equipe</MenuItem>
                </TextField>
                <TextField
                  required
                  fullWidth
                  label="Código do convite"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  autoComplete="off"
                />
              </>
            )}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2, flexWrap: 'wrap', gap: 1 }}>
          <Button onClick={close} disabled={submitting}>
            Cancelar
          </Button>
          {!waiting && (
            <Button type="submit" variant="contained" disabled={submitting}>
              {submitting ? 'Aguarde...' : action === 'create' ? 'Criar espaço' : 'Aceitar convite'}
            </Button>
          )}
        </DialogActions>
      </Stack>
    </Dialog>
  );
}
