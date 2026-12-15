# WTHek CLI – Set Up @wthek Error Handling in Seconds

**`npx @wthek/cli init` reads your `package.json` (or `deno.json`), picks the right `@wthek` 2.x packages for your framework and validator, installs them, writes a verified error-handling setup and gives your AI coding agent the rules and skill to keep using it.**

> 💡 **What the HEK?! Still copy-pasting error middleware from READMEs?** One command detects Express, Fastify, Hono, NestJS and ten more frameworks (plus Zod, Valibot or TypeBox), asks once, and sets everything up.

![GitHub Workflow Status](https://img.shields.io/github/actions/workflow/status/skillnter/wthek-cli/main.yml)
[![npm version](https://img.shields.io/npm/v/%40wthek%2Fcli?color=brightgreen)](https://www.npmjs.com/package/@wthek/cli)
[![GitHub license](https://img.shields.io/github/license/skillnter/wthek-cli?color=brightgreen)](LICENSE)
![NPM Type Definitions](https://img.shields.io/npm/types/%40wthek%2Fcli)
[![GitHub Issues](https://img.shields.io/github/issues/Skillnter/wthek-cli)](https://github.com/Skillnter/wthek-cli/issues)
[![Codacy Badge](https://app.codacy.com/project/badge/Coverage/b7d4690b585a46c7aee6b0218f8321a4)](https://app.codacy.com/gh/Skillnter/wthek-cli/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_coverage)
[![Codacy Badge](https://app.codacy.com/project/badge/Grade/b7d4690b585a46c7aee6b0218f8321a4)](https://app.codacy.com/gh/Skillnter/wthek-cli/dashboard?utm_source=gh&utm_medium=referral&utm_content=&utm_campaign=Badge_grade)
[![Socket Badge](https://socket.dev/api/badge/npm/package/@wthek/cli/)](https://socket.dev/npm/package/@wthek/cli/overview/)
![npm](https://img.shields.io/npm/dy/%40wthek%2Fcli)
![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white)
![Bun](https://img.shields.io/badge/Bun-000000?logo=bun&logoColor=white)
![Deno](https://img.shields.io/badge/Deno-000000?logo=deno&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare%20Workers-F38020?logo=cloudflareworkers&logoColor=white)
![RFC 9110](https://img.shields.io/badge/RFC%209110-HTTP%20Semantics-6366f1)
![RFC 9457](https://img.shields.io/badge/RFC%209457-Problem%20Details-6366f1)
[![Docs](https://img.shields.io/badge/Docs-wthek.dev-0ea5e9)](https://skillnter.github.io/wthek-dev/)
[![GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-121013?logo=github&logoColor=white)](https://skillnter.github.io/wthek-cli/)
[![Github Sponsors](https://img.shields.io/badge/GitHub%20Sponsors-30363D?&logo=GitHub-Sponsors&logoColor=EA4AAA)](https://github.com/sponsors/Skillnter)
[![Open Collective](https://img.shields.io/badge/Open%20Collective-3385FF?logo=open-collective&logoColor=white)](https://opencollective.com/skillnter)
[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-ffdd00?&logo=buy-me-a-coffee&logoColor=black)](https://www.buymeacoffee.com/skillnter)
[![Patreon](https://img.shields.io/badge/Patreon-F96854?logo=patreon&logoColor=white)](https://www.patreon.com/skillnter)
[![PayPal](https://img.shields.io/badge/PayPal-003087?logo=paypal&logoColor=fff)](https://www.paypal.me/skillnte)

---

## Quick Start

Run it in your project folder (the one with `package.json`, or `deno.json` for Deno):

```bash
npx @wthek/cli init
```

```text
Detected Fastify + Zod.
• Run: pnpm add @wthek/fastify-middleware@^2.0.0 http-error-kit@^2.0.0 @wthek/zod-transformer@^2.0.0
• Write .wthek/error-handling.fastify.zod.ts
• Add the WTHek rules block to .cursorrules
• Copy the wthek-error-handling skill to .claude/skills/wthek-error-handling/
• Add the wthek MCP server to .mcp.json (Claude Code)
• Add the wthek MCP server to .cursor/mcp.json (Cursor)
Detected Fastify + Zod. Install @wthek/fastify-middleware, http-error-kit and @wthek/zod-transformer with a setup file, cursor rules, the agent skill and the MCP server for Claude Code and Cursor? (Y/n)
```

Nothing changes until you answer.

The same commands work when it's installed as a dev dependency (`npm i -D @wthek/cli`): `npx @wthek/cli init` then runs the local copy. With other tools:

```bash
pnpm dlx @wthek/cli init
bunx @wthek/cli init
deno run -A npm:@wthek/cli init
```

---

## What `init` Does

1. **Detects your stack** from `package.json`, or from the `npm:` and `jsr:` imports in `deno.json` / `deno.jsonc` (and the import map it names): the framework, the validation library and the `@wthek` packages you already have. Detection and recipes come from [`@wthek/mcp`][wthek-mcp], the same source AI agents use, so the CLI and your agent always agree.
2. **Installs the missing packages** with your package manager, pinned to `^2.0.0` for `@wthek`, `http-error-kit` and `http-response-status-code`. It checks the `packageManager` field, then lockfiles (`bun.lock`, `pnpm-lock.yaml`, `yarn.lock`, `package-lock.json`, `deno.lock`), then a Deno config, then the tool you launched it with. On Deno it runs `deno add npm:<package>@^2.0.0`, which adds the packages to your imports.
3. **Writes a verified setup file** to `.wthek/error-handling.<framework>[.<validator>].ts`. It's a reference to copy from: nothing imports it, and TypeScript skips `.wthek/` by default, so it can't break your build. The recipe code is TypeScript, so the file is `.ts` in JavaScript projects too, where Node and ESLint's default file patterns leave it alone; its header says to drop the type annotations (and use `require()` in CommonJS) when you copy it. An existing file is kept unless you pass `--force`.
4. **Adds AI agent rules** to `.cursorrules`, specific to your framework and validator. They live in a marked block: your own rules are left alone, and re-running `init` replaces only that block.
5. **Connects your editor to the [`@wthek/mcp`][wthek-mcp] server.** It adds a `wthek` entry to the project MCP config of each editor it finds: `.cursor/mcp.json` (Cursor), `.vscode/mcp.json` (VS Code / Copilot) and `.mcp.json` (Claude Code). If it finds none, it configures Cursor and Claude Code. Your other servers are kept, and a file that isn't plain JSON (for example with comments) is left alone, with the entry to add by hand. The editor starts the server with `npx @wthek/mcp` (so Node.js is needed, also in Deno projects), and nothing is added to `package.json`.
6. **Copies the agent skill** from [`@wthek/error-handling`][wthek-error-handling] to `.claude/skills/wthek-error-handling/`, where Claude Code loads it. For other agents, install the skill with that package's own flags, for example `npx @wthek/error-handling --agents` (Cursor, Codex) or `--github` (Copilot).

If installing fails, it stops before writing any file.

### Projects on 1.x

The CLI sets up the 2.x line only. If `@wthek/*`, `http-error-kit` or `http-response-status-code` is on 1.x (installed in `node_modules`, or declared in `package.json` or the `deno.json` imports when nothing is installed), `init` lists them and offers to upgrade them to `^2.0.0`:

```text
Detected Express.
• Upgrade from 1.x to ^2.0.0: http-error-kit ^1.4.0, @wthek/express-middleware ^1.2.0. Code may need changes; see .claude/skills/wthek-error-handling/references/upgrading.md
• Run: npm install http-error-kit@^2.0.0 @wthek/express-middleware@^2.0.0
```

2.0.0 has breaking changes, so the question defaults to no. With `--yes` it stops unless you also pass `--upgrade`, and with `--no-install` it stops, because the setup it writes needs 2.x. The upgrade guide is part of the skill it copies.

### Supported Frameworks and Validators

| Frameworks                                                                                                                                                                                    | Validators            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Express, Fastify, Hono, Koa, NestJS, Restify, Next.js, Cloudflare Workers, Elysia (Bun), Oak 17 (Deno), GraphQL (Apollo Server / GraphQL Yoga), tRPC, ConnectRPC, MCP servers and MCP clients | Zod, Valibot, TypeBox |

If more than one framework is found, the most specific one wins (NestJS over Express, for example) and the others are listed so you can choose with `--framework`.

- **GraphQL Yoga:** projects with `graphql-yoga` get the Yoga setup (`createYogaMaskError`); other GraphQL projects get the Apollo Server one. Choose with `--framework graphql-yoga` or `--framework graphql`.
- **Oak:** the setup needs Oak 17 from JSR (`@oak/oak`). A project on `@oakserver/oak` is stopped before anything changes, with the steps to move: `deno add jsr:@oak/oak` (or `npx jsr add @oak/oak` on Node.js, with `allow-remote=root` in `.npmrc` on npm 12 or later), then change the imports to `"@oak/oak"`. `detect` shows the same warning.

---

## Commands and Options

```text
npx @wthek/cli init [options]     Detect, install and configure (asks before changing anything)
npx @wthek/cli detect [options]   Show what was detected, change nothing
```

| Option                             | Description                                                                                         |
| ---------------------------------- | --------------------------------------------------------------------------------------------------- |
| `-y`, `--yes`                      | Apply without asking. Required outside an interactive terminal (CI, scripts).                       |
| `--dry-run`                        | Show the plan and change nothing.                                                                   |
| `-f`, `--framework <name>`         | Use this framework instead of detecting it. Aliases work: `nest`, `next`, `cloudflare`, `apollo`, … |
| `--validator <name>`               | Use `zod`, `valibot` or `typebox` instead of detecting it, or `none` for no validator.              |
| `--pm <name>`                      | Install with `npm`, `pnpm`, `yarn`, `bun` or `deno`.                                                |
| `--cwd <dir>`                      | Project folder (default: the current folder).                                                       |
| `--no-install`                     | Don't install packages; the install command is listed in the next steps instead.                    |
| `--no-recipe`                      | Don't write the `.wthek/` setup file.                                                               |
| `--no-rules`                       | Don't touch `.cursorrules`.                                                                         |
| `--no-skill`                       | Don't copy the agent skill.                                                                         |
| `--no-mcp`                         | Don't add the MCP server to the editors' config.                                                    |
| `--editors <list>`                 | MCP config for these editors instead of detecting them: `cursor`, `vscode`, `claude`.               |
| `--force`                          | Overwrite an existing `.wthek/` setup file.                                                         |
| `--upgrade`                        | With `--yes`: upgrade 1.x `@wthek`, `http-error-kit` and `http-response-status-code` to `^2.0.0`.   |
| `--json`                           | Print JSON (`detect` only).                                                                         |
| `-h`, `--help` / `-v`, `--version` | Help and version.                                                                                   |

### Examples

```bash
# Non-interactive, e.g. in a template or CI step
npx @wthek/cli init --yes

# Non-interactive in a project that still has 1.x packages
npx @wthek/cli init --yes --upgrade

# Preview what would happen for a Hono + Valibot app
npx @wthek/cli init --framework hono --validator valibot --dry-run

# Only add agent rules and the skill to a project that is already set up
npx @wthek/cli init --no-install --no-recipe

# Machine-readable detection
npx @wthek/cli detect --json
```

---

## Programmatic API

Everything the CLI does is exported, so templates and other tools can use it without a terminal:

```typescript
import {
  DEFAULT_CLI_OPTIONS,
  createDefaultIO,
  planInit,
  runInit,
} from "@wthek/cli";

const options = { ...DEFAULT_CLI_OPTIONS, cwd: "/path/to/app", yes: true };

// See the plan without changing anything
const plan = await planInit(options, createDefaultIO());
console.log(plan.framework, plan.packagesToInstall);

// Or apply it
await runInit(options, createDefaultIO());
```

`runInit` and `runDetect` take an `ICliIO` object for input, output and running commands; pass your own to capture output or to install packages another way.

---

## AI Agent Integration

`npx @wthek/cli init` writes this kind of block to `.cursorrules` (shown for Express + Zod):

```markdown
# >>> wthek: managed by `npx @wthek/cli init`; re-running init replaces this block

### WTHek Error Handling Rules (Express + Zod)

- Throw named `http-error-kit` classes (`BadRequestError`, `NotFoundError`, `UnauthorizedError`, ...) instead of setting status codes by hand (e.g. `res.status(500).json(...)`) or throwing a plain `Error` from handlers.
- Errors are handled centrally by `@wthek/express-middleware`; do not add a second error handler. The verified setup is in `.wthek/error-handling.express.zod.ts`.
- Convert validation errors with `@wthek/zod-express-interceptor` instead of formatting them by hand.
- For full guidance, read `.claude/skills/wthek-error-handling/SKILL.md`.

# <<< wthek
```

When the MCP server is configured, the block also tells the agent to use its `recommend_http_status`, `get_framework_recipe` and `audit_error_handling` tools. The entry `init` adds to `.cursor/mcp.json` and `.mcp.json`:

```json
{ "mcpServers": { "wthek": { "command": "npx", "args": ["@wthek/mcp"] } } }
```

`.vscode/mcp.json` uses `"servers"` and adds `"type": "stdio"`. Machine-readable instructions for this package are in [llms.txt](llms.txt).

---

## Ecosystem

| Package                                                                              | Purpose                                                                |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| **@wthek/cli**                                                                       | _You are here_: scaffolding CLI                                        |
| [@wthek/mcp][wthek-mcp]                                                              | MCP server: project detection, verified recipes, status lookup, audits |
| [@wthek/error-handling][wthek-error-handling]                                        | Agent skill and plugin for error handling                              |
| [http-error-kit](https://www.npmjs.com/package/http-error-kit)                       | Core error classes and formatters                                      |
| [http-response-status-code](https://www.npmjs.com/package/http-response-status-code) | Type-safe HTTP status codes                                            |

Framework adapters and validation transformers are listed on [wthek.dev](https://skillnter.github.io/wthek-dev/).

---

## People

The original author of the project is [Himanshu Bansal][skillnter]

## Sponsorship & Support

`@wthek/cli` is free and open source. If it saves you time, here is how you can support its development.

### For companies

- **Sponsor the project:** [GitHub Sponsors](https://github.com/sponsors/Skillnter). Company sponsors get their logo in this README.
- **Enterprise support:** available as part of the [Tidelift Subscription](https://tidelift.com/funding/github/npm/@wthek/cli). Tidelift gives you commercial support and maintenance for the open-source dependencies you use, and pays the maintainers of the exact packages you depend on.

### For individuals

- [GitHub Sponsors](https://github.com/sponsors/Skillnter)
- [Buy Me A Coffee](https://www.buymeacoffee.com/skillnter)
- [PayPal](https://www.paypal.me/skillnte)
- [Patreon](https://www.patreon.com/skillnter)
- [Open Collective](https://opencollective.com/skillnter)

You can also use the following:

![BTC: bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf](https://img.shields.io/badge/BTC-bc1p22h4nsad5d8ketyhuvf0vyva6unttxwzzqvkty5r839as0mlclgs72d3mf-brightgreen)

![ETH: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/ETH-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

![BNB: 0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889](https://img.shields.io/badge/BNB-0x1D59a291391a3CE17C63D5dC50F258Dc0Ab62889-brightgreen)

## License

`@wthek/cli` is open-sourced software licensed under the [MIT license](LICENSE) by [Himanshu Bansal][skillnter].

[skillnter]: https://github.com/Skillnter/
[wthek-mcp]: https://www.npmjs.com/package/@wthek/mcp
[wthek-error-handling]: https://www.npmjs.com/package/@wthek/error-handling
