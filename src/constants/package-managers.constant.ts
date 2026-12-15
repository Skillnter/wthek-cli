import type { PackageManager } from "../interfaces";

/**
 * Lockfiles that reveal the package manager, checked in this order.
 * @constant
 */
export const LOCKFILES: ReadonlyArray<[string, PackageManager]> = [
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["pnpm-lock.yaml", "pnpm"],
  ["yarn.lock", "yarn"],
  ["package-lock.json", "npm"],
  ["deno.lock", "deno"],
];

/**
 * Deno config files, checked in this order.
 * @constant
 */
export const DENO_CONFIG_FILES = ["deno.json", "deno.jsonc"];

/**
 * The subcommand each package manager uses to add dependencies.
 * @constant
 *
 * @example
 * ```typescript
 * import { INSTALL_VERBS } from "@wthek/cli";
 *
 * INSTALL_VERBS.pnpm; // "add"
 * ```
 */
export const INSTALL_VERBS: Record<PackageManager, string> = {
  bun: "add",
  deno: "add",
  npm: "install",
  pnpm: "add",
  yarn: "add",
};

/**
 * Every supported package manager.
 * @constant
 */
export const PACKAGE_MANAGERS = Object.keys(INSTALL_VERBS) as PackageManager[];
