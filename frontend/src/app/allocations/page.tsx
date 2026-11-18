"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import getApiUrl from "../../utils/api";
import Image from "next/image";
import Link from "next/link";

/* ── Toast ─────────────────────────────────────────────────────────── */
const Toast = ({
  message,
  type,
  duration,
  onDismiss,
}: {
  message: string;
  type: "success" | "error";
  duration: number;
  onDismiss: () => void;
}) => {
  useEffect(() => {
    const timer = setTimeout(onDismiss, duration);
    return () => clearTimeout(timer);
  }, [duration, onDismiss]);

  const colors =
    type === "success"
      ? "bg-emerald-900/90 text-emerald-200 border-emerald-700/50"
      : "bg-red-900/90 text-red-200 border-red-700/50";
  const barColor = type === "success" ? "bg-emerald-500" : "bg-red-500";
  const barBg = type === "success" ? "bg-emerald-950" : "bg-red-950";

  return (
    <div
      className={`fixed bottom-5 right-5 ${colors} border backdrop-blur-md p-4 rounded-xl shadow-2xl z-50`}
    >
      <div className="flex justify-between items-center gap-4">
        <span className="font-medium text-sm">{message}</span>
      </div>
      <div
        className={`absolute bottom-0 left-0 w-full ${barBg} h-1 rounded-b-xl overflow-hidden`}
      >
        <div
          className={`${barColor} h-1 animate-shrink`}
          style={
            { "--shrink-duration": `${duration}ms` } as React.CSSProperties
          }
        />
      </div>
    </div>
  );
};

const RemoveIcon = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 20 20"
    className="h-5 w-5"
    fill="none"
  >
    <circle cx="10" cy="10" r="9" fill="currentColor" />
    <path
      d="M6 10h8"
      stroke="white"
      strokeWidth="2"
      strokeLinecap="round"
    />
  </svg>
);

interface DropdownOption {
  value: string;
  label: string;
}

const AllocationDropdown = ({
  options,
  value,
  placeholder,
  ariaLabel,
  disabled = false,
  emptyMessage,
  onChange,
}: {
  options: DropdownOption[];
  value: string;
  placeholder: string;
  ariaLabel: string;
  disabled?: boolean;
  emptyMessage: string;
  onChange: (value: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;

    const updateMenuPosition = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;

      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const expectedHeight = Math.min(256, Math.max(48, options.length * 40));
      const openAbove = spaceBelow < expectedHeight && rect.top > expectedHeight;
      const maxHeight = Math.max(
        48,
        Math.min(256, openAbove ? rect.top - 8 : spaceBelow)
      );

      setMenuPosition({
        top: openAbove ? rect.top - maxHeight - 4 : rect.bottom + 4,
        left: rect.left,
        width: rect.width,
        maxHeight,
      });
    };

    const closeOnOutsidePointer = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !rootRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    updateMenuPosition();
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => {
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
    };
  }, [open, options.length]);

  return (
    <>
      <div ref={rootRef} className="relative min-w-0 flex-1 font-sans">
        <button
          ref={triggerRef}
          type="button"
          aria-label={ariaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          disabled={disabled}
          onClick={() => setOpen((previous) => !previous)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
          }}
          className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-left text-sm font-sans text-white transition hover:border-slate-500 focus:outline-none focus:ring-2 focus:ring-brand-accent disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="truncate">{selectedOption?.label || placeholder}</span>
          <svg
            className={`h-4 w-4 shrink-0 text-slate-300 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="m6 9 6 6 6-6"
            />
          </svg>
        </button>
      </div>
      {open && (
        menuPosition &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={ariaLabel}
            style={{
              top: menuPosition.top,
              left: menuPosition.left,
              width: menuPosition.width,
              maxHeight: menuPosition.maxHeight,
            }}
            className="fixed z-[100] overflow-y-auto rounded-lg border border-slate-600 bg-slate-800 p-1 font-sans shadow-xl"
          >
            {options.length === 0 ? (
              <p className="px-3 py-2 text-sm font-sans text-slate-400">
                {emptyMessage}
              </p>
            ) : (
              options.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={option.value === value}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left text-sm font-sans transition hover:bg-slate-700 ${
                    option.value === value
                      ? "bg-slate-700 text-white"
                      : "text-slate-200"
                  }`}
                >
                  {option.label}
                </button>
              ))
            )}
          </div>,
          document.body
        )
      )}
    </>
  );
};

/* ── Types ─────────────────────────────────────────────────────────── */
interface AssetClassAlloc {
  asset_class: string;
  current_alloc: number;
  desired_alloc: number;
  investment_value: number;
}

interface AssetAlloc {
  asset_id: number;
  tick_code: string;
  asset_name: string | null;
  asset_class: string;
  current_alloc: number;
  desired_alloc: number;
}

interface AvailableAsset {
  asset_id: number;
  tick_code: string;
  asset_name: string | null;
  asset_class: string;
}

/* ── Helpers ───────────────────────────────────────────────────────── */
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
const ALLOCATION_SUM_TOLERANCE = 0.000001;

const ASSET_CLASS_ICONS: Record<string, string> = {
  ETF: "📊",
  Stock: "📈",
  BDR: "🏦",
  FII: "🏢",
  "Renda fixa": "🔒",
  "Government bond": "🏛️",
  "Corporate bond": "📄",
  Cripto: "₿",
};

const ASSET_CLASS_CURRENCY: Record<string, "BRL" | "USD"> = {
  ETF: "USD",
  Stock: "USD",
  FII: "BRL",
  BDR: "BRL",
  "Renda fixa": "BRL",
  Cripto: "USD",
  "Government bond": "USD",
  "Corporate bond": "USD",
};

/* ── Main Page ─────────────────────────────────────────────────────── */
export default function AllocationsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingInvestments, setUpdatingInvestments] = useState(false);
  const [usdBrlRate, setUsdBrlRate] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  // Data
  const [classAllocs, setClassAllocs] = useState<AssetClassAlloc[]>([]);
  const [assetAllocs, setAssetAllocs] = useState<AssetAlloc[]>([]);
  const [availableAssetClasses, setAvailableAssetClasses] = useState<string[]>([]);
  const [availableAssets, setAvailableAssets] = useState<AvailableAsset[]>([]);
  const [selectedAssetClass, setSelectedAssetClass] = useState("");
  const [selectedAssetClassForAsset, setSelectedAssetClassForAsset] =
    useState("");
  const [selectedAssetId, setSelectedAssetId] = useState("");
  const [pendingAssetClassAdds, setPendingAssetClassAdds] = useState<string[]>([]);
  const [manuallyAddedAssetClasses, setManuallyAddedAssetClasses] =
    useState<string[]>([]);
  const [pendingAssetAdds, setPendingAssetAdds] = useState<number[]>([]);
  const [pendingAssetClassRemovals, setPendingAssetClassRemovals] =
    useState<string[]>([]);
  const [pendingAssetRemovals, setPendingAssetRemovals] = useState<number[]>([]);

  // Editable copies (desired_alloc only)
  const [editedClassAllocs, setEditedClassAllocs] = useState<
    Record<string, string>
  >({});
  const [editedAssetAllocs, setEditedAssetAllocs] = useState<
    Record<number, string>
  >({});

  // Collapsed sections
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});

  const [dirty, setDirty] = useState(false);

  /* ── Fetch allocations ───────────────────────────────────────────── */
  const fetchAllocations = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        window.location.href = "/login";
        return;
      }
      const res = await fetch(`${getApiUrl()}/allocations`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) throw new Error("Falha ao carregar alocações");
      const data = await res.json();

      setClassAllocs(data.asset_class_allocations);
      setAssetAllocs(data.asset_allocations);
      setAvailableAssetClasses(data.available_asset_classes || []);
      setAvailableAssets(data.available_assets || []);
      const rateResponse = await fetch(`${getApiUrl()}/exchange-rate`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      if (rateResponse.ok) {
        const rateData = await rateResponse.json();
        setUsdBrlRate(rateData.rate);
      } else {
        setUsdBrlRate(null);
      }

      // Initialize editable state
      const classEdits: Record<string, string> = {};
      for (const c of data.asset_class_allocations) {
        classEdits[c.asset_class] = (c.desired_alloc * 100).toFixed(2);
      }
      setEditedClassAllocs(classEdits);

      const assetEdits: Record<number, string> = {};
      for (const a of data.asset_allocations) {
        assetEdits[a.asset_id] = (a.desired_alloc * 100).toFixed(2);
      }
      setEditedAssetAllocs(assetEdits);
      setPendingAssetClassAdds([]);
      setManuallyAddedAssetClasses([]);
      setPendingAssetAdds([]);
      setPendingAssetClassRemovals([]);
      setPendingAssetRemovals([]);
      setDirty(false);
    } catch {
      setToast({
        message: "Não foi possível carregar as alocações. Verifique sua conexão e tente novamente.",
        type: "error",
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchAllocations();
  }, [fetchAllocations]);

  const handleUpdateInvestments = async () => {
    setUpdatingInvestments(true);
    try {
      const token = localStorage.getItem("token");
      const userResponse = await fetch(`${getApiUrl()}/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!userResponse.ok) throw new Error("Não foi possível obter os dados da conta.");
      const { user_id } = await userResponse.json();
      const response = await fetch(`${getApiUrl()}/update_user_investments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ user_id }),
      });
      if (!response.ok) throw new Error("Falha ao atualizar investimentos.");
      await fetchAllocations();
      setToast({ message: "Investimentos atualizados com sucesso.", type: "success" });
    } catch (error) {
      setToast({
        message: error instanceof Error ? error.message : "Falha ao atualizar investimentos.",
        type: "error",
      });
    } finally {
      setUpdatingInvestments(false);
    }
  };

  const convertedClassTotal = classAllocs.reduce((sum, item) => {
    const sourceCurrency = ASSET_CLASS_CURRENCY[item.asset_class] || "BRL";
    const convertedValue = sourceCurrency === "USD"
      ? (usdBrlRate ? item.investment_value * usdBrlRate : item.investment_value)
      : item.investment_value;
    return sum + convertedValue;
  }, 0);

  const currentAllocation = (item: AssetClassAlloc) => {
    if (convertedClassTotal <= 0 || usdBrlRate === null) {
      return item.current_alloc;
    }
    const sourceCurrency = ASSET_CLASS_CURRENCY[item.asset_class] || "BRL";
    const convertedValue = sourceCurrency === "USD"
      ? item.investment_value * (usdBrlRate || 1)
      : item.investment_value;
    return convertedValue / convertedClassTotal;
  };

  // Group assets by class and calculate each allocation total.
  const assetsByClass: Record<string, AssetAlloc[]> = {};
  for (const asset of assetAllocs) {
    if (!assetsByClass[asset.asset_class]) {
      assetsByClass[asset.asset_class] = [];
    }
    assetsByClass[asset.asset_class].push(asset);
  }

  const totalDesiredClass = Object.values(editedClassAllocs).reduce(
    (sum, value) => sum + (parseFloat(value) || 0),
    0
  );
  const totalDesiredAssetsByClass = Object.entries(assetsByClass).map(
    ([assetClass, assets]) => ({
      assetClass,
      total: assets.reduce(
        (sum, asset) =>
          sum + (parseFloat(editedAssetAllocs[asset.asset_id] || "0") || 0),
        0
      ),
    })
  );
  const classTotalIsNot100 =
    Math.abs(totalDesiredClass - 100) > ALLOCATION_SUM_TOLERANCE;
  const assetClassesNot100 = totalDesiredAssetsByClass
    .filter(({ total }) => Math.abs(total - 100) > ALLOCATION_SUM_TOLERANCE)
    .map(({ assetClass }) => assetClass);
  const hasAllocationTotalMismatch =
    classTotalIsNot100 || assetClassesNot100.length > 0;
  const hasInvalidAllocation = [
    ...Object.values(editedClassAllocs),
    ...Object.values(editedAssetAllocs),
  ].some((value) => {
    const parsed = Number(value);
    return (
      value.trim() === "" ||
      !Number.isFinite(parsed) ||
      parsed < 0 ||
      parsed > 100
    );
  });
  const availableAssetsToAdd = availableAssets.filter(
    (asset) =>
      !assetAllocs.some((included) => included.asset_id === asset.asset_id) &&
      !pendingAssetClassRemovals.includes(asset.asset_class)
  );
  const assetClassesAvailableToAdd = availableAssetClasses.filter(
    (assetClass) => !classAllocs.some((included) => included.asset_class === assetClass)
  );
  const assetClassesWithAvailableAssets = Array.from(
    new Set(availableAssetsToAdd.map((asset) => asset.asset_class))
  );
  const assetsInSelectedClass = availableAssetsToAdd.filter(
    (asset) =>
      asset.asset_class === selectedAssetClassForAsset &&
      !pendingAssetClassRemovals.includes(asset.asset_class)
  );

  /* ── Save allocations ────────────────────────────────────────────── */
  const handleSave = async () => {
    if (classTotalIsNot100) {
      setToast({
        message: `A soma das classes de ativo deve ser exatamente 100%. Total atual: ${totalDesiredClass.toFixed(2)}%.`,
        type: "error",
      });
      return;
    }
    if (assetClassesNot100.length > 0) {
      setToast({
        message: `A soma dos ativos em ${assetClassesNot100.join(", ")} deve ser exatamente 100% para cada classe.`,
        type: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const classPayload = classAllocs.map((c) => ({
        asset_class: c.asset_class,
        desired_alloc:
          parseFloat(editedClassAllocs[c.asset_class] || "0") / 100,
      }));
      const assetPayload = assetAllocs.map((a) => ({
        asset_id: a.asset_id,
        desired_alloc:
          parseFloat(editedAssetAllocs[a.asset_id]?.toString() || "0") / 100,
      }));

      const res = await fetch(`${getApiUrl()}/allocations`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: JSON.stringify({
          asset_class_allocations: classPayload,
          asset_allocations: assetPayload,
          add_asset_classes: pendingAssetClassAdds,
          add_asset_ids: pendingAssetAdds,
          remove_asset_classes: pendingAssetClassRemovals,
          remove_asset_ids: pendingAssetRemovals,
        }),
      });

      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      if (!res.ok) {
        const error = await res.json().catch(() => null);
        const errorMessage =
          typeof error?.detail === "string"
            ? error.detail
            : "Não foi possível salvar as alocações. Tente novamente.";
        setToast({ message: errorMessage, type: "error" });
        setSaving(false);
        return;
      }

      setToast({
        message: "Alocações salvas com sucesso!",
        type: "success",
      });
      await fetchAllocations();
    } catch {
      setToast({
        message: "Não foi possível salvar as alocações. Verifique sua conexão e tente novamente.",
        type: "error",
      });
    }
    setSaving(false);
  };

  const stageCatalogItem = (
    itemType: "classes" | "assets",
    payload: { asset_class: string } | { asset_id: number },
    successMessage: string
  ) => {
    if (itemType === "classes") {
      const assetClass = (payload as { asset_class: string }).asset_class;
      if (!classAllocs.some((item) => item.asset_class === assetClass)) {
        setClassAllocs((current) => [
          ...current,
          {
            asset_class: assetClass,
            current_alloc: 0,
            desired_alloc: 0,
            investment_value: 0,
          },
        ]);
        setEditedClassAllocs((current) => ({ ...current, [assetClass]: "0.00" }));
      }
      setPendingAssetClassAdds((current) =>
        current.includes(assetClass) ? current : [...current, assetClass]
      );
      setManuallyAddedAssetClasses((current) =>
        current.includes(assetClass) ? current : [...current, assetClass]
      );
      setSelectedAssetClass("");
    } else {
      const assetId = (payload as { asset_id: number }).asset_id;
      const asset = availableAssets.find((item) => item.asset_id === assetId);
      if (!asset) return;

      if (!assetAllocs.some((item) => item.asset_id === assetId)) {
        setAssetAllocs((current) => [
          ...current,
          { ...asset, current_alloc: 0, desired_alloc: 0 },
        ]);
        setEditedAssetAllocs((current) => ({ ...current, [assetId]: "0.00" }));
      }
      if (!classAllocs.some((item) => item.asset_class === asset.asset_class)) {
        setClassAllocs((current) =>
          current.some((item) => item.asset_class === asset.asset_class)
            ? current
            : [
                ...current,
                {
                  asset_class: asset.asset_class,
                  current_alloc: 0,
                  desired_alloc: 0,
                  investment_value: 0,
                },
              ]
        );
        setEditedClassAllocs((current) => ({
          ...current,
          [asset.asset_class]: current[asset.asset_class] ?? "0.00",
        }));
        setPendingAssetClassAdds((current) =>
          current.includes(asset.asset_class)
            ? current
            : [...current, asset.asset_class]
        );
      }
      setPendingAssetAdds((current) =>
        current.includes(assetId) ? current : [...current, assetId]
      );
      setSelectedAssetId("");
      setSelectedAssetClassForAsset("");
    }

    setDirty(true);
    setToast({ message: successMessage, type: "success" });
  };

  const handleRemoveAsset = (assetId: number) => {
    if (!window.confirm("Tem certeza que deseja remover?")) return;

    const removedAsset = assetAllocs.find((asset) => asset.asset_id === assetId);
    const wasPendingAddition = pendingAssetAdds.includes(assetId);
    setAssetAllocs((current) => current.filter((asset) => asset.asset_id !== assetId));
    setEditedAssetAllocs((current) => {
      const next = { ...current };
      delete next[assetId];
      return next;
    });

    if (wasPendingAddition) {
      setPendingAssetAdds((current) => current.filter((id) => id !== assetId));
      if (
        removedAsset &&
        pendingAssetClassAdds.includes(removedAsset.asset_class) &&
        !manuallyAddedAssetClasses.includes(removedAsset.asset_class) &&
        !assetAllocs.some(
          (asset) =>
            asset.asset_id !== assetId &&
            asset.asset_class === removedAsset.asset_class
        )
      ) {
        setPendingAssetClassAdds((current) =>
          current.filter((name) => name !== removedAsset.asset_class)
        );
        setClassAllocs((current) =>
          current.filter((item) => item.asset_class !== removedAsset.asset_class)
        );
        setEditedClassAllocs((current) => {
          const next = { ...current };
          delete next[removedAsset.asset_class];
          return next;
        });
      }
    } else {
      setPendingAssetRemovals((current) =>
        current.includes(assetId) ? current : [...current, assetId]
      );
    }
    setDirty(true);
    setToast({
      message: "Ativo removido da lista. Clique em Salvar mudanças para confirmar.",
      type: "success",
    });
  };

  const handleRemoveAssetClass = (assetClass: string) => {
    if (!window.confirm("Tem certeza que deseja remover?")) return;

    const assetsInClass = assetAllocs.filter(
      (asset) => asset.asset_class === assetClass
    );
    const pendingAddedAssetIds = new Set(pendingAssetAdds);
    const existingAssetIds = assetsInClass
      .map((asset) => asset.asset_id)
      .filter((assetId) => !pendingAddedAssetIds.has(assetId));

    setAssetAllocs((current) =>
      current.filter((asset) => asset.asset_class !== assetClass)
    );
    setEditedAssetAllocs((current) => {
      const next = { ...current };
      for (const asset of assetsInClass) delete next[asset.asset_id];
      return next;
    });
    setClassAllocs((current) =>
      current.filter((item) => item.asset_class !== assetClass)
    );
    setEditedClassAllocs((current) => {
      const next = { ...current };
      delete next[assetClass];
      return next;
    });

    setPendingAssetAdds((current) =>
      current.filter((assetId) => !assetsInClass.some((asset) => asset.asset_id === assetId))
    );
    setPendingAssetRemovals((current) =>
      current.filter((assetId) => !assetsInClass.some((asset) => asset.asset_id === assetId))
    );

    if (pendingAssetClassAdds.includes(assetClass)) {
      setPendingAssetClassAdds((current) =>
        current.filter((name) => name !== assetClass)
      );
      setPendingAssetRemovals((current) =>
        Array.from(new Set([...current, ...existingAssetIds]))
      );
    } else {
      setPendingAssetClassRemovals((current) =>
        current.includes(assetClass) ? current : [...current, assetClass]
      );
    }
    setManuallyAddedAssetClasses((current) =>
      current.filter((name) => name !== assetClass)
    );

    if (selectedAssetClassForAsset === assetClass) {
      setSelectedAssetClassForAsset("");
      setSelectedAssetId("");
    }
    setDirty(true);
    setToast({
      message: `Classe ${assetClass} e seus ativos removidos da lista. Clique em Salvar mudanças para confirmar.`,
      type: "success",
    });
  };

  /* ── Handlers ────────────────────────────────────────────────────── */
  const handleClassChange = (assetClass: string, value: string) => {
    setEditedClassAllocs((prev) => ({ ...prev, [assetClass]: value }));
    setDirty(true);
  };

  const handleAssetChange = (assetId: number, value: string) => {
    setEditedAssetAllocs((prev) => ({ ...prev, [assetId]: value }));
    setDirty(true);
  };

  const toggleSection = (assetClass: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [assetClass]: !prev[assetClass],
    }));
  };

  /* ── Render ──────────────────────────────────────────────────────── */
  return (
    <div className="flex flex-col items-center justify-start min-h-screen bg-gradient-to-tr from-brand-dark via-slate-900 to-slate-950 text-slate-100 p-4 md:p-8">
      {/* Header */}
      <div className="w-full max-w-5xl flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Image
            src="/investai_icon.png"
            alt="Logo"
            width={36}
            height={36}
            className="object-contain"
          />
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
            Alocações
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUpdateInvestments}
            disabled={updatingInvestments || loading || dirty}
            className="px-4 py-2 text-sm font-semibold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700/60 rounded-xl disabled:cursor-not-allowed disabled:opacity-50"
          >
            {updatingInvestments ? "Sincronizando..." : "Sincronizar Investimentos"}
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 text-sm font-semibold text-slate-300 bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 rounded-xl btn-secondary"
          >
            ← Voltar ao Painel
          </Link>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-3 border-brand-accent border-t-transparent rounded-full animate-spin" />
        </div>
      ) : (
        <div className="w-full max-w-5xl space-y-8">
          {/* ═══ ASSET CLASS ALLOCATIONS ═══ */}
          <section className="bg-slate-900/60 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-800/80">
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span className="text-brand-accent">◆</span> Alocação por Classe
                de Ativo
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Defina a porcentagem desejada para cada classe de ativo.
                {" "}
                <span
                  className={`font-semibold ${
                    classTotalIsNot100
                      ? "text-red-400"
                      : "text-emerald-400"
                  }`}
                >
                  Total: {totalDesiredClass.toFixed(2)}%
                </span>
                {classTotalIsNot100 && (
                  <span className="ml-2 font-semibold text-red-400" role="alert">
                    O total deve ser exatamente 100%.
                  </span>
                )}
              </p>
              <div className="mt-4 flex max-w-2xl flex-col gap-2 sm:flex-row">
                <AllocationDropdown
                  ariaLabel="Classe de ativo disponível"
                  value={selectedAssetClass}
                  onChange={setSelectedAssetClass}
                  options={assetClassesAvailableToAdd.map((assetClass) => ({
                    value: assetClass,
                    label: assetClass,
                  }))}
                  placeholder="Selecione uma classe disponível"
                  emptyMessage="Todas as classes já foram incluídas."
                  disabled={saving || assetClassesAvailableToAdd.length === 0}
                />
                <button
                  type="button"
                  onClick={() =>
                    stageCatalogItem(
                      "classes",
                      { asset_class: selectedAssetClass },
                      `Classe ${selectedAssetClass} preparada com alocações em 0%. Clique em Salvar mudanças para confirmar.`
                    )
                  }
                  disabled={saving || !selectedAssetClass}
                  className="rounded-lg border border-blue-400/40 bg-blue-500/15 px-4 py-2 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Adicionar classe
                </button>
              </div>
              {assetClassesAvailableToAdd.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  Todas as classes disponíveis já foram incluídas.
                </p>
              )}
            </div>

            {/* Desktop table header */}
            <div className="hidden md:grid grid-cols-[2fr_1fr_1fr_auto] gap-4 px-6 py-3 bg-slate-950/20 text-xs font-semibold text-slate-400 uppercase tracking-wider border-b border-slate-800/50">
              <span>Classe de Ativo</span>
              <span className="text-center">Alocação Atual</span>
              <span className="text-center">Alocação Desejada (%)</span>
            </div>

            <div className="divide-y divide-slate-800/50">
              {classAllocs.map((c) => (
                <div
                  key={c.asset_class}
                  className="grid grid-cols-1 md:grid-cols-[2fr_1fr_1fr_auto] gap-2 md:gap-4 px-6 py-4 items-center hover:bg-slate-800/20 transition-colors"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">
                      {ASSET_CLASS_ICONS[c.asset_class] || "📁"}
                    </span>
                    <span className="font-semibold text-white text-sm">
                      {c.asset_class}
                    </span>
                  </div>

                  <div className="flex items-center justify-between md:justify-center gap-2">
                    <span className="text-xs text-slate-400 md:hidden">
                      Atual:
                    </span>
                    <div className="flex items-center gap-2">
                      <div className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-brand-accent rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(currentAllocation(c) * 100, 100)}%`,
                          }}
                        />
                      </div>
                      <span className="text-sm font-semibold text-slate-200 font-mono min-w-[52px] text-right">
                        {pct(currentAllocation(c))}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between md:justify-center gap-2">
                    <span className="text-xs text-slate-400 md:hidden">
                      Desejada:
                    </span>
                    <div className="relative">
                      <input
                        id={`class-alloc-${c.asset_class}`}
                        type="number"
                        aria-label={`Alocação desejada para ${c.asset_class}, em porcentagem`}
                        step="0.01"
                        min="0"
                        max="100"
                        value={editedClassAllocs[c.asset_class] ?? ""}
                        onChange={(e) =>
                          handleClassChange(c.asset_class, e.target.value)
                        }
                        className="allocation-input w-32 px-3 pr-8 py-2 bg-slate-800 border border-slate-600 rounded-xl text-white text-sm font-semibold font-mono text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all"
                      />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs font-semibold pointer-events-none">
                        %
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`Remover classe ${c.asset_class}`}
                    title="Remover classe"
                    onClick={() => handleRemoveAssetClass(c.asset_class)}
                    disabled={saving}
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-start rounded-full text-rose-400 transition hover:bg-rose-500/10 hover:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-400/60 disabled:cursor-not-allowed disabled:opacity-50 md:justify-self-end"
                  >
                    <RemoveIcon />
                  </button>
                </div>
              ))}
              {classAllocs.length === 0 && (
                <p className="px-6 py-5 text-sm text-slate-400">
                  Nenhuma alocação de classe cadastrada para este usuário.
                </p>
              )}
            </div>
          </section>

          {/* ═══ INDIVIDUAL ASSET ALLOCATIONS ═══ */}
          <section className="bg-slate-900/60 backdrop-blur-md border border-slate-800/80 rounded-2xl shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-slate-950/40 border-b border-slate-800/80">
              <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
                <span className="text-brand-accent">◆</span> Alocação por Ativo
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Defina a porcentagem desejada para cada ativo dentro de sua
                classe.
              </p>
              <div className="mt-4 flex max-w-3xl flex-col gap-2 sm:flex-row">
                <AllocationDropdown
                  ariaLabel="Classe dos ativos disponíveis para inclusão"
                  value={selectedAssetClassForAsset}
                  onChange={(value) => {
                    setSelectedAssetClassForAsset(value);
                    setSelectedAssetId("");
                  }}
                  options={assetClassesWithAvailableAssets.map((assetClass) => ({
                    value: assetClass,
                    label: assetClass,
                  }))}
                  placeholder="Selecione uma classe"
                  emptyMessage="Não há classes com ativos disponíveis."
                  disabled={saving || assetClassesWithAvailableAssets.length === 0}
                />
                <AllocationDropdown
                  ariaLabel="Ativo disponível na classe selecionada"
                  value={selectedAssetId}
                  onChange={setSelectedAssetId}
                  options={assetsInSelectedClass.map((asset) => ({
                    value: String(asset.asset_id),
                    label: `${asset.tick_code} — ${asset.asset_name || "Sem nome"}`,
                  }))}
                  placeholder={
                    selectedAssetClassForAsset
                      ? "Selecione um ativo disponível"
                      : "Selecione uma classe primeiro"
                  }
                  emptyMessage="Todos os ativos desta classe já foram incluídos."
                  disabled={
                    saving ||
                    !selectedAssetClassForAsset ||
                    assetsInSelectedClass.length === 0
                  }
                />
                <button
                  type="button"
                  onClick={() =>
                    stageCatalogItem(
                      "assets",
                      { asset_id: Number(selectedAssetId) },
                      "Ativo preparado na lista com alocação atual e desejada em 0%. Clique em Salvar mudanças para confirmar."
                    )
                  }
                  disabled={saving || !selectedAssetId}
                  className="rounded-lg border border-blue-400/40 bg-blue-500/15 px-4 py-2 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Adicionar ativo
                </button>
              </div>
              {assetClassesWithAvailableAssets.length === 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  Todos os ativos disponíveis já foram incluídos.
                </p>
              )}
            </div>

            <div className="divide-y divide-slate-800/50">
              {assetAllocs.length === 0 && (
                <p className="px-6 py-5 text-sm text-slate-400">
                  Nenhuma alocação de ativo cadastrada para este usuário.
                </p>
              )}
              {Object.entries(assetsByClass).map(([assetClass, assets]) => {
                const isCollapsed = collapsedSections[assetClass];
                const totalDesiredAssets = assets.reduce(
                  (sum, a) =>
                    sum +
                    (parseFloat(
                      editedAssetAllocs[a.asset_id]?.toString() || "0"
                    ) || 0),
                  0
                );

                return (
                  <div key={assetClass}>
                    {/* Group header */}
                    <button
                      onClick={() => toggleSection(assetClass)}
                      className="w-full flex items-center justify-between px-6 py-3.5 bg-slate-950/30 hover:bg-slate-800/30 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-base">
                          {ASSET_CLASS_ICONS[assetClass] || "📁"}
                        </span>
                        <span className="font-semibold text-white text-sm">
                          {assetClass}
                        </span>
                        <span className="text-xs text-slate-500">
                          ({assets.length}{" "}
                          {assets.length === 1 ? "ativo" : "ativos"})
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`text-xs font-semibold ${
                            Math.abs(totalDesiredAssets - 100) > ALLOCATION_SUM_TOLERANCE
                              ? "text-red-400"
                              : "text-emerald-400"
                          }`}
                        >
                          Total: {totalDesiredAssets.toFixed(2)}%
                        </span>
                        {Math.abs(totalDesiredAssets - 100) > ALLOCATION_SUM_TOLERANCE && (
                          <span className="text-[10px] font-semibold text-red-400">
                            Deve totalizar 100%
                          </span>
                        )}
                        <svg
                          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                            isCollapsed ? "" : "rotate-180"
                          }`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth="2"
                            d="M19 9l-7 7-7-7"
                          />
                        </svg>
                      </div>
                    </button>

                    {/* Assets in group */}
                    {!isCollapsed && (
                      <div>
                        {/* Column headers (desktop) */}
                        <div className="hidden md:grid grid-cols-[1.5fr_1.7fr_1fr_1fr_auto] gap-4 px-6 py-2 bg-slate-950/15 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          <span>Ativo</span>
                          <span>Nome</span>
                          <span className="text-center">Atual</span>
                          <span className="text-center">Desejada (%)</span>
                          <span className="text-right">Ação</span>
                        </div>

                        <div className="divide-y divide-slate-800/30">
                          {assets.map((a) => (
                            <div
                              key={a.asset_id}
                              className="grid grid-cols-1 md:grid-cols-[1.5fr_1.7fr_1fr_1fr_auto] gap-2 md:gap-4 px-6 py-3 items-center hover:bg-slate-800/15 transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-brand-accent text-sm font-bold">
                                  {a.tick_code}
                                </span>
                              </div>

                              <span className="text-xs text-slate-400 truncate hidden md:block">
                                {a.asset_name}
                              </span>

                              <div className="flex items-center justify-between md:justify-center gap-2">
                                <span className="text-xs text-slate-400 md:hidden">
                                  Atual:
                                </span>
                                <div className="flex items-center gap-2">
                                  <div className="w-16 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-sky-500 rounded-full transition-all duration-500"
                                      style={{
                                        width: `${Math.min(
                                          a.current_alloc * 100,
                                          100
                                        )}%`,
                                      }}
                                    />
                                  </div>
                                  <span className="text-sm font-semibold text-slate-200 font-mono min-w-[52px] text-right">
                                    {pct(a.current_alloc)}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center justify-between md:justify-center gap-2">
                                <span className="text-xs text-slate-400 md:hidden">
                                  Desejada:
                                </span>
                                <div className="relative">
                                  <input
                                    id={`asset-alloc-${a.asset_id}`}
                                    type="number"
                                    aria-label={`Alocação desejada para ${a.tick_code}, em porcentagem`}
                                    step="0.01"
                                    min="0"
                                    max="100"
                                    value={
                                      editedAssetAllocs[a.asset_id] ?? ""
                                    }
                                    onChange={(e) =>
                                      handleAssetChange(
                                        a.asset_id,
                                        e.target.value
                                      )
                                    }
                                    className="allocation-input w-32 px-3 pr-8 py-2 bg-slate-800 border border-slate-600 rounded-lg text-white text-sm font-semibold font-mono text-right tabular-nums focus:outline-none focus:ring-2 focus:ring-brand-accent focus:border-transparent transition-all"
                                  />
                                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-300 text-xs font-semibold pointer-events-none">
                                    %
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                aria-label={`Remover ativo ${a.tick_code}`}
                                title="Remover ativo"
                                onClick={() => handleRemoveAsset(a.asset_id)}
                                disabled={saving}
                                className="inline-flex h-8 w-8 items-center justify-center justify-self-start rounded-full text-rose-400 transition hover:bg-rose-500/10 hover:text-rose-300 focus:outline-none focus:ring-2 focus:ring-rose-400/60 disabled:cursor-not-allowed disabled:opacity-50 md:justify-self-end"
                              >
                                <RemoveIcon />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* ═══ SAVE BUTTON ═══ */}
          <div className="flex flex-col items-end gap-3 pb-8">
            {dirty && (
              <p className="max-w-2xl text-right text-sm text-amber-200">
                Inclusões, remoções e alterações estão pendentes. Elas só serão aplicadas ao clicar em Salvar mudanças.
              </p>
            )}
            {hasAllocationTotalMismatch && (
              <p className="max-w-2xl text-right text-sm font-medium text-red-300" role="alert">
                {classTotalIsNot100
                  ? `A soma das classes de ativo deve ser exatamente 100% (atual: ${totalDesiredClass.toFixed(2)}%).`
                  : `A soma dos ativos em ${assetClassesNot100.join(", ")} deve ser exatamente 100% para cada classe.`}
              </p>
            )}
            <button
              id="save-allocation-btn"
              onClick={handleSave}
              disabled={saving || !dirty || hasInvalidAllocation}
              className={`px-8 py-3.5 text-sm font-bold text-white rounded-xl shadow-lg btn-primary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent cursor-pointer transition-all ${
                saving || !dirty || hasInvalidAllocation
                  ? "bg-slate-700 cursor-not-allowed opacity-50"
                  : "bg-brand-accent hover:bg-brand-accent/90"
              }`}
            >
              {saving ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Salvando...
                </span>
              ) : (
                "Salvar mudanças"
              )}
            </button>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          duration={3500}
          onDismiss={() => setToast(null)}
        />
      )}
    </div>
  );
}
