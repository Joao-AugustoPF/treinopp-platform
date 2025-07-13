import useSWR from 'swr';

import { JWT_STORAGE_KEY } from 'src/auth/context/jwt';
import { fetcher } from 'src/lib/axios';

interface UseListPlansProps {
  limit?: number;
  search?: string;
  tenantId?: string;
}

export function useListPlans(params: UseListPlansProps = {}) {
  const { limit = 10, search = '', tenantId = '' } = params;

  const { data, isLoading, isValidating, error, mutate } = useSWR(
    [`/api/plans`, { params: { limit, search, tenantId } }],
    fetcher,
    { keepPreviousData: true }
  );

  return {
    plans: data?.plans ?? [],
    total: data?.total ?? 0,
    error,
    isLoading,
    mutate,
  };
}
