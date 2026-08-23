import type { AxiosError } from 'axios';
import { api } from './api';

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

interface ApiErrorBody {
  success: false;
  error: string;
}

export class ServicesApiError extends Error {}

const FALLBACK_ERROR_MESSAGE = 'Something went wrong. Please try again.';

// Platform-wide popularity ranking, not personalized — see the route's own
// comment on the webapp side.
export async function getMostBookedServices(): Promise<MostBookedService[]> {
  try {
    const response = await api.get<ApiSuccessBody<MostBookedService[]>>('/api/mobile/services/most-booked');
    return response.data.data;
  } catch (err) {
    const axiosError = err as AxiosError<ApiErrorBody>;
    throw new ServicesApiError(axiosError.response?.data?.error ?? FALLBACK_ERROR_MESSAGE);
  }
}
