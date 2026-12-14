import type { IFrameworkRecipeResult } from "@wthek/mcp";
import { RULES_BLOCK_END, RULES_BLOCK_START } from "../constants";
import { describeTarget } from "./labels.core";

/**
 * What the rules may point the agent to.
 * @interface
 */
export interface IRulesContext {
  /** Whether the wthek MCP server is configured for the project's editors. */
  mcp?: boolean;
  /** The generated setup file, relative to the project, if one is written. */
  recipeFile?: string;
  /** The installed skill folder, relative to the project, if it is installed. */
  skillDir?: string;
}

/**
 * Renders the managed WTHek block for `.cursorrules`, specific to the recipe's framework
 * and validator.
 *
 * @param {IFrameworkRecipeResult} recipe - The recipe the project uses.
 * @param {IRulesContext} [context] - Files the rules can refer to.
 * @returns {string} The block, including its start and end marker lines.
 *
 * @example
 * ```typescript
 * import { getFrameworkRecipe } from "@wthek/mcp";
 * import { renderRulesBlock } from "@wthek/cli";
 *
 * renderRulesBlock(getFrameworkRecipe("express"));
 * ```
 */
export const renderRulesBlock = (
  recipe: IFrameworkRecipeResult,
  context: IRulesContext = {},
): string => {
  const [primary, ...rest] = recipe.packages;
  const validatorPackages = rest.filter((pkg) => pkg.indexOf("@wthek/") === 0);
  const lines = [
    RULES_BLOCK_START,
    `### WTHek Error Handling Rules (${describeTarget(recipe.framework, recipe.validator)})`,
    "- Throw named `http-error-kit` classes (`BadRequestError`, `NotFoundError`, `UnauthorizedError`, ...) instead of setting status codes by hand (e.g. `res.status(500).json(...)`) or throwing a plain `Error` from handlers.",
    `- Errors are handled centrally by \`${primary}\`; do not add a second error handler.${
      context.recipeFile
        ? ` The verified setup is in \`${context.recipeFile}\`.`
        : ""
    }`,
  ];
  if (validatorPackages.length > 0) {
    lines.push(
      `- Convert validation errors with ${validatorPackages
        .map((pkg) => `\`${pkg}\``)
        .join(" and ")} instead of formatting them by hand.`,
    );
  }
  if (context.mcp) {
    lines.push(
      "- Use the `wthek` MCP server: `recommend_http_status` to pick a status code, `get_framework_recipe` for setup code, `audit_error_handling` to check handlers before finishing.",
    );
  }
  if (context.skillDir) {
    lines.push(`- For full guidance, read \`${context.skillDir}/SKILL.md\`.`);
  }
  lines.push(RULES_BLOCK_END);
  return lines.join("\n");
};

/**
 * Inserts the managed block into existing rules text, replacing an earlier block if there
 * is one and leaving everything else untouched.
 *
 * @param {string | undefined} existing - Current file contents, or undefined if there is no file.
 * @param {string} block - The block from {@link renderRulesBlock}.
 * @returns {string} The new file contents.
 */
export const upsertRulesBlock = (
  existing: string | undefined,
  block: string,
): string => {
  if (!existing || existing.trim() === "") {
    return `${block}\n`;
  }
  const lines = existing.split(/\r?\n/);
  const start = lines.findIndex((line) => line.indexOf("# >>> wthek") === 0);
  const end = lines.findIndex(
    (line, index) => index > start && line.trim() === RULES_BLOCK_END,
  );
  if (start !== -1 && end !== -1) {
    return [...lines.slice(0, start), block, ...lines.slice(end + 1)].join(
      "\n",
    );
  }
  const separator = existing.endsWith("\n") ? "\n" : "\n\n";
  return `${existing}${separator}${block}\n`;
};
