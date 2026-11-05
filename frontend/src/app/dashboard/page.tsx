"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import getApiUrl from "../../utils/api";

type CurrentUser = { full_name?: string | null; email: string; role: string };

function ArrowIcon({ className = "h-5 w-5" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function DashboardIcon({ kind }: { kind: "chat" | "allocation" | "settings" }) {
  if (kind === "chat") return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.7-.8L4 20l1.2-3.3A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>;
  if (kind === "allocation") return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 18V6m0 12h16M7 14l4-4 3 2 5-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 6h3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  return <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" stroke="currentColor" strokeWidth="1.5"/><path d="M19.4 15.1a1.7 1.7 0 0 0 1.2-1.6v-1a1.7 1.7 0 0 0-1.2-1.6 1.7 1.7 0 0 1-.8-2.8 1.7 1.7 0 0 0-2.4-2.4 1.7 1.7 0 0 1-2.8-.8 1.7 1.7 0 0 0-3.2 0 1.7 1.7 0 0 1-2.8.8 1.7 1.7 0 0 0-2.4 2.4 1.7 1.7 0 0 1-.8 2.8A1.7 1.7 0 0 0 3 12.5v1a1.7 1.7 0 0 0 1.2 1.6 1.7 1.7 0 0 1 .8 2.8 1.7 1.7 0 0 0 2.4 2.4 1.7 1.7 0 0 1 2.8.8 1.7 1.7 0 0 0 3.2 0 1.7 1.7 0 0 1 2.8-.8 1.7 1.7 0 0 0 2.4-2.4 1.7 1.7 0 0 1 .8-2.8Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round"/></svg>;
}

const actions = [
  { href: "/chat", kind: "chat" as const, number: "01", eyebrow: "IDEIAS E RESPOSTAS", title: "Converse com a InvestAI", description: "Faça perguntas, explore possibilidades e entenda melhor seus investimentos.", cta: "Abrir conversa", color: "emerald" },
  { href: "/allocations", kind: "allocation" as const, number: "02", eyebrow: "SUA ESTRATÉGIA", title: "Atualize sua alocação", description: "Revise a distribuição da carteira e ajuste seus percentuais desejados.", cta: "Ver alocações", color: "sky" },
  { href: "/investments", kind: "allocation" as const, number: "03", eyebrow: "SUA CARTEIRA", title: "Atualize seus investimentos", description: "Edite o valor investido em cada ativo e acompanhe os totais por classe.", cta: "Ver investimentos", color: "emerald" },
  { href: "/settings", kind: "settings" as const, number: "03", eyebrow: "ACESSO E PREFERÊNCIAS", title: "Configurações", description: "Altere sua senha e, se você for administrador, gerencie usuários e ativos.", cta: "Abrir configurações", color: "amber" },
];

export default function DashboardPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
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
      .then((data) => { if (data) setUser(data); })
      .catch(() => setError("Não foi possível carregar sua conta. Atualize a página para tentar novamente."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || "investidor";

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07131f] text-[#edf4f1]">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true"><div className="absolute -right-48 -top-48 h-[560px] w-[560px] rounded-full bg-emerald-500/[0.07] blur-[120px]"/><div className="absolute -bottom-72 -left-28 h-[560px] w-[560px] rounded-full bg-cyan-500/[0.045] blur-[120px]"/></div>
      <header className="relative z-10 mx-auto flex max-w-[1240px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/dashboard" className="flex items-center gap-3" aria-label="InvestAI, painel inicial"><Image src="/investai_icon.png" alt="" width={38} height={38} className="rounded-xl" priority/><span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span></Link>
        <div className="flex items-center gap-3">
          {!loading && user && <div className="hidden text-right sm:block"><div className="text-xs font-medium text-slate-200">{user.full_name || user.email}</div><div className="mt-0.5 text-[10px] uppercase tracking-[.12em] text-slate-500">{user.role === "administrator" ? "Administrador" : "Sua conta"}</div></div>}
          <button type="button" onClick={handleLogout} className="rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-rose-200/20 hover:bg-rose-200/[0.05] hover:text-rose-100">Sair</button>
        </div>
      </header>

      <section className="relative mx-auto max-w-[1240px] px-5 pb-16 pt-10 sm:px-8 sm:pt-16 lg:px-12 lg:pb-24">
        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-[10px] font-medium tracking-[.14em] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#6ee7b7]"/> SEU ESPAÇO INVESTAI</div>
        <h1 className="max-w-3xl text-[clamp(2.7rem,6vw,5.2rem)] font-medium leading-[1.02] tracking-[-.07em] text-[#f3f6f2]">Bem-vindo de volta<span className="text-emerald-300">,</span> <span className="font-serif italic font-normal text-emerald-300">{loading ? "…" : firstName}</span></h1>
        <p className="mt-5 max-w-xl text-sm leading-6 text-slate-400 sm:text-base sm:leading-7">Por onde você quer começar hoje? Escolha uma área para seguir com sua estratégia.</p>
        {error && <p role="alert" className="mt-5 max-w-xl rounded-xl border border-rose-300/15 bg-rose-300/[0.06] px-4 py-3 text-sm text-rose-200">{error}</p>}

        <div className="mt-10 grid gap-4 lg:grid-cols-3">
          {actions.map((action) => {
            const colorClass = action.color === "emerald" ? "text-emerald-200 border-emerald-200/10 bg-emerald-200/[0.055] group-hover:border-emerald-200/25" : action.color === "sky" ? "text-sky-200 border-sky-200/10 bg-sky-200/[0.055] group-hover:border-sky-200/25" : "text-amber-100 border-amber-100/10 bg-amber-100/[0.045] group-hover:border-amber-100/25";
            const linkColor = action.color === "emerald" ? "text-emerald-200" : action.color === "sky" ? "text-sky-200" : "text-amber-100";
            return <Link key={action.href} href={action.href} className="group relative flex min-h-[290px] flex-col overflow-hidden rounded-[25px] border border-white/[0.08] bg-[#101f2b]/75 p-6 shadow-[0_25px_70px_rgba(0,0,0,.15)] transition duration-300 hover:-translate-y-1 hover:border-white/[0.15] hover:bg-[#122431] sm:p-7">
              <div className="flex items-start justify-between"><span className={`grid h-12 w-12 place-items-center rounded-2xl border ${colorClass}`}><DashboardIcon kind={action.kind}/></span><span className="font-mono text-[11px] tracking-[.16em] text-slate-600">{action.number}</span></div>
              <div className="mt-9 text-[9px] font-medium tracking-[.18em] text-slate-500">{action.eyebrow}</div>
              <h2 className="mt-2 text-xl font-medium tracking-[-.035em] text-white sm:text-[22px]">{action.title}</h2>
              <p className="mt-2 max-w-[310px] text-xs leading-5 text-slate-400">{action.description}</p>
              <div className={`mt-auto flex items-center justify-between border-t border-white/[0.07] pt-5 text-xs font-medium ${linkColor}`}><span>{action.cta}</span><ArrowIcon className="h-4 w-4 transition group-hover:translate-x-1"/></div>
              <div className="pointer-events-none absolute -bottom-24 -right-16 h-44 w-44 rounded-full bg-white/[0.015] blur-2xl transition group-hover:bg-white/[0.04]" aria-hidden="true"/>
            </Link>;
          })}
        </div>

        <div className="mt-8 flex flex-col gap-4 rounded-[22px] border border-white/[0.07] bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <div><div className="text-xs font-medium text-slate-200">Um passo de cada vez</div><p className="mt-1 text-[11px] text-slate-500">Suas ferramentas ficam reunidas aqui para facilitar sua rotina.</p></div>
          <Link href="/" className="inline-flex items-center gap-2 text-xs text-slate-400 transition hover:text-white">Conhecer a InvestAI <ArrowIcon className="h-3.5 w-3.5"/></Link>
        </div>
      </section>
      <footer className="relative mx-auto flex max-w-[1240px] flex-col gap-2 border-t border-white/[0.07] px-5 py-5 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12"><span>InvestAI · Seu espaço de investimento</span><Link href="/settings" className="transition hover:text-slate-300">Configurações da conta</Link></footer>
    </main>
  );
}
