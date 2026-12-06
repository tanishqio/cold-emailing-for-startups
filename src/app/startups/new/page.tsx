import Link from "next/link";
import { AddStartupForm } from "@/components/startups/AddStartupForm";

export default function NewStartupPage() {
  return (
    <main className="mx-auto w-full max-w-xl space-y-4 p-6">
      <Link href="/startups" className="text-sm text-gray-600 underline">
        ← All startups
      </Link>
      <h1 className="text-2xl font-semibold">Add a company</h1>
      <p className="text-sm text-gray-600">
        Add an Indian startup you would like to work at. The engine finds its founders and their emails later.
      </p>
      <AddStartupForm />
    </main>
  );
}
