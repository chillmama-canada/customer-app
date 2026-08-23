import { useQuery } from '@tanstack/react-query';
import { getMostBookedServices } from '../services/servicesApi';

export function useMostBookedServices() {
  return useQuery({
    queryKey: ['most-booked-services'],
    queryFn: getMostBookedServices,
  });
}
