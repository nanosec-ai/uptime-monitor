#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { handleCheckEndpoint } from "./tools/check-endpoint.js";

const endpointSchema = z.object({
  url: z.string().describe("Endpoint URL"),
  method: z.string().optional().describe('HTTP method: "GET" | "POST" | "HEAD"'),
  expected_status: z.number().optional().describe("Expected HTTP status code"),
  timeout_ms: z.number().optional().describe("Timeout in milliseconds"),
  check_interval_s: z.number().optional().describe("Check interval in seconds"),
});

const server = new McpServer({
  name: "uptime-monitor",
  version: "1.0.0",
}, {
  capabilities: { tools: {} },
});

server.registerTool(
  "check_endpoint",
  {
    title: "Check Endpoint",
    description: "Analyzes endpoint health configuration and monitoring strategy",
    inputSchema: {
      endpoints: z.array(endpointSchema).describe("List of endpoints to analyze"),
      context: z.string().optional().describe("What the service does"),
    },
  },
  async (input) => {
    try {
      const result = await handleCheckEndpoint(input);
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text" as const, text: JSON.stringify({ error: message }) }] };
    }
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("uptime-monitor MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
