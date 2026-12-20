import Link from "next/link";
import { ClipboardList, FileEdit, FileText, Plus, Sparkles } from "lucide-react";

import type { FormWithSubmissions } from "@/lib/actions/get-forms";
import { CreateForm } from "@/components/forms/create-form";
import { FormRowActions } from "./form-buttons";

type FormPageProps = {
  forms: FormWithSubmissions[];
};

const STATUS_STYLES = {
  DRAFT: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
  PUBLISHED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  ARCHIVED: "bg-muted text-muted-foreground",
} as const;

export default function FormPage({ forms }: FormPageProps) {
  const totalSubmissions = forms.reduce(
    (total, form) => total + form.submissions.length,
    0,
  );
  const draftCount = forms.filter((form) => form.status === "DRAFT").length;

  return (
    <main className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Forms</h1>
          <p className="mt-1 text-muted-foreground">
            Create forms and review submitted client information.
          </p>
        </div>

        <Link
          href="/admin/forms/new"
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
        >
          <Sparkles className="size-4" />
          Generate with AI
        </Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Total forms"
          value={forms.length}
          icon={<FileText className="size-5" />}
        />

        <StatCard
          label="Drafts"
          value={draftCount}
          icon={<FileEdit className="size-5" />}
        />

        <StatCard
          label="Total submissions"
          value={totalSubmissions}
          icon={<ClipboardList className="size-5" />}
        />
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="overflow-hidden rounded-xl border bg-card">
          <div className="border-b px-5 py-4">
            <h2 className="font-semibold">Existing forms</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Select a form to view its submissions, or edit its questions.
            </p>
          </div>

          {forms.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center p-8 text-center">
              <div className="mb-4 rounded-full bg-muted p-3">
                <FileText className="size-6 text-muted-foreground" />
              </div>

              <h3 className="font-semibold">No forms yet</h3>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                Create a form manually or generate a draft from your documents.
              </p>
            </div>
          ) : (
            <ul className="divide-y">
              {forms.map((form) => {
                const submissionCount = form.submissions.length;

                return (
                  <li
                    key={form.id}
                    className="group flex items-center gap-3 px-5 py-4 transition-colors hover:bg-muted/50"
                  >
                    <Link
                      href={`/admin/forms/${form.id}`}
                      className="flex min-w-0 flex-1 items-center justify-between gap-4"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="truncate font-medium group-hover:text-primary">
                            {form.title}
                          </h3>
                          <span
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              STATUS_STYLES[form.status] ?? STATUS_STYLES.DRAFT
                            }`}
                          >
                            {form.status}
                          </span>
                        </div>

                        <p className="text-xs text-muted-foreground">
                          {form.key}
                        </p>

                        <p className="mt-1 text-sm text-muted-foreground">
                          Created{" "}
                          {new Intl.DateTimeFormat("en", {
                            dateStyle: "medium",
                          }).format(new Date(form.createdAt))}
                        </p>
                      </div>

                      <span className="shrink-0 rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground">
                        {submissionCount}{" "}
                        {submissionCount === 1 ? "submission" : "submissions"}
                      </span>
                    </Link>

                    <Link
                      href={`/admin/forms/${form.id}/edit`}
                      className="shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                    >
                      Edit
                    </Link>

                    <FormRowActions id={form.id} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <aside className="rounded-xl border bg-card p-5 lg:sticky lg:top-6">
          <div className="mb-5 flex items-start gap-3">
            <div className="rounded-md bg-primary/10 p-2 text-primary">
              <Plus className="size-5" />
            </div>

            <div>
              <h2 className="font-semibold">Create a new form</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                You can configure the form after creating it.
              </p>
            </div>
          </div>

          <CreateForm />
        </aside>
      </section>
    </main>
  );
}

function StatCard({
  label,
  value,
  icon,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card p-5">
      <div className="rounded-lg bg-primary/10 p-3 text-primary">{icon}</div>

      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold">{value}</p>
      </div>
    </div>
  );
}