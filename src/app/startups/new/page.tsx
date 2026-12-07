import { PageHeader } from "@/components/PageHeader";
import { AddStartupForm } from "@/components/startups/AddStartupForm";

export default function NewStartupPage() {
  return (
    <div className="max-w-xl">
      <PageHeader
        title="Add a company"
        subtitle="Add an Indian startup you would like to work at. The engine finds its founders and their emails."
      />
      <div className="rounded-xl border border-border bg-card p-6">
        <AddStartupForm />
      </div>
    </div>
  );
}
