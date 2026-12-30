'use client';

import useSWR from 'swr';
import { useRef } from 'react';

import { Avatar, type AvatarProps } from '@mui/material';

import { buscarMidia } from 'src/lib/arquivos';

import { useAuthContext } from 'src/auth/hooks';

import { academiaDoVinculo } from 'src/types/vinculo';

export function useFotoCadastro(fotoId?: number) {
  const { selection, account, membership } = useAuthContext();
  const academia = academiaDoVinculo(selection, account, membership);
  const { data, error, mutate } = useSWR(
    academia && account && selection && fotoId
      ? ['foto-cadastro', account.id, academia, selection.role, fotoId]
      : null,
    () => buscarMidia(Number(academia), fotoId!),
    { refreshInterval: 4 * 60 * 1000 }
  );
  return { url: data, error, renovar: mutate };
}

export function AvatarCadastro({
  fotoId,
  nome,
  src,
  ...props
}: AvatarProps & { fotoId?: number; nome: string }) {
  const foto = useFotoCadastro(fotoId);
  const tentativa = useRef<{ id?: number; feita: boolean }>({ feita: false });
  return (
    <Avatar
      {...props}
      alt={nome}
      src={fotoId ? foto.url : src}
      slotProps={{
        img: {
          onError: () => {
            if (!fotoId) return;
            if (tentativa.current.id !== fotoId) tentativa.current = { id: fotoId, feita: false };
            if (!tentativa.current.feita) {
              tentativa.current.feita = true;
              void foto.renovar();
            }
          },
        },
      }}
    >
      {nome.trim().charAt(0).toUpperCase()}
    </Avatar>
  );
}
