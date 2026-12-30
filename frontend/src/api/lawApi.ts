import { apiRequest } from './client';
import type { LawDocumentItem } from './adminApi';

export interface LawUnitItem {
  id: string;
  unit_index: number;
  article_no: string;
  clause_no: string;
  heading: string;
  content_text: string;
}

export interface LawDocumentDetail extends LawDocumentItem {
  signer?: string;
  issued_on?: string | null;
  html_content: string;
  units: LawUnitItem[];
}

export interface LawTrackingItem extends LawDocumentItem {
  issued_on?: string | null;
  replaces_numbers?: string[];
  amends_count?: number;
  incoming_amends_count?: number;
  total_relations?: number;
}

export interface LawTrackingFilters {
  types: Array<{ type: string; count: number }>;
  years: Array<{ year: number; count: number }>;
  total: number;
  affecting_total?: number;
}

export interface LawRelationItem {
  id: string;
  kind: 'replaces' | 'amends' | 'guides';
  whole: boolean;
  effective_from: string | null;
  target_id?: string;
  target_ref?: string;
  target_number?: string;
  target_title?: string;
  target_eff_status?: number;
  source_id?: string;
  source_ref?: string;
  source_number?: string;
  source_title?: string;
  source_eff_status?: number;
}

export interface LawFormItem {
  id: string;
  form_key: string;
  code: string;
  title: string;
  file_url: string;
}

export function getLawDetailApi(id: string): Promise<{ item: LawDocumentDetail }> {
  return apiRequest<{ item: LawDocumentDetail }>(`/api/law/${id}`);
}

export function searchLawTrackingApi(params: {
  q?: string;
  suggest?: boolean;
  type?: string;
  status?: string;
  year?: string;
  upcoming?: boolean;
  sort?: string;
  page?: number;
  page_size?: number;
}): Promise<{
  items: LawTrackingItem[];
  total?: number;
  page?: number;
  page_size?: number;
}> {
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  if (params.suggest) qs.set('suggest', 'true');
  if (params.type) qs.set('type', params.type);
  if (params.status) qs.set('status', params.status);
  if (params.year) qs.set('year', params.year);
  if (params.upcoming) qs.set('upcoming', 'true');
  if (params.sort) qs.set('sort', params.sort);
  if (params.page) qs.set('page', String(params.page));
  if (params.page_size) qs.set('page_size', String(params.page_size));
  return apiRequest(`/api/law-tracking/?${qs.toString()}`);
}

export function getLawHighlightsApi(): Promise<{
  newest_laws: LawTrackingItem[];
  most_amended: Array<LawTrackingItem & { amend_count?: number }>;
}> {
  return apiRequest('/api/law-tracking/highlights');
}

export function getLawFiltersApi(): Promise<LawTrackingFilters> {
  return apiRequest('/api/law-tracking/filters');
}

export function getLawRelationsApi(idOrSlug: string): Promise<{
  document: LawDocumentItem & { signer?: string; issued_on?: string | null };
  outgoing: LawRelationItem[];
  incoming: LawRelationItem[];
}> {
  return apiRequest(`/api/law-tracking/${encodeURIComponent(idOrSlug)}/relations`);
}

export function getLawHtmlApi(
  id: string
): Promise<{ html_content: string; units: LawUnitItem[] }> {
  return apiRequest(`/api/law-tracking/${encodeURIComponent(id)}/html`);
}

export function getLawConsolidatedApi(
  id: string
): Promise<{ consolidated_html: string }> {
  return apiRequest(`/api/law-tracking/${encodeURIComponent(id)}/consolidated`);
}

export function getLawFormsApi(id: string): Promise<{ items: LawFormItem[] }> {
  return apiRequest(`/api/law-tracking/${encodeURIComponent(id)}/forms`);
}
