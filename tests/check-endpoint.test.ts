import { describe, it, expect, vi, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname2 = dirname(fileURLToPath(import.meta.url));

const { createMock } = vi.hoisted(() => {
  const createMock = vi.fn();
  return { createMock };
});

vi.mock("@anthropic-ai/sdk", () => {
  return {
    default: class Anthropic {
      messages = { create: createMock };
    },
  };
});

import { handleCheckEndpoint } from "../src/tools/check-endpoint.js";
import type { CheckEndpointOutput } from "../src/types/index.js";

function loadFixture(name: string): string {
  return readFileSync(join(__dirname2, "fixtures", name), "utf-8");
}

function mockResponse(output: CheckEndpointOutput) {
  createMock.mockResolvedValueOnce({
    content: [{ type: "text", text: JSON.stringify(output) }],
  });
}

describe("check_endpoint", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns good quality for comprehensive monitoring", async () => {
    const fixture = JSON.parse(loadFixture("good_monitoring.json"));
    const expected: CheckEndpointOutput = {
      analysis: [
        { url: "https://api.example.com/health", issues: [], recommendations: ["Consider adding response body validation"], health_check_quality: "good" },
        { url: "https://api.example.com/health/deep", issues: [], recommendations: [], health_check_quality: "good" },
        { url: "https://api.example.com/api/v1/status", issues: [], recommendations: [], health_check_quality: "good" },
        { url: "https://cdn.example.com/assets/main.js", issues: [], recommendations: [], health_check_quality: "good" },
      ],
      monitoring_gaps: ["No SSL certificate expiry monitoring", "No multi-region checks for global e-commerce"],
      recommended_checks: [],
      alerting_recommendations: ["Use consecutive-failure alerting (3 failures) to reduce false positives"],
      summary: "Good monitoring coverage with appropriate timeouts and intervals. Minor gaps in SSL and multi-region monitoring.",
    };
    mockResponse(expected);

    const result = await handleCheckEndpoint({ endpoints: fixture.endpoints, context: fixture.context });

    expect(result.analysis.every((a) => a.health_check_quality === "good")).toBe(true);
  });

  it("flags basic monitoring as insufficient", async () => {
    const fixture = JSON.parse(loadFixture("basic_monitoring.json"));
    const expected: CheckEndpointOutput = {
      analysis: [
        { url: "https://example.com/", issues: ["No timeout configured", "No check interval configured", "Only checking root URL status code"], recommendations: ["Add timeout (5000ms recommended)", "Set check interval (30s for customer-facing)", "Add deep health check endpoint", "Add response body validation"], health_check_quality: "insufficient" },
      ],
      monitoring_gaps: ["No API endpoint monitoring", "No health check endpoint", "No SSL monitoring", "No DNS monitoring"],
      recommended_checks: [
        { url: "https://example.com/health", method: "GET", interval_s: 30, timeout_ms: 5000, expected_status: 200, rationale: "Application-level health check" },
        { url: "https://example.com/api/health/deep", method: "GET", interval_s: 60, timeout_ms: 10000, expected_status: 200, rationale: "Deep health check including dependencies" },
      ],
      alerting_recommendations: ["Configure PagerDuty/OpsGenie integration", "Use 3-consecutive-failure threshold"],
      summary: "Minimal monitoring: single root URL check with no timeout or interval. Needs significant expansion for customer-facing application.",
    };
    mockResponse(expected);

    const result = await handleCheckEndpoint({ endpoints: fixture.endpoints, context: fixture.context });

    expect(result.analysis[0].health_check_quality).toBe("insufficient");
    expect(result.recommended_checks.length).toBeGreaterThan(0);
  });

  it("recommends full monitoring setup when none exists", async () => {
    const fixture = JSON.parse(loadFixture("no_monitoring.json"));
    const expected: CheckEndpointOutput = {
      analysis: [],
      monitoring_gaps: ["No monitoring configured at all for a production API handling 10k req/min"],
      recommended_checks: [
        { url: "https://api.example.com/health", method: "GET", interval_s: 15, timeout_ms: 5000, expected_status: 200, rationale: "Primary health check for high-traffic API" },
        { url: "https://api.example.com/health/deep", method: "GET", interval_s: 60, timeout_ms: 15000, expected_status: 200, rationale: "Deep check including database and cache dependencies" },
      ],
      alerting_recommendations: ["Set up PagerDuty with 24/7 on-call rotation", "Critical: alert on 2 consecutive failures", "Warning: alert on elevated response times (>2s p95)"],
      summary: "No monitoring configured for a production API serving 10k req/min. This is a critical gap requiring immediate attention.",
    };
    mockResponse(expected);

    const result = await handleCheckEndpoint({ endpoints: fixture.endpoints, context: fixture.context });

    expect(result.monitoring_gaps.length).toBeGreaterThan(0);
    expect(result.recommended_checks.length).toBeGreaterThan(0);
  });

  it("warns about over-aggressive monitoring configuration", async () => {
    const fixture = JSON.parse(loadFixture("over_aggressive.json"));
    const expected: CheckEndpointOutput = {
      analysis: [
        { url: "https://api.example.com/health", issues: ["1-second check interval is excessively aggressive", "500ms timeout may cause false positives under normal load"], recommendations: ["Increase interval to 15-30 seconds", "Increase timeout to 5000ms"], health_check_quality: "basic" },
        { url: "https://api.example.com/api/v1/data", issues: ["200ms timeout is unrealistically short for a POST endpoint", "2-second interval generates excessive load", "POST for health checks may have side effects"], recommendations: ["Use GET for health checks", "Increase timeout to 5000ms minimum", "Increase interval to 30-60 seconds"], health_check_quality: "insufficient" },
      ],
      monitoring_gaps: [],
      recommended_checks: [],
      alerting_recommendations: ["Use consecutive-failure alerting to prevent false positive pages from aggressive timeouts"],
      summary: "Monitoring configuration is too aggressive: very short timeouts and intervals will cause false positives and unnecessary load on the service.",
    };
    mockResponse(expected);

    const result = await handleCheckEndpoint({ endpoints: fixture.endpoints, context: fixture.context });

    expect(result.analysis.some((a) => a.issues.length > 0)).toBe(true);
  });

  it("validates output schema structure", async () => {
    const expected: CheckEndpointOutput = {
      analysis: [{ url: "https://test.com", issues: [], recommendations: ["Add timeout"], health_check_quality: "basic" }],
      monitoring_gaps: ["No deep check"],
      recommended_checks: [{ url: "https://test.com/health", method: "GET", interval_s: 30, timeout_ms: 5000, expected_status: 200, rationale: "Health check" }],
      alerting_recommendations: ["Set up alerts"],
      summary: "Test.",
    };
    mockResponse(expected);

    const result = await handleCheckEndpoint({ endpoints: [{ url: "https://test.com" }] });

    expect(result).toHaveProperty("analysis");
    expect(result).toHaveProperty("monitoring_gaps");
    expect(result).toHaveProperty("recommended_checks");
    expect(result).toHaveProperty("alerting_recommendations");
    expect(result).toHaveProperty("summary");
    expect(Array.isArray(result.analysis)).toBe(true);
    expect(Array.isArray(result.monitoring_gaps)).toBe(true);
    expect(Array.isArray(result.recommended_checks)).toBe(true);

    for (const item of result.analysis) {
      expect(item).toHaveProperty("url");
      expect(item).toHaveProperty("issues");
      expect(item).toHaveProperty("recommendations");
      expect(item).toHaveProperty("health_check_quality");
      expect(["good", "basic", "insufficient", "missing"]).toContain(item.health_check_quality);
    }
  });
});
