/**
 * Simple LLM Connection Test
 * Run with: npx tsx src/test-llm.ts
 */

import "dotenv/config";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { HumanMessage } from "@langchain/core/messages";

async function testLLM() {
  console.log("=".repeat(60));
  console.log("LLM Connection Test");
  console.log("=".repeat(60));
  console.log();

  // Check environment variables
  console.log("Environment Configuration:");
  console.log(`  LLM_PROVIDER: ${process.env.LLM_PROVIDER || "(not set)"}`);
  console.log(`  LLM_MODEL: ${process.env.LLM_MODEL || "(not set)"}`);
  console.log(`  GOOGLE_API_KEY: ${process.env.GOOGLE_API_KEY ? "***" + process.env.GOOGLE_API_KEY.slice(-4) : "(not set)"}`);
  console.log();

  if (!process.env.GOOGLE_API_KEY) {
    console.error("ERROR: GOOGLE_API_KEY is not set in .env file");
    return;
  }

  console.log("Testing Google Gemini connection...");
  console.log();

  try {
    const llm = new ChatGoogleGenerativeAI({
      model: process.env.LLM_MODEL || "gemini-1.5-pro",
      apiKey: process.env.GOOGLE_API_KEY,
      temperature: 0.1,
    });

    console.log("Sending test message...");
    const response = await llm.invoke([
      new HumanMessage("Say 'Hello, Guardian Suite!' in exactly those words.")
    ]);

    console.log();
    console.log("SUCCESS! LLM Response:");
    console.log("-".repeat(40));
    console.log(response.content);
    console.log("-".repeat(40));
    console.log();
    console.log("LLM connection is working correctly.");

  } catch (error) {
    console.log();
    console.error("FAILED! Error details:");
    console.error("-".repeat(40));
    if (error instanceof Error) {
      console.error(`Error Type: ${error.constructor.name}`);
      console.error(`Message: ${error.message}`);
      if (error.stack) {
        console.error();
        console.error("Stack trace:");
        console.error(error.stack);
      }
    } else {
      console.error(error);
    }
    console.error("-".repeat(40));
    console.log();
    console.log("Possible causes:");
    console.log("  1. Invalid API key");
    console.log("  2. API rate limit exceeded");
    console.log("  3. Network connectivity issues");
    console.log("  4. Model name incorrect (try 'gemini-pro' instead of 'gemini-1.5-pro')");
    console.log("  5. API not enabled in Google Cloud Console");
  }

  console.log();
  console.log("=".repeat(60));
}

testLLM().catch(console.error);
