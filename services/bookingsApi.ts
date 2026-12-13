import { api } from './api';
import { friendlyErrorMessage } from './apiError';

export interface Category {
  id: string;
  name: string;
  slug: string;
  iconUrl: string | null;
}

export interface UpcomingBooking {
  id: string;
  helperName: string;
  helperPhotoUrl: string | null;
  serviceTitle: string;
  scheduledAt: string;
  address: string | null;
  amountCad: number;
  status: string;
}

export interface SlotsResult {
  serviceId: string;
  serviceTitle: string;
  helperId: string;
  helperName: string;
  durationMinutes: number;
  slots: string[];
  offset: number;
  hasMore: boolean;
}

export interface CreateBookingPayload {
  serviceId: string;
  scheduledAt: string;
}

export interface CreatedBooking {
  id: string;
  helperName: string;
  serviceTitle: string;
  scheduledAt: string;
  endsAt: string | null;
  amountCad: number;
  status: string;
}

interface ApiSuccessBody<T> {
  success: true;
  data: T;
  message?: string;
}

export class BookingsApiError extends Error {}

async function get<T>(path: string): Promise<T> {
  try {
    const response = await api.get<ApiSuccessBody<T>>(path);
    return response.data.data;
  } catch (err) {
    throw new BookingsApiError(friendlyErrorMessage(err));
  }
}

async function post<T>(path: string, payload: unknown): Promise<T> {
  try {
    const response = await api.post<ApiSuccessBody<T>>(path, payload);
    return response.data.data;
  } catch (err) {
    throw new BookingsApiError(friendlyErrorMessage(err));
  }
}

export function getCategories(): Promise<Category[]> {
  return get<Category[]>('/api/mobile/categories');
}

export function getUpcomingBookings(): Promise<UpcomingBooking[]> {
  return get<UpcomingBooking[]>('/api/mobile/bookings/upcoming');
}

export function getSlots(serviceId: string, offset = 0): Promise<SlotsResult> {
  return get<SlotsResult>(`/api/mobile/bookings/slots?serviceId=${serviceId}&offset=${offset}`);
}

export function createBooking(payload: CreateBookingPayload): Promise<CreatedBooking> {
  return post<CreatedBooking>('/api/mobile/bookings', payload);
}
