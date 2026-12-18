import { apiClient } from '@api/client';
import { API_ENDPOINTS } from '@constants/config';
import type { GuideArticle, GuideIndexPayload } from '@types/healthGuide.types';

interface Envelope<T> {
  status: string;
  data: T;
}

export interface CareKnowledgeItem {
  id: number;
  category: string;
  topic: string;
  title_fa: string;
  short_summary_fa: string;
  body_fa: string;
  source_name: string;
  source_url: string;
  evidence_level: string;
  disclaimer_fa: string;
}

export const healthGuideService = {
  getIndex: () => apiClient.get<Envelope<GuideIndexPayload>>(API_ENDPOINTS.HEALTH_GUIDE),
  getArticle: (slug: string) =>
    apiClient.get<Envelope<GuideArticle>>(`${API_ENDPOINTS.HEALTH_GUIDE}${encodeURIComponent(slug)}/`),
  getMethods: () => apiClient.get<Envelope<GuideArticle>>(API_ENDPOINTS.HEALTH_GUIDE_METHODS),
  getCareKnowledge: () =>
    apiClient.get<{ items: CareKnowledgeItem[] }>(API_ENDPOINTS.KNOWLEDGE_CARE),
};
