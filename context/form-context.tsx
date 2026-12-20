// context/form-context.tsx
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import type { FormQuestion, QuestionType } from "@/lib/validations/form-builder";
import {
  createInitialState,
  formEditorReducer,
  type EditableForm,
  type FormEditorState,
} from "./form-context-config";

interface FormEditorContextValue {
  state: FormEditorState;
  activeQuestion: FormQuestion | null;

  // Form meta
  setTitle: (title: string) => void;
  setDescription: (description: string) => void;

  // Questions
  addQuestion: (questionType?: QuestionType, afterId?: string) => void;
  updateQuestion: (id: string, patch: Partial<FormQuestion>) => void;
  changeQuestionType: (id: string, nextType: QuestionType) => void;
  removeQuestion: (id: string) => void;
  duplicateQuestion: (id: string) => void;
  moveQuestion: (id: string, direction: "up" | "down") => void;
  reorderQuestions: (fromIndex: number, toIndex: number) => void;

  // Options (multiple_choice & dropdown)
  addOption: (questionId: string, label?: string) => void;
  updateOption: (questionId: string, index: number, value: string) => void;
  removeOption: (questionId: string, index: number) => void;

  // UI & lifecycle
  selectQuestion: (id: string | null) => void;
  setPreviewMode: (preview: boolean) => void;
  setSaving: (saving: boolean) => void;
  setPublishing: (publishing: boolean) => void;
  setError: (error: string | null) => void;
  markSaved: (savedForm: EditableForm) => void;
  reset: (nextForm?: EditableForm) => void;
}

const FormEditorContext = createContext<FormEditorContextValue | null>(null);

export function FormEditorProvider({
  initialForm,
  children,
}: {
  initialForm: EditableForm;
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(
    formEditorReducer,
    initialForm,
    createInitialState
  );

  const setTitle = useCallback((payload: string) => {
    dispatch({ type: "SET_TITLE", payload });
  }, []);

  const setDescription = useCallback((payload: string) => {
    dispatch({ type: "SET_DESCRIPTION", payload });
  }, []);

  const addQuestion = useCallback((questionType?: QuestionType, afterId?: string) => {
    dispatch({ type: "ADD_QUESTION", payload: { questionType, afterId } });
  }, []);

  const updateQuestion = useCallback((id: string, patch: Partial<FormQuestion>) => {
    dispatch({ type: "UPDATE_QUESTION", payload: { id, patch } });
  }, []);

  const changeQuestionType = useCallback((id: string, nextType: QuestionType) => {
    dispatch({ type: "CHANGE_QUESTION_TYPE", payload: { id, nextType } });
  }, []);

  const removeQuestion = useCallback((id: string) => {
    dispatch({ type: "REMOVE_QUESTION", payload: { id } });
  }, []);

  const duplicateQuestion = useCallback((id: string) => {
    dispatch({ type: "DUPLICATE_QUESTION", payload: { id } });
  }, []);

  const reorderQuestions = useCallback((fromIndex: number, toIndex: number) => {
    dispatch({ type: "REORDER_QUESTIONS", payload: { fromIndex, toIndex } });
  }, []);

  const moveQuestion = useCallback(
    (id: string, direction: "up" | "down") => {
      const idx = state.form.questions.findIndex((q) => q.id === id);
      if (idx === -1) return;
      const target = direction === "up" ? idx - 1 : idx + 1;
      dispatch({
        type: "REORDER_QUESTIONS",
        payload: { fromIndex: idx, toIndex: target },
      });
    },
    [state.form.questions]
  );

  const addOption = useCallback((questionId: string, label?: string) => {
    dispatch({ type: "ADD_OPTION", payload: { questionId, label } });
  }, []);

  const updateOption = useCallback(
    (questionId: string, index: number, value: string) => {
      dispatch({ type: "UPDATE_OPTION", payload: { questionId, index, value } });
    },
    []
  );

  const removeOption = useCallback((questionId: string, index: number) => {
    dispatch({ type: "REMOVE_OPTION", payload: { questionId, index } });
  }, []);

  const selectQuestion = useCallback((payload: string | null) => {
    dispatch({ type: "SELECT_QUESTION", payload });
  }, []);

  const setPreviewMode = useCallback((payload: boolean) => {
    dispatch({ type: "SET_PREVIEW_MODE", payload });
  }, []);

  const setSaving = useCallback((payload: boolean) => {
    dispatch({ type: "SET_SAVING", payload });
  }, []);

  const setPublishing = useCallback((payload: boolean) => {
    dispatch({ type: "SET_PUBLISHING", payload });
  }, []);

  const setError = useCallback((payload: string | null) => {
    dispatch({ type: "SET_ERROR", payload });
  }, []);

  const markSaved = useCallback((payload: EditableForm) => {
    dispatch({ type: "MARK_SAVED", payload });
  }, []);

  const reset = useCallback((payload?: EditableForm) => {
    dispatch({ type: "RESET", payload });
  }, []);

  const activeQuestion = useMemo(
    () =>
      state.form.questions.find((q) => q.id === state.activeQuestionId) ?? null,
    [state.form.questions, state.activeQuestionId]
  );

  const value = useMemo<FormEditorContextValue>(
    () => ({
      state,
      activeQuestion,
      setTitle,
      setDescription,
      addQuestion,
      updateQuestion,
      changeQuestionType,
      removeQuestion,
      duplicateQuestion,
      moveQuestion,
      reorderQuestions,
      addOption,
      updateOption,
      removeOption,
      selectQuestion,
      setPreviewMode,
      setSaving,
      setPublishing,
      setError,
      markSaved,
      reset,
    }),
    [
      state,
      activeQuestion,
      setTitle,
      setDescription,
      addQuestion,
      updateQuestion,
      changeQuestionType,
      removeQuestion,
      duplicateQuestion,
      moveQuestion,
      reorderQuestions,
      addOption,
      updateOption,
      removeOption,
      selectQuestion,
      setPreviewMode,
      setSaving,
      setPublishing,
      setError,
      markSaved,
      reset,
    ]
  );

  return (
    <FormEditorContext.Provider value={value}>
      {children}
    </FormEditorContext.Provider>
  );
}

export function useFormEditor(): FormEditorContextValue {
  const ctx = useContext(FormEditorContext);
  if (!ctx) {
    throw new Error("useFormEditor must be used inside <FormEditorProvider>");
  }
  return ctx;
}