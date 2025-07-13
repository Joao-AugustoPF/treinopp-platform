import { create } from 'zustand';

import type { IEquipamento } from '../types';

interface EquipamentoListViewStore {
  currentEquipamento: IEquipamento | null;
  equipamentoToDelete: IEquipamento | null;
  setCurrentEquipamento: (equipamento: IEquipamento | null) => void;
  setEquipamentoToDelete: (equipamento: IEquipamento | null) => void;
}

export const useEquipamentoListViewStore = create<EquipamentoListViewStore>((set) => ({
  currentEquipamento: null,
  equipamentoToDelete: null,
  setCurrentEquipamento: (equipamento) => set({ currentEquipamento: equipamento }),
  setEquipamentoToDelete: (equipamento) => set({ equipamentoToDelete: equipamento }),
}));
