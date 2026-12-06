import Link from "next/link";

export function TopNav() {
  return (
    <nav className="border-b border-gray-200">
      <div className="mx-auto flex w-full max-w-4xl items-center gap-6 px-6 py-3 text-sm">
        <Link href="/" className="font-semibold">
          Proofr outreach
        </Link>
        <Link href="/onboarding" className="text-gray-700 hover:text-black">
          Onboarding
        </Link>
        <Link href="/startups" className="text-gray-700 hover:text-black">
          Startups
        </Link>
      </div>
    </nav>
  );
}
