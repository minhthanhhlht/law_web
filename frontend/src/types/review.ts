export type RiskLevel = 'An toàn' | 'Cảnh báo' | 'Nguy hiểm';

export const RISK_LEVEL_LABELS: Record<RiskLevel, string> = {
  'An toàn': 'An toàn',
  'Cảnh báo': 'Cần lưu ý',
  'Nguy hiểm': 'Rủi ro cao',
};

export interface FindingLocation {
  text: string;
  page: number;
}

export interface ProposedEdit {
  van_ban_goc: string;
  van_ban_moi: string;
  ly_do: string;
}

export interface FindingItem {
  item_index: number;
  tieu_de: string;
  muc_do: RiskLevel;
  bo_phan: string;
  noi_dung_phan_tich: string;
  location: FindingLocation[];
  de_xuat_sua: ProposedEdit[];
}

export interface ExpiredLawNotice {
  id?: string;
  ref?: string;
  number: string;
  title: string;
  eff_status?: number;
  effective_from?: string | null;
}

export interface ContractPageText {
  page: number;
  text: string;
  html?: string;
}

export interface RagStep {
  number: string;
  title: string;
  article?: string;
  eff_status?: number;
}

export interface ReviewMessage {
  id?: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: string;
  model?: string;
  rag_log?: RagStep[];
  created_at?: string;
}

export interface ReviewSession {
  id: string;
  title: string;
  original_filename?: string;
  display_contract_url: string | null;
  summary: string;
  quality: 'basic' | 'advanced';
  focus_laws?: string[];
  het_hieu_luc: ExpiredLawNotice[];
  pages?: ContractPageText[];
  extracted_text?: string;
  share_id?: string | null;
  created_at?: string;
}

export interface HistoryItem {
  id: string;
  title: string;
  original_filename: string;
  quality: 'basic' | 'advanced';
  summary?: string;
  is_pinned?: boolean;
  created_at: string;
}
