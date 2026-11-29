"use client";

import { useState } from "react";

import { CodeIdeLazy } from "@/features/code-ide/components/code-ide-lazy";
import {
  PLAYGROUND_ITEMS,
  PLAYGROUND_QUESTION,
} from "@/features/code-ide/lib/playground-fixture";

// Stable identity: CodeIde resets the editor when its preview props change.
const PREVIEW_PROPS = { items: PLAYGROUND_ITEMS };

/** Local Sandpack playground for COD-04. Nothing is sent to the API. */
export default function AssessmentsPlaygroundPage() {
  const [isCaptured, setIsCaptured] = useState(false);

  return (
    <CodeIdeLazy
      question={PLAYGROUND_QUESTION}
      previewProps={PREVIEW_PROPS}
      onSubmit={(files) => {
        // Playground only: confirm the IDE can read the candidate's files.
        console.info("[playground submit]", files["/Solution.js"]);
        setIsCaptured(true);
      }}
    >
      {isCaptured && (
        <p className="text-body-sm text-success">
          Solution captured locally (playground — no server submit).
        </p>
      )}
    </CodeIdeLazy>
  );
}
