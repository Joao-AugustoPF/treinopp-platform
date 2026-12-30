import { create } from 'zustand';

import type { PlanoGrade } from '../types/plan';

type PlanListViewStore = {
  currentPlan: PlanoGrade | null;
  setCurrentPlan: (plan: PlanoGrade | null) => void;
  planToDelete: PlanoGrade | null;
  setPlanToDelete: (plan: PlanoGrade | null) => void;
};

export const usePlanListViewStore = create<PlanListViewStore>((set) => ({
  currentPlan: null,
  setCurrentPlan: (plan) => set({ currentPlan: plan }),
  planToDelete: null,
  setPlanToDelete: (plan) => set({ planToDelete: plan }),
}));
