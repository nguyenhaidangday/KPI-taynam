import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatKPI(value: number) {
  return value.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
}
