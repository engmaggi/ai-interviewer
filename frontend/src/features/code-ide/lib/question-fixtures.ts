/**
 * Per-question extras the question bank does not store: sample preview data,
 * a runnable starter when the bank only has a comment, or the provided code a
 * question works against. Questions not listed here use the bank as is.
 * Move these into the question bank once it has columns for them.
 */
export type QuestionFixture = {
  /** Replaces the bank's starter code. */
  starterCode?: string;
  /** Props passed to the solution component in the preview (React). */
  previewProps?: Record<string, unknown>;
  /** Replaces the hidden /App.js that mounts the solution (React). */
  previewApp?: string;
  /** Read-only files the candidate works against (e.g. the component under test). */
  providedFiles?: Record<string, string>;
};

const FIXTURES: Record<string, QuestionFixture> = {
  // React · "Build a searchable list": items {id, name}.
  "COD-04": {
    previewProps: {
      items: [
        { id: "1", name: "Alpha" },
        { id: "2", name: "Beta" },
        { id: "3", name: "Gamma" },
        { id: "4", name: "Delta" },
      ],
    },
  },

  // Performance · "Given a React list filter that recalculates on every render…".
  // The bank only has a comment, so give the slow component to optimise.
  "COD-07": {
    starterCode: `// Component receives items and query.
// The filter below runs on every render, even when items and query did not change.
// Optimise it. Watch the console: "filtering" should not log when you click
// "Re-render parent" in the preview.
export default function FilteredList({ items, query }) {
  console.log("filtering");
  const visible = items.filter((item) =>
    item.name.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <ul>
      {visible.slice(0, 50).map((item) => (
        <li key={item.id}>{item.name}</li>
      ))}
    </ul>
  );
}
`,
    previewApp: `import { useState } from "react";
import FilteredList from "./Solution";

const items = Array.from({ length: 5000 }, (_, i) => ({
  id: String(i),
  name: "Item " + i,
}));

export default function App() {
  const [query, setQuery] = useState("");
  const [renders, setRenders] = useState(0);

  return (
    <main style={{ fontFamily: "system-ui", padding: 16 }}>
      <input
        aria-label="Filter items"
        placeholder="Filter items"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <button onClick={() => setRenders((n) => n + 1)} style={{ marginLeft: 8 }}>
        Re-render parent ({renders})
      </button>
      <FilteredList items={items} query={query} />
    </main>
  );
}
`,
  },

  // Accessibility · "Implement accessible disclosure".
  "COD-08": {
    starterCode: `// Implement Disclosure component.
export default function Disclosure({ title, children }) {
  return null;
}
`,
    previewProps: {
      title: "Shipping details",
      children:
        "We ship worldwide within 3–5 business days. Returns are free for 30 days.",
    },
  },

  // Testing · "Write tests for valid submission, invalid email feedback and
  // keyboard interaction." The candidate tests this provided form.
  "COD-06": {
    starterCode: `import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom";

import SignupForm from "./SignupForm";

// Use the team's agreed React testing framework (Testing Library + Jest).
// SignupForm is provided (read-only): <SignupForm onSubmit={fn} />

test.todo("submits a valid email once");
test.todo("shows an error for an invalid email and does not submit");
test.todo("can be completed with the keyboard only");
`,
    providedFiles: {
      "/SignupForm.js": `import { useId, useState } from "react";

const EMAIL_PATTERN = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;

/** Accessible sign-up form under test. Calls onSubmit(email) for a valid email. */
export default function SignupForm({ onSubmit }) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(event) {
    event.preventDefault();
    if (!EMAIL_PATTERN.test(email)) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    onSubmit(email);
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <label htmlFor={id}>Email</label>
      <input
        id={id}
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? id + "-error" : undefined}
      />
      {error ? (
        <p id={id + "-error"} role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit">Sign up</button>
    </form>
  );
}
`,
    },
  },
};

export function getQuestionFixture(questionId: string): QuestionFixture {
  return FIXTURES[questionId] ?? {};
}
