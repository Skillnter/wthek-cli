import { getFrameworkRecipe } from "@wthek/mcp";
import { RULES_BLOCK_END, RULES_BLOCK_START } from "../src/constants";
import {
  renderRulesBlock,
  upsertRulesBlock,
} from "../src/core/agent-rules.core";
import { describeTarget, joinList } from "../src/core/labels.core";
import {
  buildInstallCommand,
  formatCommand,
} from "../src/core/package-manager.core";
import { recipeFilePath, renderRecipeFile } from "../src/core/recipe-file.core";

describe("package manager commands", () => {
  it.each([
    ["npm", "install"],
    ["pnpm", "add"],
    ["yarn", "add"],
    ["bun", "add"],
  ] as const)("%s uses %s", (pm, verb) => {
    expect(buildInstallCommand(pm, ["a", "b"])).toEqual({
      args: [verb, "a", "b"],
      command: pm,
    });
  });

  it("deno adds each package with the npm: prefix", () => {
    expect(
      buildInstallCommand("deno", [
        "http-error-kit@^2.0.0",
        "@wthek/oak-middleware@^2.0.0",
      ]),
    ).toEqual({
      args: [
        "add",
        "npm:http-error-kit@^2.0.0",
        "npm:@wthek/oak-middleware@^2.0.0",
      ],
      command: "deno",
    });
  });

  it("formats a command line", () => {
    expect(formatCommand({ args: ["add", "x"], command: "pnpm" })).toBe(
      "pnpm add x",
    );
  });
});

describe("labels", () => {
  it("describes framework and validator", () => {
    expect(describeTarget("fastify", "zod")).toBe("Fastify + Zod");
    expect(describeTarget("nextjs")).toBe("Next.js");
  });

  it("joins lists", () => {
    expect(joinList([])).toBe("");
    expect(joinList(["a"])).toBe("a");
    expect(joinList(["a", "b"])).toBe("a and b");
    expect(joinList(["a", "b", "c"])).toBe("a, b and c");
  });
});

describe("recipe file", () => {
  it("names the file after framework and validator, always .ts", () => {
    expect(recipeFilePath(getFrameworkRecipe("fastify", "zod"))).toBe(
      ".wthek/error-handling.fastify.zod.ts",
    );
    expect(recipeFilePath(getFrameworkRecipe("express"))).toBe(
      ".wthek/error-handling.express.ts",
    );
  });

  it("tells JavaScript projects how to use the TypeScript code", () => {
    const js = renderRecipeFile(getFrameworkRecipe("express"), "npm", false);
    expect(js).toContain(
      "// Nothing imports it. The code is TypeScript: drop the type annotations",
    );
    expect(js).toContain(
      "// into JavaScript, and use require() in place of import in CommonJS.",
    );
    expect(js).not.toContain("TypeScript skips");
    expect(renderRecipeFile(getFrameworkRecipe("express"))).toContain(
      "TypeScript skips the .wthek folder by default.",
    );
  });

  it("renders the recipe code under a comment header with the package manager's install step", () => {
    const recipe = getFrameworkRecipe("hono", "valibot");
    const content = renderRecipeFile(recipe, "pnpm");
    expect(content).toContain(`// ${recipe.description}`);
    expect(content).toContain(
      "//   1. Install dependencies: pnpm add @wthek/hono-middleware@^2.0.0 http-error-kit@^2.0.0 @wthek/valibot-transformer@^2.0.0",
    );
    expect(content).toContain(recipe.code);
    expect(content.endsWith("\n")).toBe(true);
  });

  it("uses npm by default", () => {
    expect(renderRecipeFile(getFrameworkRecipe("koa"))).toContain(
      "Install dependencies: npm install @wthek/koa-middleware@^2.0.0",
    );
  });
});

describe("agent rules", () => {
  it("renders a framework-specific block with optional references", () => {
    const block = renderRulesBlock(getFrameworkRecipe("express", "zod"), {
      recipeFile: ".wthek/x.ts",
      skillDir: ".agents/skills/wthek-error-handling",
    });
    const lines = block.split("\n");
    expect(lines[0]).toBe(RULES_BLOCK_START);
    expect(lines[lines.length - 1]).toBe(RULES_BLOCK_END);
    expect(block).toContain("(Express + Zod)");
    expect(block).toContain("handled centrally by `@wthek/express-middleware`");
    expect(block).toContain("The verified setup is in `.wthek/x.ts`.");
    expect(block).toContain("with `@wthek/zod-express-interceptor` instead");
    expect(block).toContain(
      "read `.agents/skills/wthek-error-handling/SKILL.md`",
    );
  });

  it("leaves out validator and file lines when they do not apply", () => {
    const block = renderRulesBlock(getFrameworkRecipe("fastify"));
    expect(block).not.toContain("validation errors");
    expect(block).not.toContain("verified setup");
    expect(block).not.toContain("SKILL.md");
  });

  const block = `${RULES_BLOCK_START}\nnew\n${RULES_BLOCK_END}`;

  it("creates the file content when there is none", () => {
    expect(upsertRulesBlock(undefined, block)).toBe(`${block}\n`);
    expect(upsertRulesBlock("  \n", block)).toBe(`${block}\n`);
  });

  it("appends after existing rules", () => {
    expect(upsertRulesBlock("mine", block)).toBe(`mine\n\n${block}\n`);
    expect(upsertRulesBlock("mine\n", block)).toBe(`mine\n\n${block}\n`);
  });

  it("replaces an earlier block in place, keeping the rest", () => {
    const existing = `before\n# >>> wthek old marker\nold\n${RULES_BLOCK_END}\nafter\n`;
    expect(upsertRulesBlock(existing, block)).toBe(`before\n${block}\nafter\n`);
  });

  it("appends when the old block has no end marker", () => {
    const existing = "# >>> wthek\nold";
    expect(upsertRulesBlock(existing, block)).toBe(`${existing}\n\n${block}\n`);
  });
});
