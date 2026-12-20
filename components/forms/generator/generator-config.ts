// components/forms/generator/generator-config.ts
import type { QuestionType } from "@/lib/validations/form-builder";

export const CHARS_PER_PAGE = 3000;

export interface PromptPreset {
  id: string;
  label: string;
  description: string;
  titleHint: string;
  questionCount: number;
  allowedTypes: QuestionType[];
  instructions: string;
}

export const PROMPT_PRESETS: PromptPreset[] = [
  {
    id: "client-intake",
    label: "Client Intake",
    description: "Scope, goals & preferences",
    titleHint: "New Client Intake & Coaching Goals",
    questionCount: 10,
    allowedTypes: ["likert", "multiple_choice", "dropdown", "text_input"],
    instructions:
      "Create a warm, welcoming intake form covering coaching scope/boundaries, current challenges, 90-day goals, and preferred coaching cadence/style. Use 1–5 scale questions for readiness and confidence, multiple choice/dropdown for preferences, and short open-ended prompts for goals.",
  },
  {
    id: "safety-check",
    label: "Safety Check-In",
    description: "Wellbeing & support screening",
    titleHint: "Client Wellbeing & Safety Screening",
    questionCount: 8,
    allowedTypes: ["likert", "multiple_choice", "text_input"],
    instructions:
      "Focus on emotional safety, stress bandwidth, current support systems, and whether clinical care or crisis resources are needed. Keep language calm, non-judgmental, and clearly non-clinical.",
  },
  {
    id: "burnout-readiness",
    label: "Readiness & Burnout",
    description: "Self-assessment scales",
    titleHint: "Readiness & Burnout Self-Assessment",
    questionCount: 8,
    allowedTypes: ["likert", "text_input"],
    instructions:
      "Create mostly 1–5 scale self-assessment questions measuring emotional regulation, stress triggers, boundaries, and personal accountability, plus 1–2 short reflection questions.",
  },
  {
    id: "session-feedback",
    label: "Session Feedback",
    description: "Quick post-session pulse",
    titleHint: "Post-Session Reflection & Feedback",
    questionCount: 6,
    allowedTypes: ["likert", "dropdown", "text_input"],
    instructions:
      "Keep it concise and quick to complete. Ask about clarity, feeling supported, biggest takeaway, and preferred focus for the next session.",
  },
];

export const QUESTION_TYPE_META: Record<
  QuestionType,
  { label: string; badgeClass: string }
> = {
  likert: {
    label: "Scale (1–5)",
    badgeClass: "border-sky-200/80 bg-sky-50 text-sky-900",
  },
  multiple_choice: {
    label: "Multiple Choice",
    badgeClass: "border-violet-200/80 bg-violet-50 text-violet-900",
  },
  dropdown: {
    label: "Dropdown",
    badgeClass: "border-emerald-200/80 bg-emerald-50 text-emerald-900",
  },
  text_input: {
    label: "Text Input",
    badgeClass: "border-stone-200/90 bg-stone-100 text-stone-700",
  },
};

export function formatPages(chars: number): string {
  if (chars === 0) return "0 pages";
  const pages = chars / CHARS_PER_PAGE;
  return pages < 1
    ? "< 1 page"
    : `~${pages.toFixed(1).replace(/\.0$/, "")} ${pages < 1.5 ? "page" : "pages"}`;
}

export function compileInstructions(
  freeText: string,
  selectedTopics: string[]
): string {
  const parts: string[] = [];
  if (selectedTopics.length > 0) {
    parts.push(
      `Prioritize these specific topics:\n${selectedTopics.map((t) => `- ${t}`).join("\n")}`
    );
  }
  if (freeText.trim()) {
    parts.push(freeText.trim());
  }
  return parts.join("\n\n");
}