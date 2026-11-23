"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import getApiUrl from "../../utils/api";

type CurrentUser = { user_id: number; full_name?: string | null; email: string; role: string };
type AllocationClass = { asset_class: string; current_alloc: number; desired_alloc: number; investment_value: number };
type DisplayCurrency = "BRL" | "USD";

const classDetails: Record<string, { label: string; color: string; currency: "BRL" | "USD" }> = {
  ETF: { label: "ETFs", color: "#6ee7b7", currency: "USD" },
  Stock: { label: "Ações", color: "#54b8b1", currency: "USD" },
  FII: { label: "Fundos imobiliários", color: "#83a9c1", currency: "BRL" },
  BDR: { label: "BDRs", color: "#718fa5", currency: "BRL" },
  "Renda fixa": { label: "Renda fixa", color: "#bbd2d5", currency: "BRL" },
  Cripto: { label: "Criptoativos", color: "#b19bd2", currency: "USD" },
  "Government bond": { label: "Títulos públicos", color: "#d5b978", currency: "USD" },
  "Corporate bond": { label: "Títulos corporativos", color: "#c79b83", currency: "USD" },
};
const chartColors = ["#6ee7b7", "#54b8b1", "#83a9c1", "#718fa5", "#bbd2d5", "#b19bd2", "#d5b978"];

const actions = [
  { href: "/chat", label: "Converse com a InvestAI", detail: "Tire dúvidas sobre seus investimentos.", icon: "chat", accent: "emerald" },
  { href: "/allocations", label: "Atualize sua alocação", detail: "Ajuste os percentuais da sua estratégia.", icon: "allocation", accent: "sky" },
  { href: "/investments", label: "Atualize seus investimentos", detail: "Revise os valores da sua carteira.", icon: "investments", accent: "teal" },
  { href: "/reports", label: "Gerar relatório", detail: "Analise preços, notícias e tendências dos seus ativos.", icon: "report", accent: "emerald" },
  { href: "/user-reports", label: "Relatório da carteira", detail: "Receba uma análise semanal alinhada ao seu perfil e objetivos.", icon: "report", accent: "teal" },
  { href: "/settings", label: "Configurações", detail: "Altere sua senha e gerencie sua conta.", icon: "settings", accent: "amber" },
] as const;

function ArrowIcon({ className = "h-4 w-4" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M4 10h11m-4-4 4 4-4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>;
}

function ActionIcon({ kind }: { kind: (typeof actions)[number]["icon"] }) {
  if (kind === "chat") return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-3.7-.8L4 20l1.2-3.3A7.2 7.2 0 0 1 4 12c0-4.1 3.6-7.5 8-7.5s8 3.1 8 7Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M8 12h.01M12 12h.01M16 12h.01" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>;
  if (kind === "allocation") return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 18V6m0 12h16M7 14l4-4 3 2 5-6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="M16 6h3v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (kind === "investments") return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 19V9m7 10V5m7 14v-7M3 19h18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/><path d="m4 6 5 2 5-4 6 2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  if (kind === "report") return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M7 3.75h7l4.25 4.3V20a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1V4.75a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/><path d="M14 4v4h4M9 13h6M9 16.5h6M9 9.5h1.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>;
  return <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" stroke="currentColor" strokeWidth="1.5"/><path d="M19.4 15.1a1.7 1.7 0 0 0 1.2-1.6v-1a1.7 1.7 0 0 0-1.2-1.6 1.7 1.7 0 0 1-.8-2.8 1.7 1.7 0 0 0-2.4-2.4 1.7 1.7 0 0 1-2.8-.8 1.7 1.7 0 0 0-3.2 0 1.7 1.7 0 0 1-2.8.8 1.7 1.7 0 0 0-2.4 2.4 1.7 1.7 0 0 1-.8 2.8A1.7 1.7 0 0 0 3 12.5v1a1.7 1.7 0 0 0 1.2 1.6 1.7 1.7 0 0 1 .8 2.8 1.7 1.7 0 0 0 2.4 2.4 1.7 1.7 0 0 1 2.8.8 1.7 1.7 0 0 0 3.2 0 1.7 1.7 0 0 1 2.8-.8 1.7 1.7 0 0 0 2.4-2.4 1.7 1.7 0 0 1 .8-2.8Z" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round"/></svg>;
}

export default function DashboardPage() {
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [classes, setClasses] = useState<AllocationClass[]>([]);
  const [currency, setCurrency] = useState<DisplayCurrency>("USD");
  const [usdBrlRate, setUsdBrlRate] = useState<number | null>(null);
  const [rateDate, setRateDate] = useState<string | null>(null);
  const [rateUpdatedAt, setRateUpdatedAt] = useState<string | null>(null);
  const [rateError, setRateError] = useState("");
  const [loading, setLoading] = useState(true);
  const [updatingInvestments, setUpdatingInvestments] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }

    const headers = { Authorization: `Bearer ${token}` };
    Promise.all([
      fetch(`${getApiUrl()}/users/me`, { headers }),
      fetch(`${getApiUrl()}/allocations`, { headers }),
      fetch(`${getApiUrl()}/exchange-rate`, { headers, cache: "no-store" }),
    ])
      .then(async ([userResponse, allocationResponse, rateResponse]) => {
        if (userResponse.status === 401 || allocationResponse.status === 401 || rateResponse.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/login";
          return;
        }
        if (!userResponse.ok) throw new Error("Não foi possível carregar sua conta.");
        const userData = await userResponse.json();
        setUser(userData);
        if (!allocationResponse.ok) throw new Error("Não foi possível carregar as alocações da sua carteira.");
        const allocationData = await allocationResponse.json();
        setClasses(allocationData.asset_class_allocations || []);
        if (rateResponse.ok) {
          const rateData = await rateResponse.json();
          setUsdBrlRate(rateData.rate);
          setRateDate(rateData.date || null);
          setRateUpdatedAt(rateData.retrieved_at || null);
        } else {
          setRateError("Não foi possível obter a cotação USD/BRL para converter os valores da carteira.");
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Não foi possível carregar sua carteira."))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    window.location.href = "/login";
  };

  const handleUpdateInvestments = async () => {
    if (!user) return;
    setUpdatingInvestments(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`${getApiUrl()}/update_user_investments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ user_id: user.user_id }),
      });
      if (!response.ok) throw new Error("Falha ao atualizar investimentos.");
      const allocationResponse = await fetch(`${getApiUrl()}/allocations`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (!allocationResponse.ok) throw new Error("Investimentos atualizados, mas não foi possível recarregar a carteira.");
      const allocationData = await allocationResponse.json();
      setClasses(allocationData.asset_class_allocations || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha ao atualizar investimentos.");
    } finally {
      setUpdatingInvestments(false);
    }
  };

  const investedClasses = classes.filter((item) => item.current_alloc > 0 || item.investment_value > 0);
  const convertedClasses = useMemo(() => investedClasses.map((item) => {
    const sourceCurrency = classDetails[item.asset_class]?.currency || "BRL";
    const value = item.investment_value || 0;
    const convertedValue = sourceCurrency === currency
      ? value
      : usdBrlRate == null
        ? null
        : currency === "BRL" ? value * usdBrlRate : value / usdBrlRate;
    return { ...item, convertedValue };
  }), [investedClasses, currency, usdBrlRate]);
  const total = convertedClasses.reduce((sum, item) => sum + (item.convertedValue || 0), 0);
  const canConvertAll = convertedClasses.every((item) => item.convertedValue != null);
  const chartSegments = useMemo(() => {
    let cursor = 0;
    const segments = convertedClasses.filter((item) => (item.convertedValue || 0) > 0).map((item, index) => {
      const start = cursor;
      cursor += (item.convertedValue || 0) / total * 100;
      const color = classDetails[item.asset_class]?.color || chartColors[index % chartColors.length];
      return `${color} ${start}% ${cursor}%`;
    });
    return segments.length ? `conic-gradient(${segments.join(", ")})` : "conic-gradient(#243642 0deg 360deg)";
  }, [convertedClasses, total]);

  const firstName = user?.full_name?.trim().split(/\s+/)[0] || "investidor";
  const rateUpdatedLabel = rateUpdatedAt
    ? new Intl.DateTimeFormat("pt-BR", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
        timeZone: "America/Sao_Paulo",
      }).format(new Date(rateUpdatedAt))
    : null;
  const money = (value: number) => new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value || 0);

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07131f] text-[#edf4f1]">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true"><div className="absolute -right-48 -top-48 h-[560px] w-[560px] rounded-full bg-emerald-500/[0.07] blur-[120px]"/><div className="absolute -bottom-72 -left-28 h-[560px] w-[560px] rounded-full bg-cyan-500/[0.045] blur-[120px]"/></div>
      <header className="relative z-10 mx-auto flex max-w-[1120px] items-center justify-between px-5 py-5 sm:px-8 lg:px-12">
        <Link href="/dashboard" className="flex items-center gap-3" aria-label="InvestAI, painel inicial"><Image src="/investai_icon.png" alt="" width={38} height={38} className="rounded-xl" priority/><span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span></Link>
        <div className="flex items-center gap-3">
          {!loading && user && <div className="hidden text-right sm:block"><div className="text-xs font-medium text-slate-200">{user.full_name || user.email}</div><div className="mt-0.5 text-[10px] uppercase tracking-[.12em] text-slate-500">{user.role === "administrator" ? "Administrador" : "Sua conta"}</div></div>}
          <button type="button" onClick={handleLogout} className="rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-rose-200/20 hover:bg-rose-200/[0.05] hover:text-rose-100">Sair</button>
        </div>
      </header>

      <section className="relative mx-auto max-w-[1120px] px-5 pb-14 pt-8 sm:px-8 sm:pt-12 lg:px-12 lg:pb-20">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-[10px] font-medium tracking-[.14em] text-emerald-200"><span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#6ee7b7]"/> VISÃO DA SUA ESTRATÉGIA</div>
        <h1 className="text-[clamp(2.5rem,5.5vw,4.7rem)] font-medium leading-[1.02] tracking-[-.07em] text-[#f3f6f2]">Seu patrimônio, <span className="font-serif italic font-normal text-emerald-300">em perspectiva.</span></h1>
        <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-400">Olá, {loading ? "…" : firstName}. Acompanhe como seus investimentos estão distribuídos hoje.</p>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_270px]">
        <section aria-label="Alocação atual por classe" className="min-w-0 rounded-[26px] border border-white/[0.1] bg-[#101f2b]/85 p-4 shadow-[0_30px_90px_rgba(0,0,0,.25)] backdrop-blur-xl sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><div className="text-sm font-medium text-white">Alocação atual</div><div className="mt-1 text-xs text-slate-500">Distribuição e valores registrados por classe</div></div><div className="flex flex-wrap items-center gap-3"><button type="button" onClick={handleUpdateInvestments} disabled={updatingInvestments || loading || !user} className="rounded-full border border-emerald-200/15 bg-emerald-200/[0.07] px-3 py-2 text-[10px] font-semibold text-emerald-100 transition hover:bg-emerald-200/[0.12] disabled:cursor-not-allowed disabled:opacity-50">{updatingInvestments ? "Sincronizando..." : "Sincronizar Investimentos"}</button><div aria-live="polite" className="rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-2 text-[10px] font-medium tabular-nums text-slate-300">{usdBrlRate !== null ? <>1 US$ = {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(usdBrlRate)}{rateUpdatedLabel ? <span className="ml-1.5 text-slate-500">· Valor atualizado {rateUpdatedLabel}</span> : rateDate ? <span className="ml-1.5 text-slate-500">· {rateDate}</span> : null}</> : rateError ? "Cotação USD/BRL indisponível" : "Carregando cotação USD/BRL…"}</div><div role="group" aria-label="Moeda da alocação" className="inline-flex rounded-full border border-white/[0.1] bg-[#091722] p-1"><button type="button" aria-pressed={currency === "USD"} onClick={() => setCurrency("USD")} className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${currency === "USD" ? "bg-emerald-300 text-[#092019]" : "text-slate-400 hover:text-white"}`}>US$</button><button type="button" aria-pressed={currency === "BRL"} onClick={() => setCurrency("BRL")} className={`rounded-full px-3 py-1.5 text-[10px] font-semibold transition ${currency === "BRL" ? "bg-emerald-300 text-[#092019]" : "text-slate-400 hover:text-white"}`}>R$</button></div></div></div>

          {error ? <div role="alert" className="rounded-2xl border border-rose-200/15 bg-rose-200/[0.05] px-4 py-5 text-sm text-rose-200">{error}</div> : loading ? <div className="grid min-h-[250px] place-items-center text-sm text-slate-500">Carregando sua alocação…</div> : investedClasses.length > 0 && (rateError || !canConvertAll) ? <div role="alert" className="rounded-2xl border border-amber-200/15 bg-amber-200/[0.05] px-4 py-5 text-sm text-amber-100">{rateError || "A cotação USD/BRL ainda está carregando."}</div> : <div className="grid gap-4">
            {investedClasses.length === 0 && <div className="rounded-2xl border border-dashed border-white/[0.1] px-5 py-5 text-center"><div className="text-sm font-medium text-white">Sua carteira ainda não tem valores registrados</div><p className="mt-2 text-xs leading-5 text-slate-500">Adicione seus investimentos para visualizar a distribuição por classe.</p><Link href="/investments" className="mt-4 inline-flex items-center gap-2 rounded-full bg-emerald-300 px-4 py-2.5 text-xs font-semibold text-[#092019] transition hover:bg-emerald-200">Atualize seus investimentos <ArrowIcon className="h-3.5 w-3.5"/></Link></div>}
            {investedClasses.length > 0 && <div className="flex min-w-0 flex-col rounded-2xl border border-white/[0.06] bg-[#091722]/75 p-4 sm:p-5">
              <h3 className="text-xs font-medium uppercase tracking-[.12em] text-slate-300">{currency === "USD" ? "Dólares" : "Reais"} <span className="text-slate-500">({currency})</span></h3>
                <div className="mt-4 flex flex-col items-center gap-5 sm:flex-row sm:items-center">
                  <div className="flex shrink-0 justify-center sm:w-[46%]">
                    <div role="img" aria-label={`Gráfico de alocação em ${currency}: ${convertedClasses.map((item) => `${classDetails[item.asset_class]?.label || item.asset_class}, ${total > 0 ? ((item.convertedValue || 0) / total * 100).toFixed(1) : "0.0"} por cento`).join("; ")}`} className="relative h-[190px] w-[190px] rounded-full p-[13px] shadow-[0_0_60px_rgba(110,231,183,.05)]" style={{ background: chartSegments }}>
                      <div className="grid h-full w-full place-items-center rounded-full border border-white/[0.04] bg-[#091722] text-center"><div><div className="text-[9px] font-medium tracking-[.17em] text-slate-500">TOTAL {currency}</div><div className="mt-2 text-lg font-medium tracking-[-.04em] text-white">{total.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}</div><div className="mt-0.5 text-[10px] text-slate-500">{currency}</div></div></div>
                    </div>
                  </div>
                  <div className="min-w-0 w-full divide-y divide-white/[0.06]">
                    {convertedClasses.map((item, index) => {
                      const details = classDetails[item.asset_class];
                      const color = details?.color || chartColors[index % chartColors.length];
                      const percentage = total > 0 ? (item.convertedValue || 0) / total * 100 : 0;
                      return <div key={item.asset_class} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2.5"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }}/><span className="truncate text-xs text-slate-300">{details?.label || item.asset_class}</span></div><span className="shrink-0 text-xs font-medium tabular-nums text-slate-200">{percentage.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</span></div>
                        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-white/[0.07]"><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.max(0, Math.min(percentage, 100))}%`, backgroundColor: color }}/></div>
                        <div className="mt-2 text-right text-[11px] tabular-nums text-slate-500">{money(item.convertedValue || 0)}</div>
                      </div>;
                    })}
                  </div>
                </div>
              <div className="mt-5 flex items-center justify-between border-t border-white/[0.08] pt-4"><span className="text-xs font-medium text-slate-400">Total da carteira em {currency === "USD" ? "dólares" : "reais"}</span><span className="text-sm font-semibold tabular-nums text-white">{money(total)}</span></div>
            </div>}
          </div>}
          <p className="mt-4 text-[10px] leading-4 text-slate-600">Valores conforme os investimentos registrados na sua conta. Atualize os valores para manter a visão da carteira em dia.</p>
        </section>

        <aside className="lg:sticky lg:top-6">
          <div className="mb-3 flex items-center justify-between lg:items-start"><div><h2 className="text-xs font-medium tracking-[.12em] text-slate-400">O QUE VOCÊ QUER FAZER?</h2></div></div>
          <div className="space-y-3">
            {actions.map((action) => {
              const accent = action.accent === "emerald" ? "text-emerald-200 bg-emerald-200/[0.07] border-emerald-200/10 group-hover:border-emerald-200/25" : action.accent === "sky" ? "text-sky-200 bg-sky-200/[0.07] border-sky-200/10 group-hover:border-sky-200/25" : action.accent === "teal" ? "text-teal-200 bg-teal-200/[0.07] border-teal-200/10 group-hover:border-teal-200/25" : "text-amber-100 bg-amber-100/[0.06] border-amber-100/10 group-hover:border-amber-100/25";
              return <Link key={action.href} href={action.href} className="group flex min-h-[82px] items-center gap-3.5 rounded-2xl border border-white/[0.08] bg-[#101f2b]/70 p-3.5 transition duration-300 hover:-translate-y-0.5 hover:border-white/[0.16] hover:bg-[#122431]">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${accent}`}><ActionIcon kind={action.icon}/></span>
                <span className="min-w-0 flex-1"><span className="block text-[12px] font-medium leading-4 text-white">{action.label}</span><span className="mt-1 block text-[10px] leading-4 text-slate-500">{action.detail}</span></span>
                <ArrowIcon className="h-4 w-4 shrink-0 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-white"/>
              </Link>;
            })}
          </div>
        </aside>
        </div>
      </section>

      <footer className="relative mx-auto flex max-w-[1120px] flex-col gap-2 border-t border-white/[0.07] px-5 py-5 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12"><span>InvestAI · Seu espaço de investimento</span><Link href="/" className="transition hover:text-slate-300">Voltar à página inicial</Link></footer>
    </main>
  );
}
