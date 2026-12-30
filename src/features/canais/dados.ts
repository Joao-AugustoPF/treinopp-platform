import { academyPath } from 'src/lib/treinopp';

export function canalPath(academia: string, recurso = '') {
  return academyPath(academia, '/whatsapp' + recurso);
}
export function chaveCanais(recurso: string, conta: string, academia: string, papel: string) {
  return ['canais', conta, academia, papel, recurso] as const;
}
