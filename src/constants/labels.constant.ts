import type { SupportedFramework, SupportedValidator } from "@wthek/mcp";

/**
 * Display names of the supported frameworks.
 * @constant
 */
export const FRAMEWORK_LABELS: Record<SupportedFramework, string> = {
  connect: "ConnectRPC",
  elysia: "Elysia",
  express: "Express",
  fastify: "Fastify",
  graphql: "GraphQL (Apollo Server)",
  "graphql-yoga": "GraphQL Yoga",
  hono: "Hono",
  koa: "Koa",
  mcp: "MCP server",
  "mcp-client": "MCP client",
  nestjs: "NestJS",
  nextjs: "Next.js",
  oak: "Oak",
  restify: "Restify",
  trpc: "tRPC",
  workers: "Cloudflare Workers",
};

/**
 * Display names of the supported validation libraries.
 * @constant
 */
export const VALIDATOR_LABELS: Record<SupportedValidator, string> = {
  typebox: "TypeBox",
  valibot: "Valibot",
  zod: "Zod",
};
