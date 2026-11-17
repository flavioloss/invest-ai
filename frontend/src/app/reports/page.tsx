"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import SafeMarkdown from "../chat/SafeMarkdown";
import getApiUrl from "../../utils/api";

type WalletAsset = {
  asset_id: number;
  tick_code: string;
  asset_name: string | null;
  asset_class: string;
  desired_alloc: number;
};

type GeneratedReport = {
  asset_id: number;
  tick_code: string;
  week_start: string;
  week_end: string;
  report: string;
  cached: boolean;
  current_price: number | null;
  current_price_as_of: string | null;
  currency: string | null;
};

const supportedClasses = ["BDR", "Stock"];
const classLabels: Record<string, string> = { BDR: "BDRs", Stock: "Ações" };

type DropdownOption = { value: string; label: string };

const portugueseMonths = [
  "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
  "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro",
];

function formatReportPeriod(startValue: string, endValue: string) {
  const [startYear, startMonth, startDay] = startValue.split("-").map(Number);
  const [endYear, endMonth, endDay] = endValue.split("-").map(Number);
  if (![startYear, startMonth, startDay, endYear, endMonth, endDay].every(Number.isFinite)) {
    return startValue + " a " + endValue;
  }

  if (startYear === endYear && startMonth === endMonth) {
    return `${startDay} a ${endDay} de ${portugueseMonths[endMonth - 1]} de ${endYear}`;
  }
  const formattedStart = `${startDay} de ${portugueseMonths[startMonth - 1]}`;
  const formattedEnd = `${endDay} de ${portugueseMonths[endMonth - 1]}`;
  if (startYear === endYear) return `${formattedStart} a ${formattedEnd} de ${endYear}`;
  return `${formattedStart} de ${startYear} a ${formattedEnd} de ${endYear}`;
}

function ReportDropdown({
  label,
  value,
  options,
  placeholder,
  disabled = false,
  onChange,
}: {
  label: string;
  value: string;
  options: DropdownOption[];
  placeholder: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <span className="mb-2 block text-xs font-medium text-slate-300">{label}</span>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((wasOpen) => !wasOpen)}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className="flex h-12 w-full items-center justify-between gap-3 rounded-xl border border-white/[0.12] bg-[#0a1722] px-4 text-left text-sm text-white outline-none transition hover:border-white/20 focus:border-emerald-200/50 focus:ring-2 focus:ring-emerald-200/10 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className={selected ? "truncate" : "truncate text-slate-500"}>
          {selected?.label || placeholder}
        </span>
        <svg className={"h-4 w-4 shrink-0 text-slate-400 transition-transform " + (open ? "rotate-180" : "")} viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-30 mt-1 max-h-60 overflow-y-auto rounded-xl border border-white/[0.12] bg-[#0a1722] p-1.5 shadow-2xl"
        >
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === value}
              onClick={() => {
                onChange(option.value);
                setOpen(false);
              }}
              className={"block w-full rounded-lg px-3 py-2.5 text-left text-sm transition hover:bg-white/[0.07] " + (option.value === value ? "bg-white/[0.06] text-emerald-200" : "text-slate-200")}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ReportsPage() {
  const [assets, setAssets] = useState<WalletAsset[]>([]);
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<GeneratedReport | null>(null);

  useEffect(() => {
    const loadAssets = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        window.location.href = "/login";
        return;
      }

      try {
        const response = await fetch(getApiUrl() + "/allocations", {
          headers: { Authorization: "Bearer " + token },
        });
        if (response.status === 401) {
          localStorage.removeItem("token");
          window.location.href = "/login";
          return;
        }
        if (!response.ok) throw new Error("Não foi possível carregar sua carteira.");

        const data = await response.json();
        const eligibleAssets = (data.asset_allocations || []).filter(
          (asset: WalletAsset) =>
            supportedClasses.includes(asset.asset_class) &&
            Number(asset.desired_alloc) > 0,
        );
        setAssets(eligibleAssets);
        const firstClass = supportedClasses.find((assetClass) =>
          eligibleAssets.some((asset: WalletAsset) => asset.asset_class === assetClass),
        );
        if (firstClass) setSelectedClass(firstClass);
      } catch (loadError) {
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Não foi possível carregar sua carteira.",
        );
      } finally {
        setLoadingAssets(false);
      }
    };

    void loadAssets();
  }, []);

  const availableClasses = useMemo(
    () => supportedClasses.filter((assetClass) =>
      assets.some((asset) => asset.asset_class === assetClass),
    ),
    [assets],
  );
  const classAssets = useMemo(
    () => assets
      .filter((asset) => asset.asset_class === selectedClass)
      .sort((left, right) => left.tick_code.localeCompare(right.tick_code)),
    [assets, selectedClass],
  );

  const handleClassChange = (assetClass: string) => {
    setSelectedClass(assetClass);
    setSelectedAssetId("");
    setResult(null);
    setError("");
  };

  const handleGenerateReport = async () => {
    if (!selectedAssetId) return;
    const token = localStorage.getItem("token");
    if (!token) {
      window.location.href = "/login";
      return;
    }

    setGenerating(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch(
        getApiUrl() + "/assets/" + selectedAssetId + "/financial-report",
        {
          method: "POST",
          headers: { Authorization: "Bearer " + token },
        },
      );
      if (response.status === 401) {
        localStorage.removeItem("token");
        window.location.href = "/login";
        return;
      }
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          typeof data?.detail === "string"
            ? data.detail
            : "Não foi possível gerar o relatório. Tente novamente.",
        );
      }
      setResult(data);
    } catch (generationError) {
      setError(
        generationError instanceof Error
          ? generationError.message
          : "Não foi possível gerar o relatório. Tente novamente.",
      );
    } finally {
      setGenerating(false);
    }
  };

  const selectedAsset = assets.find(
    (asset) => String(asset.asset_id) === selectedAssetId,
  );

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
            <span className="text-[17px] font-semibold tracking-[-0.04em]">
              invest<span className="text-emerald-300">ai</span>
            </span>
          </Link>
          <Link href="/dashboard" className="rounded-full border border-white/10 bg-white/[0.035] px-4 py-2.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white">
            ← Voltar ao painel
          </Link>
        </header>

        <section className="pt-8 sm:pt-12">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-200/15 bg-emerald-200/[0.06] px-3 py-1.5 text-[10px] font-medium tracking-[.14em] text-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_12px_#6ee7b7]" />
            ANÁLISE SEMANAL DE ATIVOS
          </div>
          <h1 className="text-[clamp(2.5rem,5.5vw,4.7rem)] font-medium leading-[1.02] tracking-[-.07em] text-[#f3f6f2]">
            Relatórios de <span className="font-serif italic font-normal text-emerald-300">ativos.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-400">
            Gere uma análise semanal com preços, notícias e tendências para ações e BDRs da sua alocação desejada.
          </p>

          <section className="mt-8 rounded-[26px] border border-white/[0.1] bg-[#101f2b]/85 p-5 shadow-[0_30px_90px_rgba(0,0,0,.25)] backdrop-blur-xl sm:p-7">
            <div className="mb-6">
              <h2 className="text-base font-medium text-white">Escolha um ativo</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Por enquanto, relatórios estão disponíveis para BDRs e ações com alocação desejada maior que zero.
              </p>
            </div>

            {loadingAssets ? (
              <div className="flex min-h-32 items-center justify-center gap-3 text-sm text-slate-400">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-200/25 border-t-emerald-300" aria-hidden="true" />
                Carregando seus ativos…
              </div>
            ) : assets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/[0.12] px-5 py-7 text-center">
                <p className="text-sm font-medium text-white">Nenhum ativo disponível para relatório</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Defina uma alocação desejada para uma ação ou BDR para continuar.
                </p>
                <Link href="/allocations" className="mt-4 inline-flex items-center rounded-full bg-emerald-300 px-4 py-2.5 text-xs font-semibold text-[#092019] transition hover:bg-emerald-200">
                  Atualizar alocação
                </Link>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  <ReportDropdown
                    label="Classe do ativo"
                    value={selectedClass}
                    options={availableClasses.map((assetClass) => ({
                      value: assetClass,
                      label: classLabels[assetClass],
                    }))}
                    placeholder="Selecione uma classe"
                    disabled={generating}
                    onChange={handleClassChange}
                  />

                  <ReportDropdown
                    label="Ativo"
                    value={selectedAssetId}
                    options={classAssets.map((asset) => ({
                      value: String(asset.asset_id),
                      label: asset.tick_code + (asset.asset_name ? " — " + asset.asset_name : ""),
                    }))}
                    placeholder={selectedClass ? "Selecione um ativo" : "Escolha uma classe primeiro"}
                    disabled={!selectedClass || classAssets.length === 0 || generating}
                    onChange={(assetId) => {
                      setSelectedAssetId(assetId);
                      setResult(null);
                      setError("");
                    }}
                  />
                </div>

                {selectedAsset && (
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 text-xs">
                    <span className="font-mono font-semibold text-emerald-200">{selectedAsset.tick_code}</span>
                    <span className="text-slate-400">{selectedAsset.asset_name}</span>
                    <span className="text-slate-600">Alocação desejada: {(selectedAsset.desired_alloc * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</span>
                  </div>
                )}

                <div className="mt-6 flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                  <button
                    type="button"
                    onClick={() => void handleGenerateReport()}
                    disabled={!selectedAssetId || generating}
                    className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-emerald-300 px-6 text-sm font-semibold text-[#092019] shadow-[0_10px_40px_rgba(110,231,183,.12)] transition hover:-translate-y-0.5 hover:bg-emerald-200 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0"
                  >
                    Gerar Relatório
                  </button>
                  {generating && (
                    <p role="status" aria-live="polite" className="inline-flex items-center gap-2.5 text-xs text-emerald-100/80">
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-emerald-200/25 border-t-emerald-300" aria-hidden="true" />
                      Gerando Relatório
                    </p>
                  )}
                </div>
              </>
            )}

            {error && (
              <div role="alert" className="mt-5 rounded-xl border border-rose-200/15 bg-rose-200/[0.05] px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}
          </section>

          {result && (
            <section className="mt-6 rounded-[26px] border border-white/[0.1] bg-[#101f2b]/85 p-5 shadow-[0_30px_90px_rgba(0,0,0,.2)] backdrop-blur-xl sm:p-7" aria-labelledby="report-title">
              <div className="mb-6 flex flex-col gap-3 border-b border-white/[0.08] pb-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-[10px] font-medium tracking-[.14em] text-emerald-200">RELATÓRIO SEMANAL</div>
                  <h2 id="report-title" className="mt-2 text-xl font-semibold tracking-tight text-white">
                    {result.tick_code || selectedAsset?.tick_code}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Período: {formatReportPeriod(result.week_start, result.week_end)}
                  </p>
                </div>
                {result.cached && (
                  <span className="inline-flex w-fit items-center rounded-full border border-sky-200/15 bg-sky-200/[0.05] px-3 py-1.5 text-[10px] text-sky-100">
                    Relatório recuperado do cache
                  </span>
                )}
              </div>
              <div className="mb-5 rounded-2xl border border-emerald-200/10 bg-emerald-200/[0.035] px-4 py-3.5">
                <div className="text-[10px] font-medium tracking-[.12em] text-emerald-200/75">COTAÇÃO MAIS RECENTE</div>
                {result.current_price !== null ? (
                  <>
                    <div className="mt-1 text-lg font-semibold text-white">
                      {result.current_price.toLocaleString("pt-BR", {
                        style: "currency",
                        currency: result.currency || "BRL",
                      })}
                    </div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {result.current_price_as_of
                        ? "Dados de " + new Intl.DateTimeFormat("pt-BR", {
                            dateStyle: "short",
                            timeStyle: "short",
                            timeZone: "America/Sao_Paulo",
                          }).format(new Date(result.current_price_as_of))
                        : "Horário da cotação indisponível"}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-slate-400">Cotação indisponível no momento.</p>
                )}
              </div>
              <SafeMarkdown text={result.report} />
            </section>
          )}
        </section>

        <footer className="mt-12 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600">
          InvestAI · Análises baseadas em dados de mercado e notícias disponíveis.
        </footer>
      </div>
    </main>
  );
}
