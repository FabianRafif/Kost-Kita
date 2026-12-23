"use client";

import * as React from "react";
import {
  Download,
  FileSpreadsheet,
  MapPin,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserPlus,
} from "lucide-react";
import {
  buildGoogleMapsSearchUrl,
  normalizeWaDigits,
  parseProspectCsv,
  parseProspectExcelBuffer,
  type MitraCategoryValue,
  type ParsedProspectRow,
} from "@/lib/prospects-csv";
import { buildWhatsAppUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

type ProspectStatus =
  | "belum_dihubungi"
  | "sudah_ditawari"
  | "uji_coba"
  | "berlangganan"
  | "ditolak";

interface ProspectRow {
  id: string;
  kost_name: string;
  city: string;
  address: string;
  whatsapp_number: string;
  google_maps_url: string;
  status: ProspectStatus;
  notes: string;
  mitra_category?: MitraCategoryValue;
  website_url?: string;
  rating?: string;
  updated_at: string;
}

const MITRA_CATEGORY_META: Record<
  Exclude<MitraCategoryValue, "">,
  { label: string; shortLabel: string; pillClass: string }
> = {
  belum_mitra: {
    label: "Prioritas 1: Belum Mitra Web/App",
    shortLabel: "Belum Mitra",
    pillClass: "border-zinc-300 bg-zinc-50 text-zinc-700",
  },
  hanya_sosmed: {
    label: "Prioritas 1: Hanya Sosmed / WA",
    shortLabel: "Hanya Sosmed/WA",
    pillClass: "border-sky-200 bg-sky-50 text-sky-700",
  },
  website_mandiri: {
    label: "Prioritas 2: Punya Website Mandiri",
    shortLabel: "Website Mandiri",
    pillClass: "border-amber-200 bg-amber-50 text-amber-800",
  },
  sudah_mitra_lain: {
    label: "Prioritas 3: Sudah Mitra Platform",
    shortLabel: "Mitra Platform Lain",
    pillClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
};

const STATUS_META: Record<
  ProspectStatus,
  { label: string; variant: "default" | "warning" | "success" | "danger" | "outline" }
> = {
  belum_dihubungi: { label: "Belum Dihubungi", variant: "outline" },
  sudah_ditawari: { label: "Sudah Ditawari", variant: "warning" },
  uji_coba: { label: "Uji Coba 1 Bulan", variant: "default" },
  berlangganan: { label: "Berlangganan", variant: "success" },
  ditolak: { label: "Ditolak", variant: "danger" },
};

export default function AdminProspekPage() {
  const { toast } = useToast();
  const [prospects, setProspects] = React.useState<ProspectRow[]>([]);
  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [categoryFilter, setCategoryFilter] = React.useState<string>("all");
  const [cityFilter, setCityFilter] = React.useState<string>("all");
  const [loading, setLoading] = React.useState(true);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [kostName, setKostName] = React.useState("");
  const [city, setCity] = React.useState("");
  const [address, setAddress] = React.useState("");
  const [waNumber, setWaNumber] = React.useState("");
  const [mapsUrl, setMapsUrl] = React.useState("");
  const [status, setStatus] = React.useState<ProspectStatus>("belum_dihubungi");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  const [importOpen, setImportOpen] = React.useState(false);
  const [parsedRows, setParsedRows] = React.useState<ParsedProspectRow[]>([]);
  const [importFileName, setImportFileName] = React.useState("");
  const [importing, setImporting] = React.useState(false);
  const [waTemplate, setWaTemplate] = React.useState<"penawaran" | "followup" | "paket">("penawaran");
  const [importCategories, setImportCategories] = React.useState<
    Record<Exclude<MitraCategoryValue, "">, boolean>
  >({
    belum_mitra: true,
    hanya_sosmed: true,
    website_mandiri: true,
    sudah_mitra_lain: true,
  });

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/prospects", { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    setProspects(data.prospects ?? []);
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
    const interval = setInterval(() => void load(), 15000);
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const openCreate = () => {
    setEditingId(null);
    setKostName("");
    setCity("");
    setAddress("");
    setWaNumber("");
    setMapsUrl("");
    setStatus("belum_dihubungi");
    setNotes("");
    setModalOpen(true);
  };

  const openEdit = (p: ProspectRow) => {
    setEditingId(p.id);
    setKostName(p.kost_name);
    setCity(p.city);
    setAddress(p.address);
    setWaNumber(p.whatsapp_number);
    setMapsUrl(p.google_maps_url);
    setStatus(p.status);
    setNotes(p.notes);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/prospects", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId,
          kost_name: kostName,
          city,
          address,
          whatsapp_number: waNumber,
          google_maps_url: mapsUrl,
          status,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal menyimpan prospek", description: data.error, type: "error" });
        return;
      }
      toast({
        title: editingId ? "Prospek diperbarui" : "Prospek baru ditambahkan",
        type: "success",
      });
      setModalOpen(false);
      void load();
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (id: string, nextStatus: ProspectStatus) => {
    const res = await fetch("/api/admin/prospects", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: nextStatus }),
    });
    if (!res.ok) return;
    toast({ title: "Status prospek diperbarui", type: "success" });
    void load();
  };

  const handleDelete = async (p: ProspectRow) => {
    const previous = prospects;
    setProspects((prev) => prev.filter((item) => item.id !== p.id));
    try {
      const res = await fetch(`/api/admin/prospects?id=${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setProspects(previous);
        const data = await res.json().catch(() => ({}));
        toast({
          title: "Gagal menghapus prospek",
          description: data.error ?? "Terjadi kesalahan saat menghapus data.",
          type: "error",
        });
        return;
      }
      toast({ title: `Prospek "${p.kost_name}" dihapus`, type: "info" });
      void load();
    } catch {
      setProspects(previous);
      toast({ title: "Gagal menghapus prospek", type: "error" });
    }
  };

  const availableCities = React.useMemo(
    () => Array.from(new Set(prospects.map((p) => p.city.trim()).filter(Boolean))).sort(),
    [prospects]
  );

  const filtered = prospects.filter((p) => {
    if (statusFilter !== "all" && p.status !== statusFilter) return false;
    if (categoryFilter !== "all" && (p.mitra_category || "belum_mitra") !== categoryFilter) {
      return false;
    }
    if (cityFilter !== "all" && p.city.trim() !== cityFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.kost_name.toLowerCase().includes(q) ||
      p.city.toLowerCase().includes(q) ||
      p.whatsapp_number.toLowerCase().includes(q)
    );
  });

  const buildPitchMessage = (p: ProspectRow, template: "penawaran" | "followup" | "paket") => {
    const location = p.city ? ` (${p.city})` : "";
    if (template === "followup") {
      return (
        `Halo Bapak/Ibu pengelola *${p.kost_name}*${location},\n\n` +
        `Menindaklanjuti info sebelumnya dari *KostKita* (Arvanta Studio), apakah ada yang ingin ditanyakan seputar uji coba gratis 1 bulan?\n\n` +
        `Tim kami siap bantu inputkan foto kamar, fasilitas, dan alamat kos secara gratis agar langsung siap terima penyewa.\n\n` +
        `Daftar langsung: https://kostkita.biz.id/register`
      );
    }
    if (template === "paket") {
      return (
        `Halo Bapak/Ibu pengelola *${p.kost_name}*${location},\n\n` +
        `Sekadar menginformasikan, setelah masa uji coba 1 bulan selesai, paket berlangganan *KostKita* tersedia mulai *Rp 79.000/bulan* (0% komisi per kamar).\n\n` +
        `Cek detail paket di: https://kostkita.biz.id/gabung-mitra`
      );
    }
    return (
      `Halo Bapak/Ibu pengelola *${p.kost_name}*${location},\n\n` +
      `Kami dari *KostKita* (di bawah naungan Arvanta Studio) ingin mengundang *${p.kost_name}* bergabung sebagai Mitra Resmi KostKita agar lebih mudah ditemukan pencari kos dan pengelolaan kamar/tagihan QR lebih rapi.\n\n` +
      `• *Gratis Uji Coba 1 Bulan Penuh (30 Hari)*\n` +
      `• Setelah 1 bulan akses otomatis tertutup, dan untuk lanjut wajib berlangganan *mulai Rp 79.000/bulan* (0% komisi per kamar)\n` +
      `• Tim fasilitator kami siap bantu input foto & data kos Anda.\n\n` +
      `Info lengkap & paket: https://kostkita.biz.id/gabung-mitra\n` +
      `Daftar langsung: https://kostkita.biz.id/register`
    );
  };

  const handleOpenWhatsApp = async (p: ProspectRow) => {
    const url = buildWhatsAppUrl(p.whatsapp_number, buildPitchMessage(p, waTemplate));
    window.open(url, "_blank", "noopener,noreferrer");

    if (p.status === "belum_dihubungi") {
      const res = await fetch("/api/admin/prospects", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, status: "sudah_ditawari" }),
      });
      if (res.ok) {
        toast({
          title: "WA dibuka & status otomatis diperbarui",
          description: `${p.kost_name} dipindahkan ke Sudah Ditawari.`,
          type: "success",
        });
        void load();
      }
    }
  };

  const handleDownloadCsvTemplate = () => {
    const sample =
      "\uFEFFnama_kos,kota,alamat,whatsapp,google_maps,catatan\n" +
      '"Kos Melati Indah","Medan","Jl. Setia Budi No. 12","081234567890","https://maps.app.goo.gl/contoh","Prospek dari Google Maps"\n';
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-prospek-kostkita.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    const lowerName = file.name.toLowerCase();
    const isCsvLike = lowerName.endsWith(".csv") || lowerName.endsWith(".txt");
    const rows = isCsvLike
      ? parseProspectCsv(await file.text())
      : parseProspectExcelBuffer(await file.arrayBuffer());
    setParsedRows(rows);
    if (rows.length === 0) {
      toast({
        title: "File tidak terbaca",
        description: "Pastikan file Excel/CSV memiliki kolom nama_kos dan minimal 1 baris data.",
        type: "error",
      });
    }
  };

  const newImportRows = React.useMemo(() => {
    if (parsedRows.length === 0) return [];
    const seenNames = new Set(
      prospects.map((p) => p.kost_name.trim().toLowerCase()).filter(Boolean)
    );
    const seenWa = new Set(
      prospects
        .map((p) => normalizeWaDigits(p.whatsapp_number))
        .filter((w) => w.length >= 8)
    );
    const fresh: ParsedProspectRow[] = [];
    for (const row of parsedRows) {
      const cat = row.mitra_category || "belum_mitra";
      if (!importCategories[cat]) {
        continue;
      }
      const nameKey = row.kost_name.trim().toLowerCase();
      const waKey = normalizeWaDigits(row.whatsapp_number);
      if (!nameKey || seenNames.has(nameKey) || (waKey.length >= 8 && seenWa.has(waKey))) {
        continue;
      }
      seenNames.add(nameKey);
      if (waKey.length >= 8) seenWa.add(waKey);
      fresh.push(row);
    }
    return fresh;
  }, [parsedRows, prospects, importCategories]);

  const skippedImportCount = parsedRows.length - newImportRows.length;

  const handleImportSubmit = async () => {
    if (newImportRows.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch("/api/admin/prospects/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: newImportRows }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Gagal import prospek", description: data.error, type: "error" });
        return;
      }
      toast({
        title: "Import prospek selesai",
        description: `${data.inserted} prospek baru masuk, ${skippedImportCount + (data.skipped ?? 0)} sudah ada di CRM (tidak ikut masuk).`,
        type: "success",
      });
      setImportOpen(false);
      setParsedRows([]);
      setImportFileName("");
      await load();
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Prospek Mitra (CRM)</h1>
          <p className="text-sm text-zinc-500">
            Catat dan pantau kos calon mitra yang sudah dihubungi, uji coba 1 bulan, hingga berlangganan.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setParsedRows([]);
              setImportFileName("");
              setImportOpen(true);
            }}
          >
            <FileSpreadsheet className="h-4 w-4" />
            Import Excel / CSV
          </Button>
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Tambah Prospek
          </Button>
        </div>
      </div>

      {/* Pipeline Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3">
        {(Object.keys(STATUS_META) as ProspectStatus[]).map((key, idx) => {
          const count = prospects.filter((p) => p.status === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter((prev) => (prev === key ? "all" : key))}
              className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                idx === 4 ? "col-span-2 sm:col-span-1" : ""
              } ${
                statusFilter === key
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-200 bg-white hover:bg-zinc-50"
              }`}
            >
              <p className="text-[11px] opacity-80">{STATUS_META[key].label}</p>
              <p className="text-xl font-bold mt-1">{count}</p>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 lg:flex lg:flex-wrap gap-2 items-center">
        <div className="relative col-span-2 lg:flex-1 lg:min-w-[220px] lg:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <Input
            placeholder="Cari nama kos, kota, atau nomor WA..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 w-full lg:w-auto min-w-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700"
        >
          <option value="all">Semua Status Follow-Up</option>
          {(Object.keys(STATUS_META) as ProspectStatus[]).map((key) => (
            <option key={key} value={key}>
              {STATUS_META[key].label}
            </option>
          ))}
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="h-10 w-full lg:w-auto min-w-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700"
        >
          <option value="all">Semua Prioritas Excel</option>
          {(Object.keys(MITRA_CATEGORY_META) as Array<Exclude<MitraCategoryValue, "">>).map((key) => (
            <option key={key} value={key}>
              {MITRA_CATEGORY_META[key].label}
            </option>
          ))}
        </select>
        {availableCities.length > 0 && (
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            className="h-10 w-full lg:w-auto min-w-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700"
          >
            <option value="all">Semua Kota ({availableCities.length})</option>
            {availableCities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
        <select
          value={waTemplate}
          onChange={(e) => setWaTemplate(e.target.value as "penawaran" | "followup" | "paket")}
          title="Template Pesan WA 1-Klik"
          className={`h-10 w-full lg:w-auto min-w-0 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 text-xs font-semibold text-emerald-800 ${
            availableCities.length === 0 ? "col-span-2 sm:col-span-1" : ""
          }`}
        >
          <option value="penawaran">Template WA: Penawaran Awal</option>
          <option value="followup">Template WA: Follow-Up</option>
          <option value="paket">Template WA: Info Paket 79rb</option>
        </select>
      </div>

      {/* List */}
      {loading ? (
        <p className="text-sm text-zinc-500">Memuat data prospek...</p>
      ) : filtered.length === 0 ? (
        <Card className="p-8 text-center space-y-2">
          <UserPlus className="h-8 w-8 text-zinc-400 mx-auto" />
          <p className="text-sm font-medium text-zinc-700">Belum ada catatan prospek yang cocok.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((p) => (
            <Card key={p.id} className="p-4 sm:p-5 space-y-3 overflow-hidden">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h2 className="text-base font-bold text-zinc-900 break-words">{p.kost_name}</h2>
                    <Badge variant={STATUS_META[p.status]?.variant ?? "default"}>
                      {STATUS_META[p.status]?.label ?? p.status}
                    </Badge>
                    {p.mitra_category && MITRA_CATEGORY_META[p.mitra_category] && (
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${MITRA_CATEGORY_META[p.mitra_category].pillClass}`}
                      >
                        {MITRA_CATEGORY_META[p.mitra_category].shortLabel}
                      </span>
                    )}
                    {p.rating && (
                      <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        ★ {p.rating}
                      </span>
                    )}
                  </div>
                  {(p.city || p.address) && (
                    <p className="text-xs text-zinc-500 flex items-start gap-1">
                      <MapPin className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                      <span>{[p.address, p.city].filter(Boolean).join(", ")}</span>
                    </p>
                  )}
                  {p.whatsapp_number && (
                    <p className="text-xs font-medium text-zinc-700">WA: {p.whatsapp_number}</p>
                  )}
                  {p.website_url && (
                    <a
                      href={p.website_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-block text-[11px] font-medium text-blue-600 hover:underline truncate max-w-full"
                    >
                      {p.website_url}
                    </a>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button type="button" size="sm" variant="ghost" title="Edit prospek" onClick={() => openEdit(p)}>
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    title="Hapus prospek"
                    aria-label={`Hapus ${p.kost_name}`}
                    className="text-red-600 hover:bg-red-50"
                    onClick={() => void handleDelete(p)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              {p.notes && (
                <p className="rounded-xl bg-zinc-50 px-3 py-2 text-xs text-zinc-600">{p.notes}</p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-zinc-100">
                <select
                  value={p.status}
                  onChange={(e) => void handleQuickStatus(p.id, e.target.value as ProspectStatus)}
                  className="h-9 rounded-xl border border-zinc-200 bg-white px-2.5 text-xs font-medium text-zinc-700"
                >
                  {(Object.keys(STATUS_META) as ProspectStatus[]).map((key) => (
                    <option key={key} value={key}>
                      {STATUS_META[key].label}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={
                      p.google_maps_url ||
                      buildGoogleMapsSearchUrl(p.kost_name, p.address, p.city)
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                  >
                    <MapPin className="h-3.5 w-3.5 text-blue-600" />
                    Google Maps
                  </a>
                  {p.whatsapp_number ? (
                    <button
                      type="button"
                      onClick={() => void handleOpenWhatsApp(p)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Kirim WA
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                    >
                      + Tambah No. WA
                    </button>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Prospek Massal (Excel / CSV)"
      >
        <div className="space-y-4">
          <p className="text-xs text-zinc-600 leading-relaxed">
            Upload file Excel (<strong>.xlsx</strong> / <strong>.xls</strong>) atau <strong>.csv</strong> langsung dari komputer Anda. Data dengan nama kos atau nomor WA yang sudah ada akan otomatis dilewati agar tidak duplikat.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={handleDownloadCsvTemplate}>
              <Download className="h-3.5 w-3.5" />
              Download Template
            </Button>
            <label className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer">
              <Upload className="h-3.5 w-3.5" />
              Pilih File Excel / CSV
              <input
                type="file"
                accept=".xlsx,.xls,.ods,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                className="hidden"
                onChange={(e) => void handleCsvFileChange(e)}
              />
            </label>
            {importFileName && (
              <span className="text-xs font-medium text-zinc-600 truncate max-w-[200px]">
                {importFileName}
              </span>
            )}
          </div>

          {parsedRows.length > 0 && (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-zinc-700">
                  Filter Kategori Excel yang Ingin Dimasukkan:
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(Object.keys(MITRA_CATEGORY_META) as Array<Exclude<MitraCategoryValue, "">>).map(
                    (catKey) => {
                      const catCount = parsedRows.filter(
                        (r) => (r.mitra_category || "belum_mitra") === catKey
                      ).length;
                      if (catCount === 0) return null;
                      const active = importCategories[catKey];
                      return (
                        <button
                          key={catKey}
                          type="button"
                          onClick={() =>
                            setImportCategories((prev) => ({
                              ...prev,
                              [catKey]: !prev[catKey],
                            }))
                          }
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-opacity cursor-pointer ${
                            MITRA_CATEGORY_META[catKey].pillClass
                          } ${active ? "opacity-100 ring-1 ring-zinc-400" : "opacity-40 line-through"}`}
                        >
                          {MITRA_CATEGORY_META[catKey].shortLabel} ({catCount})
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 space-y-2">
                <p className="text-xs font-semibold text-zinc-800">
                  {newImportRows.length > 0
                    ? `${newImportRows.length} prospek baru akan masuk (${skippedImportCount} sudah ada di CRM / tidak dipilih filter, dilewati):`
                    : `0 prospek baru yang memenuhi filter (${skippedImportCount} sudah ada di CRM atau tidak dipilih).`}
                </p>
                {newImportRows.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-zinc-600">
                    {newImportRows.slice(0, 5).map((r, i) => (
                      <li key={`${r.kost_name}-${i}`} className="truncate">
                        • <strong>{r.kost_name}</strong>
                        {r.city ? ` (${r.city})` : ""} — {r.whatsapp_number || "Tanpa WA"}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setImportOpen(false)}>
              Batal
            </Button>
            <Button
              type="button"
              isLoading={importing}
              disabled={newImportRows.length === 0}
              onClick={() => void handleImportSubmit()}
            >
              Import {newImportRows.length > 0 ? `${newImportRows.length} Prospek Baru` : ""}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Prospek Mitra" : "Tambah Prospek Mitra Baru"}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <Input
            label="Nama Kos"
            required
            value={kostName}
            onChange={(e) => setKostName(e.target.value)}
            placeholder="Contoh: Green Village Kost Medan"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Kota"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Medan / Pematang Siantar"
            />
            <Input
              label="Nomor WhatsApp"
              value={waNumber}
              onChange={(e) => setWaNumber(e.target.value)}
              placeholder="081234567890"
            />
          </div>
          <Input
            label="Alamat"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Jl. Contoh No. 10"
          />
          <Input
            label="Link Google Maps (Opsional)"
            value={mapsUrl}
            onChange={(e) => setMapsUrl(e.target.value)}
            placeholder="https://maps.app.goo.gl/..."
          />
          <Select
            label="Status Prospek"
            value={status}
            onChange={(e) => setStatus(e.target.value as ProspectStatus)}
          >
            {(Object.keys(STATUS_META) as ProspectStatus[]).map((key) => (
              <option key={key} value={key}>
                {STATUS_META[key].label}
              </option>
            ))}
          </Select>
          <Textarea
            label="Catatan Follow-up"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Misal: Sudah dikirim penawaran WA, tunggu balasan pemilik."
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" isLoading={saving}>
              Simpan Prospek
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
