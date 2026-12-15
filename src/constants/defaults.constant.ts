import type { ICliOptions } from "../interfaces";

/**
 * Options used when a flag is not given. `cwd` is filled in from `process.cwd()`.
 * @constant
 */
export const DEFAULT_CLI_OPTIONS: Readonly<ICliOptions> = {
  cwd: "",
  dryRun: false,
  force: false,
  install: true,
  json: false,
  mcp: true,
  recipe: true,
  rules: true,
  skill: true,
  upgrade: false,
  yes: false,
};
