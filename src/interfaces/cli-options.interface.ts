/**
 * Package managers the CLI can install with.
 */
export type PackageManager = "npm" | "pnpm" | "yarn" | "bun" | "deno";

/**
 * Commands understood by the `@wthek/cli` CLI.
 */
export type CliCommand = "init" | "detect" | "help" | "version";

/**
 * Editors and agents whose project MCP config the CLI can write.
 */
export type McpEditor = "claude" | "cursor" | "vscode";

/**
 * Options for `@wthek/cli init` and `@wthek/cli detect`, after parsing the command line.
 * @interface
 *
 * @example
 * ```typescript
 * import { DEFAULT_CLI_OPTIONS, createDefaultIO, runInit } from "@wthek/cli";
 *
 * await runInit({ ...DEFAULT_CLI_OPTIONS, cwd: process.cwd(), yes: true }, createDefaultIO());
 * ```
 */
export interface ICliOptions {
  /** Absolute path of the project directory (the folder with package.json). */
  cwd: string;
  /** Editors to write MCP config for, instead of detecting them. */
  editors?: McpEditor[];
  /** Preview the plan without installing or writing anything. */
  dryRun: boolean;
  /** Framework name or alias, instead of detecting it from package.json. */
  framework?: string;
  /** Overwrite the generated setup file when it already exists. */
  force: boolean;
  /** Install missing packages. */
  install: boolean;
  /** Print machine-readable JSON (`detect` only). */
  json: boolean;
  /** Add the wthek MCP server to the editors' MCP config files. */
  mcp: boolean;
  /** Package manager to install with, instead of detecting it. */
  packageManager?: PackageManager;
  /** Write the verified setup file to `.wthek/`. */
  recipe: boolean;
  /** Add the WTHek rule block to `.cursorrules`. */
  rules: boolean;
  /** Copy the wthek-error-handling agent skill into `.claude/skills/`. */
  skill: boolean;
  /** Upgrade 1.x packages of the 2.x line without asking (with --yes). */
  upgrade: boolean;
  /** Validator name or alias, or "none", instead of detecting it from package.json. */
  validator?: string;
  /** Apply the plan without asking for confirmation. */
  yes: boolean;
}

/**
 * The parsed command line.
 * @interface
 */
export interface IParsedArgs {
  command: CliCommand;
  options: ICliOptions;
}
