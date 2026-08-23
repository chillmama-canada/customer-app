import { useQuery } from '@tanstack/react-query';
import { getRecommendedHelpers } from '../services/helpersApi';

export function useRecommendedHelpers() {
  return useQuery({
    queryKey: ['recommended-helpers'],
    queryFn: () => getRecommendedHelpers(),
  });
}
