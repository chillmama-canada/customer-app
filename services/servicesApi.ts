import { api } from './api';
import { friendlyErrorMessage } from './apiError';

export interface MostBookedService {
  serviceId: string;
  title: string;
  photoUrl: string | null;
  categoryName: string;
  categoryId: string;
  orderCount: number;
}

interface ApiSuccessBody<T> {
  success: true;
  data: T;
  message?: string;
}

export class ServicesApiError extends Error {}

// Platform-wide popularity ranking, not personalized — see the route's own
// comment on the webapp side.
export async function getMostBookedServices(): Promise<MostBookedService[]> {
  try {
    const response = await api.get<ApiSuccessBody<MostBookedService[]>>('/api/mobile/services/most-booked');
    return response.data.data;
  } catch (err) {
    throw new ServicesApiError(friendlyErrorMessage(err));
  }
}
