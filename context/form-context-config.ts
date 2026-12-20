// context/form-context-config.ts
import type { FormQuestion, QuestionType } from "@/lib/validations/form-builder";

export type FormTemplateStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface FormQaMeta {
  passed: boolean;
  issues: string[];
  model?: string;
}

export interface EditableForm {
  id: string;
  key: string;
  title: string;
  description: string;
  status: FormTemplateStatus;
  active: boolean;
  questions: FormQuestion[];
  qaMeta: FormQaMeta | null;
  sourceTaskId?: string | null;
  updatedAt?: string;
}

export interface FormEditorState {
  form: EditableForm;
  /** Snapshot from DB — used to reset unsaved changes */
  savedSnapshot: EditableForm;
  activeQuestionId: string | null;
  isPreviewMode: boolean;
  isDirty: boolean;
  isSaving: boolean;
  isPublishing: boolean;
  error: string | null;
  lastSavedAt: string | null;
}

export const QUESTION_TYPE_OPTIONS: {
  value: QuestionType;
  label: string;
  shortDesc: string;
}[] = [
  { value: "likert", label: "Scale (1–5)", shortDesc: "Agreement / rating scale" },
  { value: "multiple_choice", label: "Multiple Choice", shortDesc: "Pick from options" },
  { value: "dropdown", label: "Dropdown", shortDesc: "Compact select list" },
  { value: "text_input", label: "Text Input", shortDesc: "Free-form answer" },
];

export const DEFAULT_LIKERT_CONFIG = {
  scaleMin: 1,
  scaleMax: 5,
  scaleMinLabel: "Strongly Disagree",
  scaleMaxLabel: "Strongly Agree",
} as const;

export const DEFAULT_OPTIONS = ["Option 1", "Option 2", "Option 3"];

export function createQuestionId(): string {
  return `q_${crypto.randomUUID().slice(0, 8)}`;
}

export function createDefaultQuestion(type: QuestionType = "text_input"): FormQuestion {
  const base: FormQuestion = {
    id: createQuestionId(),
    type,
    label: "Untitled question",
    description: null,
    required: true,
    options: null,
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
    sourceDocumentTitle: null,
    sourceQuote: null,
  };

  if (type === "likert") {
    return { ...base, ...DEFAULT_LIKERT_CONFIG };
  }

  if (type === "multiple_choice" || type === "dropdown") {
    return { ...base, options: [...DEFAULT_OPTIONS] };
  }

  return base;
}

/**
 * Switches a question's type while keeping options when swapping
 * between multiple_choice <-> dropdown and clearing irrelevant fields.
 */
export function convertQuestionType(
  question: FormQuestion,
  nextType: QuestionType
): FormQuestion {
  if (question.type === nextType) return question;

  if (nextType === "likert") {
    return {
      ...question,
      type: nextType,
      options: null,
      ...DEFAULT_LIKERT_CONFIG,
    };
  }

  if (nextType === "multiple_choice" || nextType === "dropdown") {
    const existingOptions =
      question.options && question.options.length >= 2
        ? question.options
        : [...DEFAULT_OPTIONS];

    return {
      ...question,
      type: nextType,
      options: existingOptions,
      scaleMin: null,
      scaleMax: null,
      scaleMinLabel: null,
      scaleMaxLabel: null,
    };
  }

  return {
    ...question,
    type: "text_input",
    options: null,
    scaleMin: null,
    scaleMax: null,
    scaleMinLabel: null,
    scaleMaxLabel: null,
  };
}

export type FormEditorAction =
  | { type: "SET_TITLE"; payload: string }
  | { type: "SET_DESCRIPTION"; payload: string }
  | { type: "ADD_QUESTION"; payload: { questionType?: QuestionType; afterId?: string } }
  | { type: "UPDATE_QUESTION"; payload: { id: string; patch: Partial<FormQuestion> } }
  | { type: "CHANGE_QUESTION_TYPE"; payload: { id: string; nextType: QuestionType } }
  | { type: "REMOVE_QUESTION"; payload: { id: string } }
  | { type: "DUPLICATE_QUESTION"; payload: { id: string } }
  | { type: "REORDER_QUESTIONS"; payload: { fromIndex: number; toIndex: number } }
  | { type: "ADD_OPTION"; payload: { questionId: string; label?: string } }
  | { type: "UPDATE_OPTION"; payload: { questionId: string; index: number; value: string } }
  | { type: "REMOVE_OPTION"; payload: { questionId: string; index: number } }
  | { type: "SELECT_QUESTION"; payload: string | null }
  | { type: "SET_PREVIEW_MODE"; payload: boolean }
  | { type: "SET_SAVING"; payload: boolean }
  | { type: "SET_PUBLISHING"; payload: boolean }
  | { type: "SET_ERROR"; payload: string | null }
  | { type: "MARK_SAVED"; payload: EditableForm }
  | { type: "RESET"; payload?: EditableForm };

export function createInitialState(initialForm: EditableForm): FormEditorState {
  return {
    form: initialForm,
    savedSnapshot: initialForm,
    activeQuestionId: initialForm.questions[0]?.id ?? null,
    isPreviewMode: false,
    isDirty: false,
    isSaving: false,
    isPublishing: false,
    error: null,
    lastSavedAt: initialForm.updatedAt ?? null,
  };
}

function updateQuestions(
  state: FormEditorState,
  updater: (questions: FormQuestion[]) => FormQuestion[],
  nextActiveId?: string | null
): FormEditorState {
  return {
    ...state,
    form: {
      ...state.form,
      questions: updater(state.form.questions),
    },
    activeQuestionId:
      nextActiveId !== undefined ? nextActiveId : state.activeQuestionId,
    isDirty: true,
    error: null,
  };
}

export function formEditorReducer(
  state: FormEditorState,
  action: FormEditorAction
): FormEditorState {
  switch (action.type) {
    case "SET_TITLE":
      return {
        ...state,
        form: { ...state.form, title: action.payload },
        isDirty: true,
        error: null,
      };

    case "SET_DESCRIPTION":
      return {
        ...state,
        form: { ...state.form, description: action.payload },
        isDirty: true,
        error: null,
      };

    case "ADD_QUESTION": {
      const next = createDefaultQuestion(action.payload.questionType ?? "text_input");
      const { afterId } = action.payload;

      return updateQuestions(
        state,
        (questions) => {
          if (!afterId) return [...questions, next];
          const idx = questions.findIndex((q) => q.id === afterId);
          if (idx === -1) return [...questions, next];
          return [...questions.slice(0, idx + 1), next, ...questions.slice(idx + 1)];
        },
        next.id
      );
    }

    case "UPDATE_QUESTION":
      return updateQuestions(state, (questions) =>
        questions.map((q) =>
          q.id === action.payload.id ? { ...q, ...action.payload.patch } : q
        )
      );

    case "CHANGE_QUESTION_TYPE":
      return updateQuestions(state, (questions) =>
        questions.map((q) =>
          q.id === action.payload.id
            ? convertQuestionType(q, action.payload.nextType)
            : q
        )
      );

    case "REMOVE_QUESTION": {
      const idx = state.form.questions.findIndex((q) => q.id === action.payload.id);
      if (idx === -1) return state;

      const remaining = state.form.questions.filter((q) => q.id !== action.payload.id);
      const nextActive =
        state.activeQuestionId === action.payload.id
          ? remaining[idx]?.id ?? remaining[idx - 1]?.id ?? null
          : state.activeQuestionId;

      return updateQuestions(state, () => remaining, nextActive);
    }

    case "DUPLICATE_QUESTION": {
      const idx = state.form.questions.findIndex((q) => q.id === action.payload.id);
      if (idx === -1) return state;

      const source = state.form.questions[idx];
      const copy: FormQuestion = {
        ...source,
        id: createQuestionId(),
        label: `${source.label} (copy)`,
        options: source.options ? [...source.options] : null,
      };

      return updateQuestions(
        state,
        (questions) => [
          ...questions.slice(0, idx + 1),
          copy,
          ...questions.slice(idx + 1),
        ],
        copy.id
      );
    }

    case "REORDER_QUESTIONS": {
      const { fromIndex, toIndex } = action.payload;
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= state.form.questions.length ||
        toIndex >= state.form.questions.length
      ) {
        return state;
      }

      return updateQuestions(state, (questions) => {
        const next = [...questions];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
    }

    case "ADD_OPTION":
      return updateQuestions(state, (questions) =>
        questions.map((q) => {
          if (q.id !== action.payload.questionId) return q;
          const current = q.options ?? [];
          const nextLabel = action.payload.label ?? `Option ${current.length + 1}`;
          return { ...q, options: [...current, nextLabel] };
        })
      );

    case "UPDATE_OPTION":
      return updateQuestions(state, (questions) =>
        questions.map((q) => {
          if (q.id !== action.payload.questionId || !q.options) return q;
          const next = [...q.options];
          next[action.payload.index] = action.payload.value;
          return { ...q, options: next };
        })
      );

    case "REMOVE_OPTION":
      return updateQuestions(state, (questions) =>
        questions.map((q) => {
          if (q.id !== action.payload.questionId || !q.options) return q;
          // Keep minimum 2 options for multiple_choice / dropdown
          if (q.options.length <= 2) return q;
          return {
            ...q,
            options: q.options.filter((_, idx) => idx !== action.payload.index),
          };
        })
      );

    case "SELECT_QUESTION":
      return { ...state, activeQuestionId: action.payload };

    case "SET_PREVIEW_MODE":
      return { ...state, isPreviewMode: action.payload };

    case "SET_SAVING":
      return { ...state, isSaving: action.payload };

    case "SET_PUBLISHING":
      return { ...state, isPublishing: action.payload };

    case "SET_ERROR":
      return { ...state, error: action.payload };

    case "MARK_SAVED":
      return {
        ...state,
        form: action.payload,
        savedSnapshot: action.payload,
        isDirty: false,
        isSaving: false,
        isPublishing: false,
        error: null,
        lastSavedAt: new Date().toISOString(),
      };

    case "RESET": {
      const target = action.payload ?? state.savedSnapshot;
      return {
        ...state,
        form: target,
        savedSnapshot: target,
        activeQuestionId: target.questions[0]?.id ?? null,
        isDirty: false,
        error: null,
      };
    }

    default:
      return state;
  }
}