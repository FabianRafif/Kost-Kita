"use client";

import * as React from "react";
import { Search, Trash2, UserCog } from "lucide-react";
import { formatDateID } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, Badge } from "@/components/ui/badge";
import { Input, Select } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  city: string;
  role: "public" | "mitra" | "super_admin";
  created_at: string;
}

export default function AdminPenggunaPage() {
  const { toast } = useToast();
  const [users, setUsers] = React.useState<AdminUserRow[]>([]);
  const [currentUserId, setCurrentUserId] = React.useState("");
  const [search, setSearch] = React.useState("");
  const [roleFilter, setRoleFilter] = React.useState("all");
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/admin/users");
    if (!res.ok) return;
    const data = await res.json();
    setUsers(data.users ?? []);
    setCurrentUserId(data.currentUserId ?? "");
    setLoading(false);
  }, []);

  React.useEffect(() => {
    void load();
  }, [load]);

  const handleRoleChange = async (userId: string, role: string) => {
    const res = await fetch("/api/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: userId, role }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Gagal mengubah role", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Role pengguna diperbarui", type: "success" });
    void load();
  };

  const handleDelete = async (user: AdminUserRow) => {
    const res = await fetch(`/api/admin/users?id=${encodeURIComponent(user.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Gagal menghapus", description: data.error, type: "error" });
      return;
    }
    toast({ title: `Akun ${user.email} dihapus`, type: "info" });
    void load();
  };

  const filtered = users.filter((u) => {
    if (roleFilter !== "all" && u.role !== roleFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      (u.full_name ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Manajemen Pengguna</h1>
          <p className="text-sm text-zinc-500">
            Kelola seluruh akun (User Pencari Kos, Mitra Pemilik Kos, dan Super Admin).
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 shrink-0">
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <Input
              placeholder="Cari nama atau email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10"
            />
          </div>
          <div className="w-full sm:w-44 shrink-0">
            <Select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
            >
              <option value="all">Semua Role</option>
              <option value="public">User (Public)</option>
              <option value="mitra">Mitra</option>
              <option value="super_admin">Super Admin</option>
            </Select>
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-zinc-500">Memuat daftar pengguna...</p>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-xs text-zinc-500">
                <tr>
                  <th className="p-4">Pengguna</th>
                  <th className="p-4">Kontak</th>
                  <th className="p-4">Terdaftar</th>
                  <th className="p-4">Role Akun</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {filtered.map((u) => {
                  const isSelf = u.id === currentUserId;
                  return (
                    <tr key={u.id}>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <UserCog className="h-4 w-4 text-zinc-400 shrink-0" />
                          <div>
                            <p className="font-bold text-zinc-900">
                              {u.full_name || "-"}{" "}
                              {isSelf && <Badge variant="outline">Anda</Badge>}
                            </p>
                            <p className="text-xs text-zinc-500">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-xs text-zinc-600">
                        <p>{u.phone || "-"}</p>
                        <p>{u.city || "-"}</p>
                      </td>
                      <td className="p-4 text-xs text-zinc-500">
                        {formatDateID(u.created_at)}
                      </td>
                      <td className="p-4">
                        <Badge
                          variant={
                            u.role === "super_admin"
                              ? "success"
                              : u.role === "mitra"
                              ? "warning"
                              : "outline"
                          }
                        >
                          {u.role === "super_admin"
                            ? "Super Admin"
                            : u.role === "mitra"
                            ? "Mitra"
                            : "User (Public)"}
                        </Badge>
                      </td>
                      <td className="p-4 text-right">
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={isSelf}
                          className="text-red-600 hover:bg-red-50 disabled:opacity-30"
                          onClick={() => void handleDelete(u)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
