"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import getApiUrl from "../../utils/api";

const inputClass = "mt-2 min-h-12 w-full rounded-xl border border-white/10 bg-[#091722] px-4 text-sm text-slate-100 outline-none transition placeholder:text-slate-600 focus:border-emerald-200/50 focus:ring-2 focus:ring-emerald-200/10";

export default function SettingsPage() {
  const [role, setRole] = useState("");
  const [loadingUser, setLoadingUser] = useState(true);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    fetch(`${getApiUrl()}/users/me`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (response) => {
        if (response.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/login";
          return null;
        }
        if (!response.ok) throw new Error("Não foi possível carregar sua conta.");
        return response.json();
      })
      .then((user) => { if (user) setRole(user.role ?? "user"); })
      .catch(() => setError("Não foi possível carregar sua conta. Atualize a página e tente novamente."))
      .finally(() => setLoadingUser(false));
  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (newPassword !== confirmPassword) {
      setError("As novas senhas não coincidem.");
      return;
    }
    if (currentPassword === newPassword) {
      setError("A nova senha precisa ser diferente da senha atual.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${getApiUrl()}/users/password`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      });

      if (response.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        return;
      }
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.detail === "Current password is incorrect" ? "A senha atual está incorreta." : data?.detail || "Não foi possível atualizar sua senha.");
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSuccess("Sua senha foi atualizada com sucesso.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível atualizar sua senha.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#07131f] px-5 py-6 text-[#edf4f1] sm:px-8 sm:py-8">
      <header className="mx-auto flex max-w-5xl items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-3" aria-label="InvestAI, painel inicial"><Image src="/investai_icon.png" alt="" width={36} height={36} className="rounded-xl"/><span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span></Link>
        <Link href="/dashboard" className="rounded-full border border-white/10 px-4 py-2 text-xs text-slate-300 transition hover:bg-white/[0.05] hover:text-white">← Voltar ao painel</Link>
      </header>

      <div className="mx-auto max-w-5xl pb-16 pt-12 sm:pt-20">
        <div className="mb-3 text-[10px] font-medium tracking-[.2em] text-emerald-200">{role === "administrator" ? "ÁREA ADMINISTRATIVA" : "SUA CONTA"}</div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-4xl font-medium tracking-[-.06em] text-white sm:text-5xl">Configurações</h1>
          {!loadingUser && role && <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[10px] uppercase tracking-[.12em] text-slate-400">{role === "administrator" ? "Administrador" : "Usuário"}</span>}
        </div>
        <p className="mt-4 max-w-xl text-sm leading-6 text-slate-400">Mantenha sua conta protegida. Para atualizar a senha, confirme a senha atual e digite a nova duas vezes.</p>

        <section className="mt-9 max-w-3xl overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#101f2b]/80">
          <div className="border-b border-white/[0.07] px-5 py-5 sm:px-7">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-200/10 bg-emerald-200/[0.06] text-emerald-200"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.5"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></div>
              <div><h2 className="text-sm font-medium text-white">Alterar senha</h2><p className="mt-1 text-xs text-slate-500">A nova senha entra em vigor imediatamente.</p></div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 p-5 sm:p-7">
            <label className="block text-xs font-medium text-slate-300" htmlFor="current-password">Senha atual
              <input id="current-password" name="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} placeholder="Digite sua senha atual" />
            </label>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-xs font-medium text-slate-300" htmlFor="new-password">Nova senha
                <input id="new-password" name="new-password" type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={inputClass} placeholder="Digite a nova senha" />
              </label>
              <label className="block text-xs font-medium text-slate-300" htmlFor="confirm-password">Repita a nova senha
                <input id="confirm-password" name="confirm-password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} placeholder="Digite novamente a nova senha" />
              </label>
            </div>

            {error && <p role="alert" className="rounded-xl border border-rose-300/15 bg-rose-300/[0.06] px-4 py-3 text-xs text-rose-200">{error}</p>}
            {success && <p role="status" className="rounded-xl border border-emerald-300/15 bg-emerald-300/[0.06] px-4 py-3 text-xs text-emerald-200">{success}</p>}

            <div className="flex flex-col gap-3 border-t border-white/[0.07] pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] leading-5 text-slate-500">A senha atual é necessária para confirmar essa alteração.</p>
              <button type="submit" disabled={saving || loadingUser} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-emerald-300 px-6 text-sm font-semibold text-[#092019] transition hover:-translate-y-0.5 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Atualizando…" : "Atualizar senha"}<span aria-hidden="true">→</span></button>
            </div>
          </form>
        </section>

        {role === "administrator" && (
          <section className="mt-9 max-w-3xl">
            <div className="mb-4 text-[10px] font-medium tracking-[.18em] text-emerald-200">FERRAMENTAS DE ADMINISTRAÇÃO</div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Link href="/settings/users" className="group rounded-2xl border border-white/[0.08] bg-[#101f2b]/80 p-5 transition hover:border-emerald-200/20 hover:bg-white/[0.045]">
                <div className="grid h-10 w-10 place-items-center rounded-xl border border-emerald-200/10 bg-emerald-200/[0.06] text-emerald-200"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M16 20v-1.5a4.5 4.5 0 0 0-4.5-4.5h-3A4.5 4.5 0 0 0 4 18.5V20m6-9a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm8-4h5m-2.5-2.5v5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg></div>
                <div className="mt-4 flex items-center justify-between text-sm font-medium text-white">Gerenciar usuários <span className="text-emerald-200 transition group-hover:translate-x-1">→</span></div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">Consulte as contas e remova usuários.</p>
              </Link>
              <Link href="/settings/assets" className="group rounded-2xl border border-white/[0.08] bg-[#101f2b]/80 p-5 transition hover:border-sky-200/20 hover:bg-white/[0.045]">
                <div className="grid h-10 w-10 place-items-center rounded-xl border border-sky-200/10 bg-sky-200/[0.06] text-sky-200"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="m4.5 7.8 7.5 4.4 7.5-4.4M12 12.2V21m-4-15.9 7.5 4.4" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/></svg></div>
                <div className="mt-4 flex items-center justify-between text-sm font-medium text-white">Gerenciar ativos <span className="text-sky-200 transition group-hover:translate-x-1">→</span></div>
                <p className="mt-1.5 text-xs leading-5 text-slate-500">Cadastre novos ativos ou remova os existentes.</p>
              </Link>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
