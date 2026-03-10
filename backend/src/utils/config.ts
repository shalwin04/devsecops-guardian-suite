/**
 * Configuration management
 */

import "dotenv/config";

interface Config {
  env: string;
  port: number;
  gitlab: {
    url: string;
    token: string;
  };
  llm: {
    provider: "anthropic" | "openai";
    apiKey: string;
    model?: string;
  };
  redis?: {
    url: string;
  };
}

function getRequiredEnv(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

function getOptionalEnv(key: string, defaultValue: string): string {
  return process.env[key] || defaultValue;
}

export const config: Config = {
  env: getOptionalEnv("NODE_ENV", "development"),
  port: parseInt(getOptionalEnv("PORT", "3000"), 10),
  gitlab: {
    url: getOptionalEnv("GITLAB_URL", "https://gitlab.com"),
    token: getOptionalEnv("GITLAB_TOKEN", ""),
  },
  llm: {
    provider: (getOptionalEnv("LLM_PROVIDER", "anthropic") as "anthropic" | "openai"),
    apiKey: getOptionalEnv("ANTHROPIC_API_KEY", "") || getOptionalEnv("OPENAI_API_KEY", ""),
    model: process.env.LLM_MODEL,
  },
  redis: process.env.REDIS_URL
    ? {
        url: process.env.REDIS_URL,
      }
    : undefined,
};

export function validateConfig(): void {
  const errors: string[] = [];

  if (!config.llm.apiKey) {
    errors.push("LLM API key is required (ANTHROPIC_API_KEY or OPENAI_API_KEY)");
  }

  if (errors.length > 0) {
    console.warn("Configuration warnings:");
    errors.forEach((e) => console.warn(`  - ${e}`));
  }
}
