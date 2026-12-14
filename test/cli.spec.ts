import * as path from "path";
import { HELP_TEXT, parseArgs, runCli } from "../src/cli";
import { VERSION } from "../src/version";
import { createFakeIO, makeProject } from "./helpers";

describe("parseArgs", () => {
  const base = "/projects/app";

  it("defaults to help, or to the given default command", () => {
    expect(parseArgs([], undefined, base).command).toBe("help");
    expect(parseArgs([], "init", base)).toMatchObject({
      command: "init",
      options: { cwd: base },
    });
  });

  it("uses process.cwd() when no base folder is given", () => {
    expect(parseArgs(["init"]).options.cwd).toBe(process.cwd());
  });

  it("parses commands and boolean flags", () => {
    const { command, options } = parseArgs(
      [
        "init",
        "-y",
        "--dry-run",
        "--force",
        "--no-install",
        "--no-recipe",
        "--no-rules",
        "--no-skill",
        "--no-mcp",
      ],
      undefined,
      base,
    );
    expect(command).toBe("init");
    expect(options).toMatchObject({
      dryRun: true,
      force: true,
      install: false,
      mcp: false,
      recipe: false,
      rules: false,
      skill: false,
      yes: true,
    });
    expect(
      parseArgs(["detect", "--json", "--yes"], undefined, base).options,
    ).toMatchObject({
      json: true,
      yes: true,
    });
  });

  it("parses value flags in both forms", () => {
    const { options } = parseArgs(
      [
        "init",
        "-f",
        "hono",
        "--validator=valibot",
        "--pm",
        "pnpm@9",
        "--cwd=sub",
      ],
      undefined,
      base,
    );
    expect(options).toMatchObject({
      cwd: path.resolve(base, "sub"),
      framework: "hono",
      packageManager: "pnpm",
      validator: "valibot",
    });
    expect(
      parseArgs(["--framework=express"], undefined, base).options.framework,
    ).toBe("express");
  });

  it("parses --editors", () => {
    expect(
      parseArgs(["--editors", "Cursor, vscode"], undefined, base).options
        .editors,
    ).toEqual(["cursor", "vscode"]);
    expect(() => parseArgs(["--editors=cursor,zed"], undefined, base)).toThrow(
      'Unknown editor "zed". Use claude, cursor, vscode.',
    );
  });

  it("short-circuits on help and version", () => {
    expect(
      parseArgs(["init", "--help", "--bogus"], undefined, base).command,
    ).toBe("help");
    expect(parseArgs(["-h"], undefined, base).command).toBe("help");
    expect(parseArgs(["--version"], undefined, base).command).toBe("version");
    expect(parseArgs(["-v"], undefined, base).command).toBe("version");
  });

  it("rejects missing values", () => {
    expect(() => parseArgs(["--framework"], undefined, base)).toThrow(
      "Option --framework needs a value.",
    );
    expect(() => parseArgs(["--cwd", "--yes"], undefined, base)).toThrow(
      "Option --cwd needs a value.",
    );
    expect(() => parseArgs(["--pm="], undefined, base)).toThrow(
      "Option --pm needs a value.",
    );
  });

  it("rejects unknown package managers, options and commands", () => {
    expect(() => parseArgs(["--pm", "vlt"], undefined, base)).toThrow(
      'Unknown package manager "vlt". Use bun, deno, npm, pnpm, yarn.',
    );
    expect(
      parseArgs(["--pm", "deno"], undefined, base).options.packageManager,
    ).toBe("deno");
    expect(() => parseArgs(["--bogus"], undefined, base)).toThrow(
      'Unknown option "--bogus".',
    );
    expect(() => parseArgs(["--yes=1"], undefined, base)).toThrow(
      'Unknown option "--yes".',
    );
    expect(() => parseArgs(["deploy"], undefined, base)).toThrow(
      'Unknown command "deploy".',
    );
    expect(() => parseArgs(["init", "detect"], undefined, base)).toThrow(
      'Unknown command "detect".',
    );
    expect(() => parseArgs(["constructor"], undefined, base)).toThrow(
      'Unknown command "constructor".',
    );
    expect(() => parseArgs(["--toString"], undefined, base)).toThrow(
      'Unknown option "--toString".',
    );
  });
});

describe("runCli", () => {
  it("prints help by default", async () => {
    const io = createFakeIO();
    expect(await runCli([], io)).toBe(0);
    expect(io.logs).toEqual([HELP_TEXT]);
  });

  it("prints the version", async () => {
    const io = createFakeIO();
    expect(await runCli(["--version"], io)).toBe(0);
    expect(io.logs).toEqual([VERSION]);
  });

  it("runs detect", async () => {
    const io = createFakeIO();
    const dir = makeProject({ dependencies: { express: "5" } });
    expect(await runCli(["detect", "--cwd", dir, "--pm", "npm"], io)).toBe(0);
    expect(io.logs[0]).toMatch(/^Detected express/);
  });

  it("runs init when it is the default command", async () => {
    const io = createFakeIO();
    const dir = makeProject({ dependencies: { express: "5" } });
    expect(await runCli(["--cwd", dir, "--dry-run"], io, "init")).toBe(0);
    expect(io.logs).toContain("Dry run: nothing was changed.");
  });

  it("prints errors and returns 1", async () => {
    const io = createFakeIO();
    expect(await runCli(["--bogus"], io)).toBe(1);
    expect(io.errors).toEqual([
      '✖ Unknown option "--bogus". Run "npx @wthek/cli --help" to see the options.',
    ]);
  });

  it("prints non-Error failures", async () => {
    const io = createFakeIO({
      log: () => {
        throw "boom";
      },
    });
    expect(await runCli(["--version"], io)).toBe(1);
    expect(io.errors).toEqual(["✖ boom"]);
  });
});
