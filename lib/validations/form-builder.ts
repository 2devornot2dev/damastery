// lib/validations/form-builder.ts
import { z } from "zod";

export const MAX_TOTAL_DOCUMENT_CHARS = 60_000; // ~15-20 dense pages total
export const MAX_DOCUMENTS_PER_BUILD = 5;

export const questionTypeSchema = z.enum([
  "likert",
  "multiple_choice",
  "dropdown",
  "text_input",
]);

export const formQuestionSchema = z.object({
  id: z.string().min(1),
  type: questionTypeSchema,
  label: z.string().min(1),
  description: z.string().nullable().optional(),
  required: z.boolean().default(true),

  // For multiple_choice & dropdown
  options: z.array(z.string().min(1)).nullable().optional(),

  // For likert (1-5)
  scaleMin: z.number().int().nullable().optional(),
  scaleMax: z.number().int().nullable().optional(),
  scaleMinLabel: z.string().nullable().optional(),
  scaleMaxLabel: z.string().nullable().optional(),

  // Grounding metadata (helps admin review the draft)
  sourceDocumentTitle: z.string().nullable().optional(),
  sourceQuote: z.string().nullable().optional(),
});

export const generatedFormSchema = z.object({
  title: z.string().min(1),
  description: z.string().default(""),
  questions: z.array(formQuestionSchema).min(1),
});

export const triggerFormBuilderSchema = z.object({
  documentIds: z
    .array(z.string().cuid())
    .min(1, "Select at least one document")
    .max(MAX_DOCUMENTS_PER_BUILD, `Max ${MAX_DOCUMENTS_PER_BUILD} documents per build`),
  instructions: z.string().max(2000).optional().default(""),
  titleHint: z.string().max(120).optional(),
  targetQuestionCount: z.number().int().min(3).max(40).optional(),
  allowedTypes: z
    .array(questionTypeSchema)
    .min(1)
    .optional()
    .default(["likert", "multiple_choice", "dropdown", "text_input"]),
});

export const formBuilderWebhookPayloadSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("COMPLETED"),
    form: generatedFormSchema,
    qa: z
      .object({
        passed: z.boolean(),
        issues: z.array(z.string()).default([]),
        model: z.string().optional(),
      })
      .optional(),
  }),
  z.object({
    status: z.literal("FAILED"),
    error: z.string(),
  }),
]);

export const previewFormInputSchema = z.object({
  documentIds: z.array(z.string().cuid()).min(1).max(MAX_DOCUMENTS_PER_BUILD),
  instructions: z.string().max(2000).optional().default(""),
  titleHint: z.string().max(120).optional(),
  allowedTypes: z
    .array(questionTypeSchema)
    .min(1)
    .optional()
    .default(["likert", "multiple_choice", "dropdown", "text_input"]),
});

export const formPreviewSchema = z.object({
  suggestedTitle: z.string(),
  angleSummary: z.string(), // 1-sentence plain-English explanation of what the full form will focus on
  detectedTopics: z.array(z.string()).max(8),
  sampleQuestions: z
    .array(
      z.object({
        type: questionTypeSchema,
        label: z.string(),
        detail: z.string().nullable().optional(), // e.g., "1 = Strongly Disagree ... 5 = Strongly Agree" or "Options: A, B, C"
        whyFromDoc: z.string().nullable().optional(), // short phrase explaining which part of the doc inspired it
      })
    )
    .min(1)
    .max(5),
});

export type FormPreview = z.infer<typeof formPreviewSchema>;
export type QuestionType = z.infer<typeof questionTypeSchema>;
export type FormQuestion = z.infer<typeof formQuestionSchema>;
export type GeneratedForm = z.infer<typeof generatedFormSchema>;
export type TriggerFormBuilderInput = z.infer<typeof triggerFormBuilderSchema>;
export type FormBuilderWebhookPayload = z.infer<typeof formBuilderWebhookPayloadSchema>;