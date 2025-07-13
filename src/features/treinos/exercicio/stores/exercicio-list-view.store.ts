import { create } from 'zustand';

import type { IExercise } from '../types';

interface ExercicioListViewStore {
  currentExercicio: IExercise | null;
  exercicioToDelete: IExercise | null;
  setCurrentExercicio: (exercicio: IExercise | null) => void;
  setExercicioToDelete: (exercicio: IExercise | null) => void;
}

export const useExercicioListViewStore = create<ExercicioListViewStore>((set) => ({
  currentExercicio: null,
  exercicioToDelete: null,
  setCurrentExercicio: (exercicio) => set({ currentExercicio: exercicio }),
  setExercicioToDelete: (exercicio) => set({ exercicioToDelete: exercicio }),
}));
