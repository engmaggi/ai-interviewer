import type { CodingQuestion, SandpackFiles } from "../types";
import { getQuestionFixture, type QuestionFixture } from "./question-fixtures";

export type SandboxTemplate = "react" | "vanilla" | "vanilla-ts" | "static";

/** How one coding question runs in the browser IDE. */
export type SandboxSetup = {
  template: SandboxTemplate;
  files: SandpackFiles;
  /** npm packages added to the template (e.g. Testing Library). */
  dependencies?: Record<string, string>;
  /** Files the candidate writes. These are submitted, in this order. */
  solutionPaths: string[];
  /** Read-only files sent along for context (e.g. the component under test). */
  contextPaths?: string[];
  /**
   * `preview` = live page/component · `console` = run output only (plain functions)
   * · `tests` = Jest results (testing questions).
   */
  output: "preview" | "console" | "tests";
};

/**
 * Picks the Sandpack environment for a question by its topic.
 * Question-specific starters and preview data come from question-fixtures.ts.
 */
export function getSandboxSetup(question: CodingQuestion): SandboxSetup {
  const fixture = getQuestionFixture(question.questionId);
  const starter = (fixture.starterCode ?? question.starterCode ?? "").trim();

  switch (question.topic.code) {
    case "javascript":
      return scriptSetup(question, starter, "js");
    case "typescript":
      return scriptSetup(question, starter, "ts");
    case "html_css":
      return staticSetup(question, starter);
    case "testing":
      return testingSetup(starter, fixture);
    default:
      // react, performance, accessibility, … are React components.
      return reactSetup(starter, fixture);
  }
}

/** Joins the submitted files into the code sent for review. */
export function buildSubmission(
  setup: SandboxSetup,
  files: Record<string, string>,
): string {
  const { solutionPaths, contextPaths = [] } = setup;
  if (solutionPaths.length === 1 && contextPaths.length === 0) {
    return files[solutionPaths[0]] ?? "";
  }

  const section = (path: string, note = "") =>
    `/* ===== ${path.slice(1)}${note} ===== */\n${(files[path] ?? "").trim()}`;
  return [
    ...solutionPaths.map((path) => section(path)),
    ...contextPaths.map((path) =>
      section(path, " (provided, not written by the candidate)"),
    ),
  ].join("\n\n");
}

/* ---------- React components: /Solution.js mounted by a hidden /App.js ---------- */

function reactSetup(starter: string, fixture: QuestionFixture): SandboxSetup {
  const previewApp =
    fixture.previewApp ??
    `import Solution from "./Solution";

const previewProps = ${JSON.stringify(fixture.previewProps ?? {}, null, 2)};

export default function App() {
  return (
    <main style={{ fontFamily: "system-ui", padding: 16 }}>
      <Solution {...previewProps} />
    </main>
  );
}
`;

  return {
    template: "react",
    solutionPaths: ["/Solution.js"],
    output: "preview",
    files: {
      "/Solution.js": {
        code: ensureDefaultExport(
          starter || "export default function Solution() {\n  return null;\n}",
        ),
        active: true,
      },
      "/App.js": { code: previewApp, hidden: true, readOnly: true },
    },
  };
}

/** Sandpack needs a default export so `/App.js` can import the solution. */
function ensureDefaultExport(code: string): string {
  if (/\bexport\s+default\b/.test(code)) return `${code.trim()}\n`;

  const named = code.match(/(?:function|const|class)\s+([A-Z][A-Za-z0-9_]*)/);
  if (named) {
    return `${code.trim()}\n\nexport default ${named[1]};\n`;
  }

  // Only a comment: give a component to start from, so the preview can mount it.
  return `${code.trim()}\nexport default function Solution() {\n  return null;\n}\n`;
}

/* ---------- Plain functions: solution + a scratch playground, output in the console ---------- */

/** Top-level functions, variables and classes the starter declares. */
function declaredNames(code: string): string[] {
  const names = new Set<string>();
  const declaration =
    /^(?:export\s+)?(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm;
  for (const match of code.matchAll(declaration)) names.add(match[1]);
  return [...names];
}

function scriptSetup(
  question: CodingQuestion,
  starter: string,
  ext: "js" | "ts",
): SandboxSetup {
  const code = starter || "// Write your solution here.";
  const names = declaredNames(code);
  const alreadyExports = /\bexport\b/.test(code);

  const solution =
    names.length > 0 && !alreadyExports
      ? `${code}\n\n// Keep this export: playground.${ext} imports your code from here.\nexport { ${names.join(", ")} };\n`
      : `${code}\n`;

  const example = question.visibleExample
    ? `// Example from the task: ${question.visibleExample.replace(/\s*\n\s*/g, " ")}\n`
    : "";

  const playground =
    names.length > 0
      ? `import { ${names.join(", ")} } from "./solution";

// Try your solution here. Output appears in the console.
// Only solution.${ext} is submitted.
${example}
console.log(typeof ${names[0]} === "function" ? "${names[0]} is ready" : ${names[0]});
`
      : `import * as solution from "./solution";

// Export what you write in solution.${ext}, then try it here.
// Output appears in the console. Only solution.${ext} is submitted.
${example}
console.log(Object.keys(solution));
`;

  return {
    template: ext === "ts" ? "vanilla-ts" : "vanilla",
    solutionPaths: [`/solution.${ext}`],
    output: "console",
    files: {
      [`/solution.${ext}`]: { code: solution, active: true },
      [`/playground.${ext}`]: { code: playground },
      // The template's entry file: just runs the playground.
      [`/index.${ext}`]: {
        code: `import "./playground";\n`,
        hidden: true,
        readOnly: true,
      },
    },
  };
}

/* ---------- HTML/CSS: index.html + styles.css with a live page preview ---------- */

function staticSetup(question: CodingQuestion, starter: string): SandboxSetup {
  const body = starter || "<!-- Write your markup here. -->";
  const html = /<html[\s>]/i.test(body)
    ? body
    : `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${question.title}</title>
    <link rel="stylesheet" href="/styles.css" />
  </head>
  <body>
    ${body}
  </body>
</html>
`;

  return {
    template: "static",
    solutionPaths: ["/index.html", "/styles.css"],
    output: "preview",
    files: {
      "/index.html": { code: html, active: true },
      "/styles.css": {
        code: `/* ${question.prompt} */\n`,
      },
    },
  };
}

/* ---------- Testing: the candidate's test file runs against a provided component ---------- */

const TESTING_DEPENDENCIES = {
  "@testing-library/react": "^16.1.0",
  "@testing-library/dom": "^10.4.0",
  "@testing-library/user-event": "^14.5.2",
  "@testing-library/jest-dom": "^6.6.3",
};

function testingSetup(starter: string, fixture: QuestionFixture): SandboxSetup {
  const provided = fixture.providedFiles ?? {};
  const files: SandpackFiles = {
    "/SignupForm.test.js": {
      code: `${starter || "// Write your tests here."}\n`,
      active: true,
    },
  };
  for (const [path, code] of Object.entries(provided)) {
    files[path] = { code, readOnly: true };
  }

  return {
    template: "react",
    dependencies: TESTING_DEPENDENCIES,
    solutionPaths: ["/SignupForm.test.js"],
    contextPaths: Object.keys(provided),
    output: "tests",
    files,
  };
}
