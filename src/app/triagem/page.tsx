import { FichaIndividual } from 'src/features/treinos/ficha-individual';

export const metadata = {
  title: 'Ficha de treino · TreinOPP',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
} as const;

export default function Page() {
  return <FichaIndividual />;
}
