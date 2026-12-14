import * as fs from "fs";
import * as path from "path";
import { LOCKFILES, PACKAGE_MANAGERS } from "../constants";
import type { PackageManager } from "../interfaces";
import { findDenoConfig, readDenoDependencies } from "./deno.core";

type UnknownRecord = Record<string, unknown>;

const DEPENDENCY_FIELDS = [
  "dependencies",
  "devDependencies",
  "peerDependencies",
  "optionalDependencies",
];

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * Reads and parses the package.json in `cwd`.
 *
 * @param {string} cwd - Absolute project directory.
 * @returns {Record<string, unknown>} The parsed package.json.
 * @throws {Error} If there is no package.json, or it is not a JSON object.
 *
 * @example
 * ```typescript
 * import { readPackageJson } from "@wthek/cli";
 *
 * const pkg = readPackageJson(process.cwd());
 * ```
 */
export const readPackageJson = (cwd: string): UnknownRecord => {
  const file = path.join(cwd, "package.json");
  if (!fs.existsSync(file)) {
    throw new Error(
      `No package.json or deno.json found in ${cwd}. Run wthek in your project folder, or pass --cwd <dir>.`,
    );
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    throw new Error(`${file} is not valid JSON.`);
  }
  if (!isRecord(parsed)) {
    throw new Error(`${file} must contain a JSON object.`);
  }
  return parsed;
};

/**
 * Reads the project's dependencies from package.json, deno.json(c), or both. Without a
 * package.json, a Deno config stands in for it: its `npm:` and `jsr:` imports become
 * `dependencies`. With both, the Deno imports are added to the package.json dependencies.
 *
 * @param {string} cwd - Absolute project directory.
 * @returns {Record<string, unknown>} package.json, or its stand-in, with the Deno imports.
 * @throws {Error} If there is neither file, or one is not a JSON object.
 *
 * @example
 * ```typescript
 * import { readProjectManifest } from "@wthek/cli";
 *
 * readProjectManifest(process.cwd()).dependencies; // { "@oak/oak": "^17", ... }
 * ```
 */
export const readProjectManifest = (cwd: string): UnknownRecord => {
  const deno = readDenoDependencies(cwd);
  if (!deno) {
    return readPackageJson(cwd);
  }
  if (!fs.existsSync(path.join(cwd, "package.json"))) {
    return { dependencies: deno };
  }
  const pkg = readPackageJson(cwd);
  const own = isRecord(pkg.dependencies) ? pkg.dependencies : {};
  return { ...pkg, dependencies: { ...deno, ...own } };
};

/**
 * Lists every dependency name in a package.json, across all dependency fields.
 *
 * @param {Record<string, unknown>} pkg - The parsed package.json.
 * @returns {string[]} Unique dependency names.
 */
export const readDependencyNames = (pkg: UnknownRecord): string[] => {
  const names = new Set<string>();
  for (const field of DEPENDENCY_FIELDS) {
    const section = pkg[field];
    if (isRecord(section)) {
      Object.keys(section).forEach((name) => names.add(name));
    }
  }
  return Array.from(names);
};

/**
 * Whether the project uses TypeScript: it has a tsconfig.json or a Deno config, or depends on
 * typescript.
 *
 * @param {string} cwd - Absolute project directory.
 * @param {Record<string, unknown>} pkg - The parsed package.json.
 * @returns {boolean} True for TypeScript projects.
 */
export const usesTypeScript = (cwd: string, pkg: UnknownRecord): boolean =>
  fs.existsSync(path.join(cwd, "tsconfig.json")) ||
  findDenoConfig(cwd) !== undefined ||
  readDependencyNames(pkg).indexOf("typescript") !== -1;

/**
 * Turns a name such as "pnpm" or "pnpm@9.1.0" into a supported package manager.
 *
 * @param {string} [value] - The name, optionally followed by `@version`.
 * @returns {PackageManager | undefined} The package manager, or undefined if unsupported.
 */
export const parsePackageManager = (
  value?: string,
): PackageManager | undefined => {
  const name = (value ?? "").split("@")[0].trim().toLowerCase();
  return PACKAGE_MANAGERS.find((pm) => pm === name);
};

/**
 * Works out which package manager the project uses: the package.json `packageManager`
 * field first, then lockfiles (`deno.lock` last), then a Deno config, then the tool that
 * launched the CLI (`pnpm dlx`, `bunx`, `deno run npm:@wthek/cli`, …), and npm otherwise.
 *
 * @param {string} cwd - Absolute project directory.
 * @param {Record<string, unknown>} pkg - The parsed package.json.
 * @param {string} [userAgent] - The `npm_config_user_agent` environment variable.
 * @param {boolean} [onDeno] - Whether the CLI runs on Deno.
 * @returns {PackageManager} The package manager to install with.
 *
 * @example
 * ```typescript
 * import { detectPackageManager, readPackageJson } from "@wthek/cli";
 *
 * const cwd = process.cwd();
 * detectPackageManager(cwd, readPackageJson(cwd)); // "pnpm" when pnpm-lock.yaml exists
 * ```
 */
export const detectPackageManager = (
  cwd: string,
  pkg: UnknownRecord,
  userAgent: string | undefined = process.env.npm_config_user_agent,
  onDeno: boolean = Boolean(process.versions.deno),
): PackageManager => {
  const declared =
    typeof pkg.packageManager === "string"
      ? parsePackageManager(pkg.packageManager)
      : undefined;
  if (declared) {
    return declared;
  }
  const lockfile = LOCKFILES.find(([file]) =>
    fs.existsSync(path.join(cwd, file)),
  );
  if (lockfile) {
    return lockfile[1];
  }
  if (findDenoConfig(cwd) || onDeno) {
    return "deno";
  }
  return parsePackageManager((userAgent ?? "").split("/")[0]) ?? "npm";
};
