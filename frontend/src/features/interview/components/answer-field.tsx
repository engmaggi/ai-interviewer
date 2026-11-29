import { useId } from "react";

import { Label } from "@/components/ui/label";

import { MAX_ANSWER_LENGTH } from "../constants";

type AnswerFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function AnswerField({ label, value, onChange, ...props }: AnswerFieldProps) {
  const id = useId();

  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <textarea
        id={id}
        rows={6}
        maxLength={MAX_ANSWER_LENGTH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-control border border-input bg-card p-3 text-body-md outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:opacity-50"
        {...props}
      />
      <p className="text-[11px] text-muted-foreground">
        {value.length} / {MAX_ANSWER_LENGTH} characters
      </p>
    </div>
  );
}
