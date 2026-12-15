import type { SupportedFramework, SupportedValidator } from "@wthek/mcp";
import { FRAMEWORK_LABELS, VALIDATOR_LABELS } from "../constants";

/**
 * Describes a framework and optional validator for people, e.g. "Fastify + Zod".
 *
 * @param {SupportedFramework} framework - The framework.
 * @param {SupportedValidator} [validator] - The validator, if any.
 * @returns {string} The description.
 */
export const describeTarget = (
  framework: SupportedFramework,
  validator?: SupportedValidator,
): string =>
  validator
    ? `${FRAMEWORK_LABELS[framework]} + ${VALIDATOR_LABELS[validator]}`
    : FRAMEWORK_LABELS[framework];

/**
 * Joins items as an English list: "a", "a and b", "a, b and c".
 *
 * @param {string[]} items - The items.
 * @returns {string} The list.
 */
export const joinList = (items: string[]): string =>
  items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
