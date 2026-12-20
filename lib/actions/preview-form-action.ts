// lib/actions/preview-form-action.ts
"use server";

import { requireAdmin } from "@/lib/auth-guard";
import { prisma } from "@/lib/prisma";
import {
  formPreviewSchema,
  previewFormInputSchema,
  type FormPreview,
} from "@/lib/validations/form-builder";

const HIVE_URL =
  process.env.LLM_BASE_URL ?? "https://api-cdn.thehive.ai/api/v3/chat/completions";
const HIVE_MODEL =
  process.env.LLM_MODEL ?? "deepseek-ai/deepseek-v4.1-flash-1017";
const MAX_PREVIEW_CHARS = 16_000; // keep preview fast & cheap

function extractJson(raw: string): unknown {
  let text = raw.trim();
  if (text.startsWith("```json")) text = text.slice(7);
  else if (text.startsWith("```")) text = text.slice(3);
  if (text.endsWith("```")) text = text.slice(0, -3);
  text = text.trim();

  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON.");
  }
}

export async function previewFormAction(rawInput: {
  documentIds: string[];
  instructions?: string;
  titleHint?: string;
  allowedTypes?: string[];
}): Promise<
  { ok: true; preview: FormPreview } | { ok: false; error: string }
> {
  try {
    await requireAdmin();

    const apiKey = process.env.HIVE_API_KEY;
    if (!apiKey) {
      return { ok: false, error: "HIVE_API_KEY is missing on Vercel." };
    }

    const parsedInput = previewFormInputSchema.safeParse(rawInput);
    if (!parsedInput.success) {
      return { ok: false, error: "Select at least one document to preview." };
    }

    const input = parsedInput.data;

    const docs = await prisma.document.findMany({
      where: { id: { in: input.documentIds } },
      select: { title: true, content: true },
    });

    if (docs.length === 0) {
      return { ok: false, error: "No matching documents found." };
    }

    // Concatenate docs and cap length for fast preview
    let remaining = MAX_PREVIEW_CHARS;
    const docSnippets: string[] = [];
    for (const d of docs) {
      if (remaining <= 0) break;
      const slice = d.content.slice(0, remaining);
      docSnippets.push(`=== ${d.title} ===\n${slice}`);
      remaining -= slice.length;
    }

    const systemPrompt = `You are a form design assistant giving a FAST PREVIEW before generating a full form.
Read the document(s) and any admin guidance, then return ONLY valid JSON (no markdown, no commentary):
{
  "suggestedTitle": "short form title",
  "angleSummary": "1 short sentence describing the tone and focus of the full form",
  "detectedTopics": ["up to 6 concise topic labels found in the document"],
  "sampleQuestions": [
    {
      "type": "likert | multiple_choice | dropdown | text_input",
      "label": "actual example question wording",
      "detail": "brief preview of options or scale (e.g. '1 = Strongly Disagree to 5 = Strongly Agree' or 'Options: Weekly, Bi-weekly, Monthly')",
      "whyFromDoc": "short reason referencing the document section"
    }
  ]
}
Return 3 to 4 sampleQuestions using only the allowedTypes. Make them concrete and directly useful so the user can judge the style immediately.`;

    const userPrompt = [
      `Allowed question types: ${input.allowedTypes.join(", ")}`,
      input.titleHint ? `Title hint: ${input.titleHint}` : "",
      input.instructions
        ? `Admin guidance:\n${input.instructions}`
        : "Admin guidance: (none provided — infer the most useful form angle from the documents)",
      `Source documents:\n${docSnippets.join("\n\n")}`,
    ]
      .filter(Boolean)
      .join("\n\n");

    const res = await fetch(HIVE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: HIVE_MODEL,
        stream: false,
        max_tokens: 900,
        temperature: 0.4,
        reasoning_effort: "none",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      }),
      signal: AbortSignal.timeout(25_000),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error("[previewFormAction] Hive error:", res.status, errText);
      return { ok: false, error: `Preview failed (${res.status}).` };
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      return { ok: false, error: "Preview returned an empty response." };
    }

    const json = extractJson(content);
    const validated = formPreviewSchema.safeParse(json);
    if (!validated.success) {
      console.error("[previewFormAction] Schema mismatch:", validated.error.flatten());
      return { ok: false, error: "Preview format was invalid. Try again." };
    }

    return { ok: true, preview: validated.data };
  } catch (err) {
    console.error("[previewFormAction]", err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Failed to generate preview.",
    };
  }
}