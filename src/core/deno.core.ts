import * as fs from "fs";
import * as path from "path";
import { DENO_CONFIG_FILES } from "../constants";

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Index just past the string that starts at `start` (a double quote). */
const skipString = (text: string, start: number): number => {
  let i = start + 1;
  while (i < text.length && text[i] !== '"') {
    i += text[i] === "\\" ? 2 : 1;
  }
  return i + 1;
};

/** Index of the next character that is not whitespace or a comment. */
const skipBlank = (text: string, start: number): number => {
  let i = start;
  for (;;) {
    if (/\s/.test(text[i] ?? "")) {
      i++;
    } else if (text.startsWith("//", i)) {
      const end = text.indexOf("\n", i);
      i = end === -1 ? text.length : end;
    } else if (text.startsWith("/*", i)) {
      const end = text.indexOf("*/", i + 2);
      i = end === -1 ? text.length : end + 2;
    } else {
      return i;
    }
  }
};

/**
 * Turns JSONC (comments, trailing commas) into JSON. Text inside strings is kept as is.
 *
 * @param {string} text - The deno.jsonc (or deno.json) text.
 * @returns {string} Plain JSON text.
 */
export const stripJsonc = (text: string): string => {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === '"') {
      const end = skipString(text, i);
      out += text.slice(i, end);
      i = end;
    } else if (text.startsWith("//", i) || text.startsWith("/*", i)) {
      const end = skipBlank(text, i);
      out += text.slice(i, end).replace(/[^\n]/g, "");
      i = end;
    } else {
      // A comma followed only by blanks and a closing bracket is a trailing comma
      const next = text[i] === "," ? text[skipBlank(text, i + 1)] : undefined;
      if (next !== "}" && next !== "]") {
        out += text[i];
      }
      i++;
    }
  }
  return out;
};

const readJsonc = (file: string): UnknownRecord => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stripJsonc(fs.readFileSync(file, "utf8")));
  } catch {
    throw new Error(`${file} is not valid JSON.`);
  }
  if (!isRecord(parsed)) {
    throw new Error(`${file} must contain a JSON object.`);
  }
  return parsed;
};

/**
 * The Deno config file in `cwd` (deno.json, then deno.jsonc), if there is one.
 *
 * @param {string} cwd - Absolute project directory.
 * @returns {string | undefined} The file name.
 */
export const findDenoConfig = (cwd: string): string | undefined =>
  DENO_CONFIG_FILES.find((file) => fs.existsSync(path.join(cwd, file)));

/**
 * Reads an `npm:` or `jsr:` specifier such as `npm:zod@^4.1.0/mini` or `jsr:@oak/oak@^17`.
 *
 * @param {string} specifier - The import map value.
 * @returns {[string, string] | undefined} The package name and range (`*` without one), or
 * undefined for other specifiers (URLs, paths).
 */
export const parseDenoSpecifier = (
  specifier: string,
): [string, string] | undefined => {
  const match =
    /^(?:npm|jsr):(@[^/@]+\/[^/@]+|[^/@]+)(?:@([^/]+))?(?:\/.*)?$/.exec(
      specifier,
    );
  return match ? [match[1], match[2] ?? "*"] : undefined;
};

/**
 * Reads the Deno config in `cwd`, and the import map file it names, as dependency ranges:
 * `{ "@oak/oak": "^17", zod: "^4.1.0" }`. URL and path imports are left out.
 *
 * @param {string} cwd - Absolute project directory.
 * @returns {Record<string, string> | undefined} The dependencies, or undefined without a Deno config.
 * @throws {Error} If the config or its import map is not a JSON object.
 *
 * @example
 * ```typescript
 * import { readDenoDependencies } from "@wthek/cli";
 *
 * readDenoDependencies(process.cwd()); // { "@oak/oak": "^17", zod: "^4.1.0" }
 * ```
 */
export const readDenoDependencies = (
  cwd: string,
): Record<string, string> | undefined => {
  const file = findDenoConfig(cwd);
  if (!file) {
    return undefined;
  }
  const config = readJsonc(path.join(cwd, file));
  const maps = [config.imports];
  if (typeof config.importMap === "string") {
    maps.push(readJsonc(path.resolve(cwd, config.importMap)).imports);
  }
  const dependencies: Record<string, string> = {};
  for (const map of maps.filter(isRecord)) {
    for (const value of Object.values(map)) {
      const parsed =
        typeof value === "string" ? parseDenoSpecifier(value) : undefined;
      if (parsed) {
        dependencies[parsed[0]] = parsed[1];
      }
    }
  }
  return dependencies;
};
