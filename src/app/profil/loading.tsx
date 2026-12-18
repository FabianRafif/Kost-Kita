import { MarketplaceNav } from "@/components/marketplace/marketplace-nav";

export default function ProfilLoading() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24">
      <MarketplaceNav />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6 animate-pulse">
        <div className="h-8 w-44 rounded-xl bg-slate-200/70" />
        <div className="h-56 rounded-3xl bg-white border border-slate-100" />
        <div className="h-44 rounded-3xl bg-white border border-slate-100" />
      </div>
    </div>
  );
}
