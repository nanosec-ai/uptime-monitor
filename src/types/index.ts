export interface Endpoint {
  url: string;
  method?: string;
  expected_status?: number;
  timeout_ms?: number;
  check_interval_s?: number;
}

export interface CheckEndpointInput {
  endpoints: Endpoint[];
  context?: string;
}

export interface EndpointAnalysis {
  url: string;
  issues: string[];
  recommendations: string[];
  health_check_quality: "good" | "basic" | "insufficient" | "missing";
}

export interface RecommendedCheck {
  url: string;
  method: string;
  interval_s: number;
  timeout_ms: number;
  expected_status: number;
  rationale: string;
}

export interface CheckEndpointOutput {
  analysis: EndpointAnalysis[];
  monitoring_gaps: string[];
  recommended_checks: RecommendedCheck[];
  alerting_recommendations: string[];
  summary: string;
}
