import { api } from './api';
import { friendlyErrorMessage } from './apiError';

export interface Promotion {
  id: string;
  title: string;
  description: string;
  ctaText: string;
  type: string;
  bgColor: string;
}

interface ApiSuccessBody<T> {
  success: true;
  data: T;
  message?: string;
}

export class PromotionsApiError extends Error {}

export async function getPromotions(): Promise<Promotion[]> {
  try {
    const response = await api.get<ApiSuccessBody<Promotion[]>>('/api/mobile/promotions');
    return response.data.data;
  } catch (err) {
    throw new PromotionsApiError(friendlyErrorMessage(err));
  }
}
