"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SafeMarkdown from "../chat/SafeMarkdown";
import getApiUrl from "../../utils/api";

type AssetAllocation = {
  asset_id: number;
  tick_code: string;
  asset_class: string;
  desired_alloc: number;
};

type UserReport = {
  asset_class: string;
  week_start: string;
  week_end: string;
  covered_assets: string[];
  report: string;
  cached: boolean;
};

const supportedClasses = ["BDR", "Stock"];
const classLabels: Record<string, string> = { BDR: "BDRs", Stock: "Ações" };

function periodLabel(start: string, end: string) {
  const format = (value: string) => new Intl.DateTimeFormat("pt-BR", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00Z`));
  return `${format(start)} a ${format(end)}`;
}

export default function UserReportsPage() {
  const [assets, setAssets] = useState<AssetAllocation[]>([]);
  const [assetClass, setAssetClass] = useState("");
  const [report, setReport] = useState<UserReport | null>(null);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      const token = localStorage.getItem("token");
      if (!token) { window.location.href = "/login"; return; }
      try {
        const response = await fetch(`${getApiUrl()}/allocations`, {
          headers: { Authorization: `Bearer ${token}` }, cache: "no-store",
        });
        if (response.status === 401) {
          localStorage.removeItem("token"); window.location.href = "/login"; return;
        }
        if (!response.ok) throw new Error("Não foi possível carregar sua carteira.");
        const data = await response.json();
        const eligible = (data.asset_allocations || []).filter((asset: AssetAllocation) =>
          supportedClasses.includes(asset.asset_class) && Number(asset.desired_alloc) > 0,
        );
        setAssets(eligible);
        setAssetClass(supportedClasses.find((value) => eligible.some((asset: AssetAllocation) => asset.asset_class === value)) || "");
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "Não foi possível carregar sua carteira.");
      } finally { setLoadingAssets(false); }
    };
    void load();
  }, []);

  const availableClasses = useMemo(() => supportedClasses.filter((value) =>
    assets.some((asset) => asset.asset_class === value),
  ), [assets]);

  const generate = async () => {
    const token = localStorage.getItem("token");
    if (!token) { window.location.href = "/login"; return; }
    setGenerating(true); setError("");
    try {
      const response = await fetch(`${getApiUrl()}/user-reports/${encodeURIComponent(assetClass)}`, {
        method: "POST", headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        localStorage.removeItem("token"); window.location.href = "/login"; return;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(typeof data?.detail === "string" ? data.detail : "Não foi possível gerar o relatório.");
      setReport(data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Não foi possível gerar o relatório.");
    } finally { setGenerating(false); }
  };

  const classAssets = assets.filter((asset) => asset.asset_class === assetClass);

  return (
    <main className="min-h-screen bg-[#07131f] px-4 pb-16 text-[#edf4f1] sm:px-6">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-40 top-[-180px] h-[500px] w-[500px] rounded-full bg-emerald-500/[0.07] blur-[120px]" />
        <div className="absolute -right-40 top-[35%] h-[500px] w-[500px] rounded-full bg-cyan-500/[0.05] blur-[120px]" />
      </div>
      <div className="relative mx-auto w-full max-w-5xl">
        <header className="flex items-center justify-between py-5">
          <Link href="/dashboard" className="flex items-center gap-3" aria-label="Voltar ao painel">
            <Image src="/investai_icon.png" alt="" width={38} height={38} className="rounded-xl" priority />
            <span className="text-[17px] font-semibold tracking-[-0.04em]">invest<span className="text-emerald-300">ai</span></span>
          </Link>
          <Link href="/dashboard" className="rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white">← Voltar ao painel</Link>
        </header>

        <section className="pt-8 sm:pt-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-[10px] font-medium tracking-[.14em] text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> ANÁLISE PERSONALIZADA SEMANAL
          </div>
          <h1 className="text-[clamp(2.5rem,5.5vw,4.7rem)] font-medium leading-[1.02] tracking-[-.07em] text-[#f3f6f2]">Sua carteira em <span className="font-serif italic font-normal text-emerald-300">perspectiva.</span></h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-400">Uma análise semanal dos ativos da sua alocação desejada, considerando seu perfil de investidor, objetivos, horizonte e tolerância a risco. Um relatório por semana para cada classe.</p>

          <section className="mt-8 rounded-[26px] border border-white/[0.1] bg-[#101f2b]/85 p-5 shadow-[0_30px_90px_rgba(0,0,0,.25)] backdrop-blur-xl sm:p-7">
            <h2 className="text-base font-medium text-white">Escolha uma classe de ativos</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">O relatório inclui todos os ativos da classe com alocação desejada acima de zero.</p>
            {loadingAssets ? (
              <div className="flex min-h-32 items-center justify-center gap-3 text-sm text-slate-400"><span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-200/25 border-t-emerald-300" />Carregando sua carteira…</div>
            ) : availableClasses.length === 0 ? (
              <div className="mt-5 rounded-2xl border border-dashed border-white/[0.12] px-5 py-7 text-center">
                <p className="text-sm font-medium text-white">Nenhuma ação ou BDR elegível</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">Defina uma alocação desejada para ações ou BDRs para gerar seu relatório.</p>
                <Link href="/allocations" className="mt-4 inline-flex rounded-full bg-emerald-300 px-4 py-2.5 text-xs font-semibold text-[#092019]">Atualizar alocação</Link>
              </div>
            ) : (
              <>
                <div className="mt-5 flex flex-wrap gap-2">
                  {availableClasses.map((value) => (
                    <button key={value} type="button" onClick={() => { setAssetClass(value); setReport(null); setError(""); }} className={`rounded-full border px-4 py-2.5 text-sm transition ${assetClass === value ? "border-emerald-200/50 bg-emerald-200/10 text-emerald-100" : "border-white/10 bg-white/[0.025] text-slate-300 hover:border-white/20"}`}>
                      {classLabels[value]}
                    </button>
                  ))}
                </div>
                {!!assetClass && <div className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-xs text-slate-400">{classAssets.length} {classAssets.length === 1 ? "ativo incluído" : "ativos incluídos"}: <span className="font-mono text-emerald-100">{classAssets.map((asset) => asset.tick_code).join(", ")}</span></div>}
                <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <button type="button" onClick={() => void generate()} disabled={!assetClass || generating} className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-emerald-300 px-6 text-sm font-semibold text-[#092019] transition hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-45">{generating ? "Gerando relatório…" : "Gerar relatório da carteira"}</button>
                  {generating && <p role="status" className="text-xs text-emerald-100/80">Analisando os relatórios dos seus ativos…</p>}
                </div>
              </>
            )}
            {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200/15 bg-rose-200/[0.05] px-4 py-3 text-sm text-rose-200">{error}</div>}
          </section>

          {report && <section className="mt-6 rounded-[26px] border border-white/[0.1] bg-[#101f2b]/85 p-5 shadow-[0_30px_90px_rgba(0,0,0,.2)] sm:p-7" aria-labelledby="user-report-title">
            <div className="mb-6 flex flex-col gap-3 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
              <div><div className="text-[10px] font-medium tracking-[.14em] text-emerald-200">RELATÓRIO SEMANAL DA CARTEIRA</div><h2 id="user-report-title" className="mt-2 text-xl font-semibold text-white">{classLabels[report.asset_class] || report.asset_class}</h2><p className="mt-1 text-xs text-slate-500">Período: {periodLabel(report.week_start, report.week_end)}</p><p className="mt-1 text-xs text-slate-500">Ativos analisados: {report.covered_assets.join(", ")}</p></div>
              {report.cached && <span className="inline-flex w-fit items-center rounded-full border border-sky-200/15 bg-sky-200/[0.05] px-3 py-1.5 text-[10px] text-sky-100">Relatório desta semana</span>}
            </div>
            <SafeMarkdown text={report.report} />
          </section>}
        </section>
        <footer className="mt-12 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">InvestAI · Análises semanais personalizadas com base na sua carteira.</footer>
      </div>
    </main>
  );
}
