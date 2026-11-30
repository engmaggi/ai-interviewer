"use client";

import { useState } from "react";
import {
  SandpackCodeEditor,
  SandpackConsole,
  SandpackLayout,
  SandpackPreview,
  SandpackProvider,
  SandpackTests,
  useSandpack,
} from "@codesandbox/sandpack-react";

import { Button } from "@/components/ui/button";

import {
  buildSubmission,
  getSandboxSetup,
  type SandboxSetup,
} from "../lib/sandbox-setup";
import type { CodingQuestion } from "../types";
import { QuestionPrompt } from "./question-prompt";

export type CodeIdeProps = {
  question: CodingQuestion;
  /**
   * Receives the submitted code: the candidate's files (helper files such as
   * the playground are left out) plus any provided files, labelled.
   */
  onSubmit?: SubmitHandler;
  /** Shown after a successful submit. */
  submittedMessage?: string;
  /** Label of the submit button. */
  submitLabel?: string;
};

type SubmitHandler = (
  submission: string,
  files: Record<string, string>,
) => Promise<boolean | void> | void;

const EDITOR_HEIGHT = 420;

/**
 * Browser IDE: prompt + Sandpack editor for one coding question. The output
 * panel depends on the question: a live preview (React, HTML/CSS), a console
 * (plain JS/TS functions) or Jest results (testing questions).
 */
export function CodeIde({
  question,
  onSubmit,
  submittedMessage = "Solution submitted.",
  submitLabel = "Submit solution",
}: CodeIdeProps) {
  const setup = getSandboxSetup(question);
  const [resetKey, setResetKey] = useState(0);

  return (
    <div className="flex flex-col gap-6">
      <QuestionPrompt question={question} />

      <SandpackProvider
        key={resetKey}
        template={setup.template}
        theme="light"
        files={setup.files}
        customSetup={
          setup.dependencies ? { dependencies: setup.dependencies } : undefined
        }
        options={{
          autorun: true,
          recompileMode: "delayed",
          recompileDelay: 400,
        }}
      >
        <div className="overflow-hidden rounded-control border border-border">
          <SandpackLayout>
            <SandpackCodeEditor
              showTabs
              showLineNumbers
              showInlineErrors
              style={{ height: EDITOR_HEIGHT }}
            />
            <OutputPanel output={setup.output} />
          </SandpackLayout>
        </div>

        {setup.output === "preview" ? (
          <div className="mt-3 overflow-hidden rounded-control border border-border bg-card">
            <SandpackConsole style={{ height: 140 }} />
          </div>
        ) : null}

        <IdeActions
          setup={setup}
          submittedMessage={submittedMessage}
          submitLabel={submitLabel}
          onReset={() => setResetKey((key) => key + 1)}
          onSubmit={onSubmit}
        />
      </SandpackProvider>
    </div>
  );
}

function OutputPanel({ output }: { output: SandboxSetup["output"] }) {
  if (output === "preview") {
    return (
      <SandpackPreview
        showOpenInCodeSandbox={false}
        showRefreshButton
        style={{ height: EDITOR_HEIGHT }}
      />
    );
  }

  if (output === "tests") {
    return (
      <SandpackTests
        watchMode
        showVerboseButton
        showWatchButton
        style={{ height: EDITOR_HEIGHT }}
      />
    );
  }

  // No UI to preview: run the code in a hidden client and show its output.
  return (
    <SandpackConsole
      standalone
      showSyntaxError
      showRestartButton
      style={{ height: EDITOR_HEIGHT }}
    />
  );
}

function IdeActions({
  setup,
  submittedMessage,
  submitLabel,
  onReset,
  onSubmit,
}: {
  setup: SandboxSetup;
  submittedMessage: string;
  submitLabel: string;
  onReset: () => void;
  onSubmit?: SubmitHandler;
}) {
  const { sandpack } = useSandpack();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    const files: Record<string, string> = {};

    for (const [path, file] of Object.entries(sandpack.files)) {
      files[path] = file.code;
    }

    setSubmitting(true);
    setSubmitted(false);

    try {
      const success = await onSubmit?.(buildSubmission(setup, files), files);
      setSubmitted(success !== false);
    } finally {
      setSubmitting(false);
    }
  }

  function handleReset() {
    setSubmitted(false);
    onReset();
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <Button type="button" variant="outline" onClick={handleReset}>
        Reset
      </Button>

      <Button type="button" onClick={handleSubmit} disabled={submitting}>
        {submitting ? "Saving…" : submitLabel}
      </Button>

      {submitted && (
        <p className="text-body-sm text-success" role="status">
          {submittedMessage}
        </p>
      )}
    </div>
  );
}
