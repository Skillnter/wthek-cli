import type { McpEditor } from "../interfaces";

/**
 * npm package the editors start as the MCP server.
 * @constant
 */
export const MCP_PACKAGE = "@wthek/mcp";

/**
 * Name of the server entry written to each editor's MCP config.
 * @constant
 */
export const MCP_SERVER_NAME = "wthek";

/**
 * Project-level MCP config of each supported editor or agent.
 * `markers` are files or folders that show the project uses it.
 * @constant
 */
export const MCP_EDITORS: Record<
  McpEditor,
  {
    file: string;
    key: "mcpServers" | "servers";
    label: string;
    markers: string[];
  }
> = {
  claude: {
    file: ".mcp.json",
    key: "mcpServers",
    label: "Claude Code",
    markers: [".claude", "CLAUDE.md", ".mcp.json"],
  },
  cursor: {
    file: ".cursor/mcp.json",
    key: "mcpServers",
    label: "Cursor",
    markers: [".cursor", ".cursorrules"],
  },
  vscode: {
    file: ".vscode/mcp.json",
    key: "servers",
    label: "VS Code",
    markers: [".vscode"],
  },
};
