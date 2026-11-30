import type { CurrencyConfig } from '../types';

export const DEFAULT_CURRENCIES: CurrencyConfig[] = [
  { code: 'USD', name: 'US Dollar', symbol: '$', rate_to_usd: 1, is_active: true },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', rate_to_usd: 120, is_active: true },
  { code: 'EUR', name: 'Euro', symbol: '€', rate_to_usd: 0.92, is_active: true },
  { code: 'GBP', name: 'British Pound', symbol: '£', rate_to_usd: 0.79, is_active: true },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', rate_to_usd: 84, is_active: true },
];

let activeCurrency: CurrencyConfig = DEFAULT_CURRENCIES[0];

export function parseCurrenciesJson(raw?: string): CurrencyConfig[] {
  if (!raw) return DEFAULT_CURRENCIES;
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return DEFAULT_CURRENCIES;
    return parsed.filter(
      (c): c is CurrencyConfig =>
        Boolean(c && typeof c.code === 'string' && typeof c.symbol === 'string' && Number(c.rate_to_usd) > 0)
    );
  } catch {
    return DEFAULT_CURRENCIES;
  }
}

export function setActiveCurrencyConfig(currency: CurrencyConfig | undefined): void {
  if (currency && Number(currency.rate_to_usd) > 0) {
    activeCurrency = currency;
  }
}

export function getActiveCurrencyConfig(): CurrencyConfig {
  return activeCurrency;
}

export function formatCents(cents: number): string {
  const safe = Number.isFinite(cents) ? cents : 0;
  const converted = (safe / 100) * (activeCurrency.rate_to_usd || 1);
  if (activeCurrency.code === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(converted);
  }
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(converted);
  return `${activeCurrency.symbol}${formatted}`;
}

export function formatGatewayAmount(amount: number, symbol = '$', code = 'USD'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
  return `${symbol}${formatted} ${code}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function isSafeHttpUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    token?: string | null;
    body?: unknown;
  } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token && options.token !== '__cookie__') {
    headers['Authorization'] = `Bearer ${options.token}`;
  }

  const res = await fetch(path, {
    method: options.method || 'GET',
    headers,
    credentials: 'same-origin',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : {};

  if (!res.ok) {
    const msg =
      typeof data?.error === 'string'
        ? data.error
        : `Request failed with status ${res.status}`;
    throw new ApiError(msg, res.status);
  }

  return data as T;
}
