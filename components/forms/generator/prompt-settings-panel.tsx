// components/forms/generator/prompt-settings-panel.tsx
"use client";

import { useState } from "react";
import {
  Check,
  ChevronDown,
  Eye,
  Loader2,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { QUESTION_TYPE_OPTIONS } from "@/context/form-context-config";
import type { FormPreview, QuestionType } from "@/lib/validations/form-builder";
import { PROMPT_PRESETS, type PromptPreset } from "./generator-config";

interface PromptSettingsPanelProps {
  activePresetId: string | null;
  titleHint: string;
  targetQuestionCount: number;
  allowedTypes: QuestionType[];
  instructions: string;
  selectedTopics: string[];
  preview: FormPreview | null;
  canRun: boolean;
  isPreviewing: boolean;
  isStarting: boolean;
  onApplyPreset: (preset: PromptPreset) => void;
  onTitleChange: (val: string) => void;
  onCountChange: (val: number) => void;
  onToggleType: (type: QuestionType) => void;
  onInstructionsChange: (val: string) => void;
  onRemoveTopic: (topic: string) => void;
  onPreview: () => void;
}

export function PromptSettingsPanel({
  activePresetId,
  titleHint,
  targetQuestionCount,
  allowedTypes,
  instructions,
  selectedTopics,
  preview,
  canRun,
  isPreviewing,
  isStarting,
  onApplyPreset,
  onTitleChange,
  onCountChange,
  onToggleType,
  onInstructionsChange,
  onRemoveTopic,
  onPreview,
}: PromptSettingsPanelProps) {
  const [showDefaultRules, setShowDefaultRules] = useState(false);

  return (
    <aside className="space-y-5 rounded-2xl border border-stone-200/80 bg-white p-6 shadow-[0_1px_2px_rgba(8,27,42,0.04)] lg:sticky lg:top-6">
      {/* Header */}
      <div className="flex items-start gap-3 border-b border-stone-100 pb-4">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-[11px] font-semibold tracking-wider text-primary-foreground tabular-nums">
          02
        </span>
        <div>
          <h2 className="text-base font-semibold tracking-tight text-stone-900">
            Prompt &amp; settings
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Choose a starting preset or tailor the tone and focus yourself.
          </p>
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-2">
        <span className="text-[11px] font-medium tracking-wider text-stone-400 uppercase">
          Quick presets
        </span>
        <div className="flex flex-wrap gap-1.5">
          {PROMPT_PRESETS.map((preset) => {
            const isActive = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                title={preset.description}
                onClick={() => onApplyPreset(preset)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                  isActive
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-300 hover:bg-white"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Title & Count */}
      <div className="grid grid-cols-[1fr_88px] gap-3">
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-stone-700">
            Title hint <span className="font-normal text-stone-400">(opt.)</span>
          </span>
          <input
            type="text"
            value={titleHint}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Client Readiness Intake"
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
          />
        </label>

        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-stone-700">Questions</span>
          <input
            type="number"
            min={3}
            max={40}
            value={targetQuestionCount}
            onChange={(e) => onCountChange(Number(e.target.value) || 8)}
            className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 tabular-nums transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
          />
        </label>
      </div>

      {/* Allowed question types */}
      <div className="space-y-2">
        <span className="text-xs font-medium text-stone-700">
          Allowed question types
        </span>
        <div className="grid grid-cols-2 gap-2">
          {QUESTION_TYPE_OPTIONS.map((opt) => {
            const active = allowedTypes.includes(opt.value);
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleType(opt.value)}
                className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs font-medium transition-all ${
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-xs"
                    : "border-stone-200 bg-stone-50/70 text-stone-600 hover:border-stone-300 hover:bg-white"
                }`}
              >
                <span>{opt.label}</span>
                {active && <Check className="size-3.5 shrink-0 stroke-[2.5]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Focused topics synced from Live Preview */}
      {selectedTopics.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-primary/15 bg-primary/[0.03] p-3">
          <span className="text-[11px] font-medium text-primary">
            Focused topics ({selectedTopics.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {selectedTopics.map((topic) => (
              <span
                key={topic}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 ring-1 ring-stone-200"
              >
                {topic}
                <button
                  type="button"
                  onClick={() => onRemoveTopic(topic)}
                  className="text-stone-400 hover:text-stone-800"
                  aria-label={`Remove ${topic}`}
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Freeform prompt */}
      <label className="block space-y-1.5">
        <span className="text-xs font-medium text-stone-700">
          Guidance / prompt{" "}
          <span className="font-normal text-stone-400">(optional)</span>
        </span>
        <textarea
          rows={4}
          value={instructions}
          onChange={(e) => onInstructionsChange(e.target.value)}
          placeholder="Describe tone, audience, or anything specific to emphasize..."
          className="w-full resize-none rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/10"
        />
      </label>

      {/* Collapsible built-in prompt summary */}
      <div className="overflow-hidden rounded-xl border border-stone-200/80 bg-stone-50/70">
        <button
          type="button"
          onClick={() => setShowDefaultRules((v) => !v)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-stone-600 transition hover:text-stone-900"
        >
          <span>What the AI does automatically</span>
          <ChevronDown
            className={`size-3.5 transition-transform duration-200 ${
              showDefaultRules ? "rotate-180" : ""
            }`}
          />
        </button>
        {showDefaultRules && (
          <ul className="space-y-1.5 border-t border-stone-200/70 bg-white/70 px-3.5 py-3 text-xs leading-relaxed text-stone-600">
            <li>• Reads your selected documents and drafts neutral, clear questions.</li>
            <li>• Strictly uses the question types enabled above.</li>
            <li>• Attaches source quotes so you can verify every generated question.</li>
            <li>• Runs a second QA pass to remove duplicates and refine wording.</li>
          </ul>
        )}
      </div>

      {/* Actions */}
      <div className="space-y-2.5 pt-1">
        <button
          type="button"
          onClick={onPreview}
          disabled={!canRun || isPreviewing || isStarting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 shadow-[0_1px_2px_rgba(8,27,42,0.03)] transition hover:border-stone-400 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isPreviewing ? (
            <Loader2 className="size-4 animate-spin text-primary" />
          ) : preview ? (
            <RefreshCw className="size-3.5" />
          ) : (
            <Eye className="size-4" />
          )}
          {isPreviewing
            ? "Drafting preview…"
            : preview
              ? "Refresh Preview"
              : "Preview Sample Questions"}
        </button>

        <button
          type="submit"
          disabled={!canRun || isStarting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-sm transition hover:bg-primary/92 disabled:cursor-not-allowed disabled:opacity-45"
        >
          {isStarting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Sparkles className="size-4" />
          )}
          {isStarting ? "Starting…" : "Generate Form Draft"}
        </button>

        <p className="text-center text-[11px] leading-relaxed text-stone-500">
          Saves as a private <strong className="font-medium text-stone-700">Draft</strong>{" "}
          — nothing goes live until you review and publish.
        </p>
      </div>
    </aside>
  );
}