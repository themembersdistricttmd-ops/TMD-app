import Link from "next/link";

export default function AdminLoginPage() {
  return (
    <main className="min-h-screen bg-black text-white flex items-center justify-center p-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold tracking-widest">TMD</h1>
        <p className="text-gray-400 mt-4">
          Owner access is temporarily unavailable.
        </p>
        <Link href="/" className="inline-block mt-8 underline">
          Return to TMD Homepage
        </Link>
      </div>
    </main>
  );
}
