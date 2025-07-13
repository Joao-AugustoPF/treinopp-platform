import { Metadata } from 'next';
import { CONFIG } from 'src/global-config';

export const metadata: Metadata = {
  title: `Planos`,
};

export default function PlansLayout({ children }: { children: React.ReactNode }) {
  return children;
}
