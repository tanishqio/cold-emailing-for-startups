import Link from "next/link";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-3xl font-semibold">Proofr outreach</h1>
      <p className="text-gray-600">
        Reach founders of Indian startups with short, honest emails built from what you actually have in common.
        Start by uploading your CV.
      </p>
      <div className="flex gap-3">
        <Link href="/onboarding" className="rounded bg-black px-4 py-2 text-sm text-white">
          Get started
        </Link>
        <Link href="/profile" className="rounded border border-gray-300 px-4 py-2 text-sm">
          View saved profile
        </Link>
      </div>
    </main>
  );
}
