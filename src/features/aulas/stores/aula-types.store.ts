import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface IAulaType {
  id: string;
  name: string;
  label: string;
  isDefault: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface AulaTypesStore {
  types: IAulaType[];
  addType: (type: Omit<IAulaType, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateType: (id: string, updates: Partial<IAulaType>) => void;
  deleteType: (id: string) => void;
  toggleTypeActive: (id: string) => void;
  getActiveTypes: () => IAulaType[];
  getDefaultTypes: () => IAulaType[];
  getCustomTypes: () => IAulaType[];
}

const defaultTypes: IAulaType[] = [
  {
    id: 'yoga',
    name: 'yoga',
    label: 'Yoga',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'funcional',
    name: 'funcional',
    label: 'Funcional',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'pilates',
    name: 'pilates',
    label: 'Pilates',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'spinning',
    name: 'spinning',
    label: 'Spinning',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'zumba',
    name: 'zumba',
    label: 'Zumba',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'hiit',
    name: 'hiit',
    label: 'HIIT',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'jump',
    name: 'jump',
    label: 'Jump',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'danca',
    name: 'danca',
    label: 'Dança',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'outro',
    name: 'outro',
    label: 'Outro',
    isDefault: true,
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export const useAulaTypesStore = create<AulaTypesStore>()(
  persist(
    (set, get) => ({
      types: defaultTypes,

      addType: (type) => {
        const newType: IAulaType = {
          ...type,
          id: `custom_${Date.now()}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        set((state) => ({
          types: [...state.types, newType],
        }));
      },

      updateType: (id, updates) => {
        set((state) => ({
          types: state.types.map((type) =>
            type.id === id ? { ...type, ...updates, updatedAt: new Date().toISOString() } : type
          ),
        }));
      },

      deleteType: (id) => {
        set((state) => ({
          types: state.types.filter((type) => type.id !== id),
        }));
      },

      toggleTypeActive: (id) => {
        set((state) => ({
          types: state.types.map((type) =>
            type.id === id
              ? { ...type, isActive: !type.isActive, updatedAt: new Date().toISOString() }
              : type
          ),
        }));
      },

      getActiveTypes: () => {
        return get().types.filter((type) => type.isActive);
      },

      getDefaultTypes: () => {
        return get().types.filter((type) => type.isDefault);
      },

      getCustomTypes: () => {
        return get().types.filter((type) => !type.isDefault);
      },
    }),
    {
      name: 'aula-types-storage',
    }
  )
);
