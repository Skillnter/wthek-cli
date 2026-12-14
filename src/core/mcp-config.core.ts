import * as fs from "fs";
import * as path from "path";
import { MCP_EDITORS, MCP_PACKAGE, MCP_SERVER_NAME } from "../constants";
import type { IMcpConfigPlan, McpEditor } from "../interfaces";

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The server entry for an editor's MCP config. The editor starts it with
 * `npx @wthek/mcp`; no package is added to the project.
 *
 * @param {McpEditor} editor - The editor.
 * @returns {Record<string, unknown>} The entry to place under the server name.
 *
 * @example
 * ```typescript
 * import { mcpServerEntry } from "@wthek/cli";
 *
 * mcpServerEntry("vscode"); // { type: "stdio", command: "npx", args: ["@wthek/mcp"] }
 * ```
 */
export const mcpServerEntry = (editor: McpEditor): UnknownRecord => ({
  ...(editor === "vscode" ? { type: "stdio" } : {}),
  command: "npx",
  args: [MCP_PACKAGE],
});

/**
 * Finds the editors a project is set up for, from their folders and files.
 * Returns Cursor and Claude Code when none is found.
 *
 * @param {string} cwd - Absolute project directory.
 * @param {McpEditor[]} [include] - Editors to include anyway (Cursor when init writes .cursorrules).
 * @returns {McpEditor[]} The editors to configure.
 */
export const detectEditors = (
  cwd: string,
  include: McpEditor[] = [],
): McpEditor[] => {
  const editors = Object.keys(MCP_EDITORS) as McpEditor[];
  const found = editors.filter((editor) =>
    MCP_EDITORS[editor].markers.some((marker) =>
      fs.existsSync(path.join(cwd, marker)),
    ),
  );
  const base: McpEditor[] = found.length > 0 ? found : ["cursor", "claude"];
  return editors.filter(
    (editor) => base.indexOf(editor) !== -1 || include.indexOf(editor) !== -1,
  );
};

/**
 * Parses an editor's MCP config, or returns undefined if it is not a JSON object
 * (VS Code allows comments in mcp.json, which plain JSON cannot keep).
 */
const parseConfig = (text: string): UnknownRecord | undefined => {
  try {
    const parsed: unknown = JSON.parse(text);
    return isRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
};

const hasWthekServer = (servers: unknown): boolean =>
  isRecord(servers) &&
  (MCP_SERVER_NAME in servers ||
    Object.values(servers).some(
      (server) =>
        isRecord(server) &&
        Array.isArray(server.args) &&
        server.args.indexOf(MCP_PACKAGE) !== -1,
    ));

/**
 * Works out what to do with one editor's MCP config: add the server, leave it (already
 * there), or skip the file because it cannot be parsed.
 *
 * @param {string} cwd - Absolute project directory.
 * @param {McpEditor} editor - The editor.
 * @returns {IMcpConfigPlan} The plan for that file.
 */
export const planMcpConfig = (
  cwd: string,
  editor: McpEditor,
): IMcpConfigPlan => {
  const { file, key } = MCP_EDITORS[editor];
  const target = path.join(cwd, file);
  if (!fs.existsSync(target)) {
    return { editor, path: file, state: "add" };
  }
  const config = parseConfig(fs.readFileSync(target, "utf8"));
  if (!config) {
    return { editor, path: file, state: "invalid" };
  }
  return {
    editor,
    path: file,
    state: hasWthekServer(config[key]) ? "present" : "add",
  };
};

/**
 * Adds the wthek server to an editor's MCP config text, keeping every other server and
 * setting.
 *
 * @param {string | undefined} existing - Current file contents, or undefined if there is no file.
 * @param {McpEditor} editor - The editor the file belongs to.
 * @returns {string} The new file contents.
 * @throws {Error} If the existing text is not a JSON object.
 *
 * @example
 * ```typescript
 * import { mergeMcpConfig } from "@wthek/cli";
 *
 * mergeMcpConfig('{"mcpServers":{"other":{"command":"x"}}}', "cursor");
 * // keeps "other" and adds "wthek"
 * ```
 */
export const mergeMcpConfig = (
  existing: string | undefined,
  editor: McpEditor,
): string => {
  const { key } = MCP_EDITORS[editor];
  const config = existing === undefined ? {} : parseConfig(existing);
  if (!config) {
    throw new Error(`${MCP_EDITORS[editor].file} is not a JSON object.`);
  }
  const servers = isRecord(config[key]) ? config[key] : {};
  return `${JSON.stringify(
    {
      ...config,
      [key]: { ...servers, [MCP_SERVER_NAME]: mcpServerEntry(editor) },
    },
    null,
    2,
  )}\n`;
};

/**
 * Writes the wthek server into an editor's MCP config, creating the file and folder if needed.
 *
 * @param {string} cwd - Absolute project directory.
 * @param {McpEditor} editor - The editor.
 * @returns {string} The file written, relative to `cwd`.
 */
export const writeMcpConfig = (cwd: string, editor: McpEditor): string => {
  const { file } = MCP_EDITORS[editor];
  const target = path.join(cwd, file);
  const existing = fs.existsSync(target)
    ? fs.readFileSync(target, "utf8")
    : undefined;
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, mergeMcpConfig(existing, editor));
  return file;
};
