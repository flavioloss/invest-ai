"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import getApiUrl from "../../../utils/api";

type UserRow = { user_id: number; full_name: string | null; email: string; phone: string | null; role: string };

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [currentEmail, setCurrentEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadUsers = useCallback(async () => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
    try {
      const [meResponse, usersResponse] = await Promise.all([
        fetch(`${getApiUrl()}/users/me`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${getApiUrl()}/admin/users`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (meResponse.status === 401 || usersResponse.status === 401) {
        localStorage.removeItem("token"); window.location.href = "/login"; return;
      }
      if (usersResponse.status === 403) throw new Error("Esta página está disponível apenas para administradores.");
      if (!meResponse.ok || !usersResponse.ok) throw new Error("Não foi possível carregar a lista de usuários.");
      const [me, data] = await Promise.all([meResponse.json(), usersResponse.json()]);
      setCurrentEmail(me.email);
      setUsers(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível carregar a lista de usuários.");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadUsers(); }, [loadUsers]);

  const removeUser = async (user: UserRow) => {
    setDeletingId(user.user_id); setError(""); setNotice("");
    try {
      const response = await fetch(`${getApiUrl()}/admin/users/${user.user_id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });
      if (response.status === 401) { localStorage.removeItem("token"); window.location.href = "/login"; return; }
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.detail || "Não foi possível remover o usuário.");
      setUsers((current) => current.filter((item) => item.user_id !== user.user_id));
      setConfirmId(null);
      setNotice(`A conta de ${user.full_name || user.email} foi removida.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível remover o usuário.");
      setConfirmId(null);
    } finally { setDeletingId(null); }
  };

  return (
    <main className="min-h-screen bg-[#07131f] px-5 py-6 text-[#edf4f1] sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3"><Image src="/investai_icon.png" alt="" width={36} height={36} className="rounded-xl"/><span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span></Link>
        <Link href="/settings" className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] hover:text-white">← Configurações</Link>
      </header>

      <div className="mx-auto max-w-5xl pb-16 pt-12 sm:pt-20">
        <div className="text-[10px] font-medium tracking-[.2em] text-emerald-200">ÁREA ADMINISTRATIVA</div>
        <h1 className="mt-3 text-4xl font-medium tracking-[-.06em] text-white sm:text-5xl">Gerenciar usuários</h1>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">Consulte as contas cadastradas e remova contas que não devem mais ter acesso ao InvestAI.</p>

        {error && <p role="alert" className="mt-6 rounded-xl border border-rose-300/15 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}
        {notice && <p role="status" className="mt-6 rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] px-4 py-3 text-sm text-emerald-200">{notice}</p>}

        <section className="mt-8 overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#101f2b]/80">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4 sm:px-7">
            <div><h2 className="text-sm font-medium text-white">Contas cadastradas</h2><p className="mt-1 text-xs text-slate-500">{loading ? "Carregando…" : `${users.length} ${users.length === 1 ? "conta" : "contas"}`}</p></div>
            <button type="button" onClick={() => void loadUsers()} className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] hover:text-white">Atualizar lista</button>
          </div>
          {loading ? <div className="p-7 text-sm text-slate-500">Carregando usuários…</div> : users.length === 0 ? <div className="p-7 text-sm text-slate-500">Nenhum usuário encontrado.</div> : (
            <ul className="divide-y divide-white/[0.06]">
              {users.map((user) => {
                const isSelf = user.email === currentEmail;
                return <li key={user.user_id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2"><p className="truncate text-sm font-medium text-white">{user.full_name || "Sem nome"}</p><span className={`rounded-full px-2.5 py-1 text-[9px] uppercase tracking-[.12em] ${user.role === "administrator" ? "border border-violet-200/15 bg-violet-200/[0.06] text-violet-200" : "border border-white/10 text-slate-400"}`}>{user.role === "administrator" ? "Administrador" : "Usuário"}</span>{isSelf && <span className="rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-2.5 py-1 text-[9px] uppercase tracking-[.12em] text-emerald-200">Sua conta</span>}</div>
                    <p className="mt-1 break-all text-xs text-slate-400">{user.email}</p>
                    {user.phone && <p className="mt-1 text-[11px] text-slate-600">{user.phone}</p>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {confirmId === user.user_id ? <><span className="mr-1 text-[11px] text-rose-200">Remover esta conta?</span><button type="button" disabled={deletingId === user.user_id} onClick={() => void removeUser(user)} className="rounded-full bg-rose-400 px-3.5 py-2 text-xs font-semibold text-[#240e11] transition hover:bg-rose-300 disabled:opacity-50">{deletingId === user.user_id ? "Removendo…" : "Confirmar"}</button><button type="button" onClick={() => setConfirmId(null)} className="rounded-full border border-white/10 px-3.5 py-2 text-xs text-slate-300 hover:bg-white/[0.05]">Cancelar</button></> : <button type="button" disabled={isSelf} onClick={() => setConfirmId(user.user_id)} title={isSelf ? "Você não pode remover a própria conta" : undefined} className="rounded-full border border-rose-200/15 px-4 py-2 text-xs font-medium text-rose-200 transition hover:bg-rose-200/[0.07] disabled:cursor-not-allowed disabled:opacity-40">Remover</button>}
                  </div>
                </li>;
              })}
            </ul>
          )}
        </section>
        <p className="mt-4 max-w-3xl text-[11px] leading-5 text-slate-600">A remoção da conta é permanente. As alocações associadas ao usuário também serão removidas pelo banco de dados.</p>
      </div>
    </main>
  );
}
