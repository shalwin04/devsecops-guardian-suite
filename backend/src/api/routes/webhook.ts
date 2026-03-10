/**
 * GitLab Webhook routes
 */

import { Hono } from "hono";
import type { WebhookPayload } from "../../types/index.js";
import { logger } from "../../utils/logger.js";

const webhookRouter = new Hono();

/**
 * POST /api/webhook/gitlab
 * Handle GitLab webhook events
 */
webhookRouter.post("/gitlab", async (c) => {
  const eventType = c.req.header("X-Gitlab-Event");
  const payload = await c.req.json<WebhookPayload>();

  logger.info("Received GitLab webhook", {
    eventType,
    objectKind: payload.object_kind,
    projectId: payload.project?.id,
  });

  // Handle different event types
  switch (payload.object_kind) {
    case "merge_request":
      await handleMergeRequestEvent(payload);
      break;
    case "pipeline":
      await handlePipelineEvent(payload);
      break;
    case "issue":
      await handleIssueEvent(payload);
      break;
    default:
      logger.info("Unhandled webhook event type", { objectKind: payload.object_kind });
  }

  return c.json({ received: true });
});

/**
 * Handle merge request events
 */
async function handleMergeRequestEvent(payload: WebhookPayload) {
  const action = payload.object_attributes?.action;
  const mrIid = payload.object_attributes?.iid;
  const projectId = payload.project?.id;

  logger.info("Processing merge request event", {
    action,
    mrIid,
    projectId,
  });

  // Trigger analysis on MR open or update
  if (action === "open" || action === "update") {
    // TODO: Fetch evidence from GitLab and trigger analysis
    logger.info("Would trigger analysis for MR", { mrIid, projectId });
  }
}

/**
 * Handle pipeline events
 */
async function handlePipelineEvent(payload: WebhookPayload) {
  const status = payload.pipeline?.status;
  const pipelineId = payload.pipeline?.id;
  const projectId = payload.project?.id;

  logger.info("Processing pipeline event", {
    status,
    pipelineId,
    projectId,
  });

  // Trigger analysis on pipeline completion
  if (status === "success" || status === "failed") {
    // TODO: Trigger analysis with pipeline artifacts
    logger.info("Would trigger analysis for pipeline", { pipelineId, projectId });
  }
}

/**
 * Handle issue events
 */
async function handleIssueEvent(payload: WebhookPayload) {
  const action = payload.object_attributes?.action;

  logger.info("Processing issue event", { action });

  // Planning module can analyze new issues
  if (action === "open") {
    // TODO: Trigger planning analysis
  }
}

export { webhookRouter };
