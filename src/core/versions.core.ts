import * as fs from "fs";
import * as path from "path";
import { PINNED_RANGE } from "../constants";
import type { IOutdatedPackage } from "../interfaces";
import { readDependencyNames } from "./project.core";

type UnknownRecord = Record<string, unknown>;

/**
 * Whether a package belongs to the 2.x line that `@wthek/cli` sets up:
 * every `@wthek/*` package except the CLI itself, `http-error-kit` and
 * `http-response-status-code`.
 *
 * @param {string} name - Package name.
 * @returns {boolean} `true` for packages that are pinned to `^2.0.0`.
 *
 * @example
 * ```typescript
 * import { isWthekLine } from "@wthek/cli";
 *
 * isWthekLine("@wthek/express-middleware"); // true
 * isWthekLine("express"); // false
 * ```
 */
export const isWthekLine = (name: string): boolean =>
  (name.indexOf("@wthek/") === 0 && name !== "@wthek/cli") ||
  name === "http-error-kit" ||
  name === "http-response-status-code";

/**
 * The install spec for a package: `name@^2.0.0` for the 2.x line, the name
 * alone for everything else (frameworks and validation libraries).
 *
 * @param {string} name - Package name.
 * @returns {string} The spec to pass to the package manager.
 *
 * @example
 * ```typescript
 * import { pinPackage } from "@wthek/cli";
 *
 * pinPackage("http-error-kit"); // "http-error-kit@^2.0.0"
 * pinPackage("zod"); // "zod"
 * ```
 */
export const pinPackage = (name: string): string =>
  isWthekLine(name) ? `${name}@${PINNED_RANGE}` : name;

/**
 * The highest major version a version or range allows, or `undefined` when it
 * has no version number (`latest`, `*`, `workspace:*`, a git or file spec).
 * Each `||` alternative counts; `^1.2.0 || ^2.0.0` gives 2.
 *
 * @param {string} spec - A version (`1.4.1`) or range (`^1.2.0`, `>=1 <3`).
 * @returns {number | undefined} The major version.
 *
 * @example
 * ```typescript
 * import { majorOf } from "@wthek/cli";
 *
 * majorOf("^1.12.0"); // 1
 * majorOf("latest"); // undefined
 * ```
 */
export const majorOf = (spec: string): number | undefined => {
  if (/^(file|link|git|github|workspace|portal|https?):|\//.test(spec)) {
    return undefined;
  }
  const majors = spec
    .split("||")
    .map((part) => /(\d+)/.exec(part))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => Number(match[1]));
  return majors.length > 0 ? Math.max(...majors) : undefined;
};

const declaredRange = (
  pkg: UnknownRecord,
  name: string,
): string | undefined => {
  for (const field of [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ]) {
    const section = pkg[field];
    if (
      typeof section === "object" &&
      section !== null &&
      !Array.isArray(section)
    ) {
      const range = (section as UnknownRecord)[name];
      if (typeof range === "string") {
        return range;
      }
    }
  }
  return undefined;
};

const installedVersion = (cwd: string, name: string): string | undefined => {
  const file = path.join(
    cwd,
    "node_modules",
    ...name.split("/"),
    "package.json",
  );
  if (!fs.existsSync(file)) {
    return undefined;
  }
  try {
    const version = (JSON.parse(fs.readFileSync(file, "utf8")) as UnknownRecord)
      .version;
    return typeof version === "string" ? version : undefined;
  } catch {
    return undefined;
  }
};

/**
 * Lists the packages of the 2.x line that the project has on 1.x (or older).
 * The installed version in `node_modules` is used when there is one, else the
 * range in `package.json`.
 *
 * @param {string} cwd - Project folder.
 * @param {UnknownRecord} pkg - Parsed package.json.
 * @returns {IOutdatedPackage[]} The packages to upgrade, in package.json order.
 *
 * @example
 * ```typescript
 * import { findOutdatedPackages, readPackageJson } from "@wthek/cli";
 *
 * findOutdatedPackages(process.cwd(), readPackageJson(process.cwd()));
 * // [{ name: "http-error-kit", version: "1.4.0", source: "installed" }]
 * ```
 */
export const findOutdatedPackages = (
  cwd: string,
  pkg: UnknownRecord,
): IOutdatedPackage[] =>
  readDependencyNames(pkg)
    .filter(isWthekLine)
    .map((name): IOutdatedPackage | undefined => {
      const installed = installedVersion(cwd, name);
      const version = installed ?? declaredRange(pkg, name);
      const major = version === undefined ? undefined : majorOf(version);
      return major !== undefined && major < 2 && version !== undefined
        ? { name, source: installed ? "installed" : "package.json", version }
        : undefined;
    })
    .filter((entry): entry is IOutdatedPackage => entry !== undefined);
