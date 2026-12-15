/* Constants */
export {
  DEFAULT_CLI_OPTIONS,
  DENO_CONFIG_FILES,
  FRAMEWORK_LABELS,
  INSTALL_VERBS,
  LOCKFILES,
  MCP_EDITORS,
  MCP_PACKAGE,
  MCP_SERVER_NAME,
  PACKAGE_MANAGERS,
  PINNED_RANGE,
  RECIPE_DIR,
  RULES_BLOCK_END,
  RULES_BLOCK_START,
  RULES_FILE,
  SKILL_DIR,
  VALIDATOR_LABELS,
} from "./constants";

/* Interfaces */
export type {
  CliCommand,
  ICliIO,
  ICliOptions,
  ICommand,
  IDetectResult,
  IInitPlan,
  IInitResult,
  IMcpConfigPlan,
  IOutdatedPackage,
  IParsedArgs,
  McpEditor,
  PackageManager,
} from "./interfaces";
export type { IRulesContext } from "./core/agent-rules.core";

/* Core */
export { renderRulesBlock, upsertRulesBlock } from "./core/agent-rules.core";
export {
  findDenoConfig,
  parseDenoSpecifier,
  readDenoDependencies,
  stripJsonc,
} from "./core/deno.core";
export { runDetect } from "./core/detect.core";
export { planInit, runInit } from "./core/init.core";
export { describeTarget, joinList } from "./core/labels.core";
export {
  detectEditors,
  mcpServerEntry,
  mergeMcpConfig,
  planMcpConfig,
  writeMcpConfig,
} from "./core/mcp-config.core";
export {
  buildInstallCommand,
  formatCommand,
} from "./core/package-manager.core";
export {
  detectPackageManager,
  parsePackageManager,
  readDependencyNames,
  readPackageJson,
  readProjectManifest,
  usesTypeScript,
} from "./core/project.core";
export { recipeFilePath, renderRecipeFile } from "./core/recipe-file.core";
export {
  findOutdatedPackages,
  isWthekLine,
  majorOf,
  pinPackage,
} from "./core/versions.core";

/* CLI */
export { HELP_TEXT, parseArgs, runCli } from "./cli";
export { ask, confirmWith, createDefaultIO, runCommand } from "./utils/io.util";
export { VERSION } from "./version";
