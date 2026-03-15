import Anthropic from "@anthropic-ai/sdk";
import { SYSTEM_PROMPT } from "../prompt/system.js";
import type { CheckEndpointInput, CheckEndpointOutput } from "../types/index.js";

const client = new Anthropic();

function formatInput(input: CheckEndpointInput): string {
  let prompt = `Analyze the following endpoint monitoring configuration:\n\n${JSON.stringify(input.endpoints, null, 2)}`;
  if (input.context) {
    prompt += `\n\nService context: ${input.context}`;
  }
  return prompt;
}

function parseOutput(raw: string): CheckEndpointOutput {
  const cleaned = raw.replace(/```json\s*/g, "").replace(/```\s*/g, "").trim();
  return JSON.parse(cleaned) as CheckEndpointOutput;
}

export async function handleCheckEndpoint(input: CheckEndpointInput): Promise<CheckEndpointOutput> {
  const msg = await client.messages.create({
    model: "claude-sonnet-4-20250514",
    max_tokens: 4096,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: formatInput(input) }],
  });

  const raw = msg.content[0].type === "text" ? msg.content[0].text : "";
  return parseOutput(raw);
}
