'use client';

import type { ButtonProps } from '@mui/material/Button';

import Button from '@mui/material/Button';

export function SignOutButton({ onClose, ...props }: ButtonProps & { onClose?: () => void }) {
  return (
    <form
      action="/api/auth/logout/"
      method="post"
      onSubmit={() => {
        try {
          window.sessionStorage.removeItem('treinopp:selecao');
        } catch {
          // O encerramento da sessão continua mesmo sem armazenamento local.
        }
        onClose?.();
      }}
    >
      <Button fullWidth variant="soft" size="large" color="error" type="submit" {...props}>
        Sair
      </Button>
    </form>
  );
}
