"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Cpu,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Tag,
  Trash2,
} from "lucide-react";
import type { CategoryItem, ProviderConfig } from "@/types/kanban";
import { SearchableSelect, type SelectOption } from "./SearchableSelect";

interface SettingsViewProps {
  categories: CategoryItem[];
  onCategoriesChange: (next: CategoryItem[]) => void;
  onNotify: (text: string, tone?: "success" | "error") => void;
}

const CAT_COLORS = [
  "#52525B",
  "#2563EB",
  "#0D9488",
  "#16A34A",
  "#D97706",
  "#DC2626",
  "#9333EA",
];

export function SettingsView({
  categories,
  onCategoriesChange,
  onNotify,
}: SettingsViewProps) {
  const [catName, setCatName] = useState("");
  const [catColor, setCatColor] = useState("#2563EB");
  const [savingCat, setSavingCat] = useState(false);
  const [providers, setProviders] = useState<ProviderConfig[]>([]);
  const [loadingList, setLoadingList] = useState(true);

  const [name, setName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);

  const [loadedModels, setLoadedModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [loadingModels, setLoadingModels] = useState(false);
  const [saving, setSaving] = useState(false);
  const [refreshingId, setRefreshingId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/providers")
      .then((r) => r.json())
      .then((d: { providers?: ProviderConfig[] }) => {
        if (d.providers) setProviders(d.providers);
      })
      .catch(() => {})
      .finally(() => setLoadingList(false));
  }, []);

  const modelOptions: SelectOption<string>[] = useMemo(
    () => loadedModels.map((m) => ({ value: m, label: m })),
    [loadedModels]
  );

  const tryBrowserFetchModels = async (rawUrl: string, key: string): Promise<string[] | null> => {
    const base = rawUrl.trim().replace(/\/+$/, "");
    const urls = [`${base}/models`];
    if (!base.endsWith("/v1")) {
      urls.push(`${base}/v1/models`, `${base}/api/tags`);
    }
    const headers: Record<string, string> = { Accept: "application/json" };
    if (key.trim()) {
      headers.Authorization = `Bearer ${key.trim()}`;
      headers["x-api-key"] = key.trim();
    }
    for (const u of urls) {
      try {
        const r = await fetch(u, { headers });
        if (!r.ok) continue;
        const j = (await r.json()) as { data?: Array<{ id?: string }>; models?: Array<{ id?: string; name?: string }> };
        const list = Array.isArray(j.data)
          ? j.data.map((m) => m.id ?? "").filter(Boolean)
          : Array.isArray(j.models)
            ? j.models.map((m) => m.id ?? m.name ?? "").filter(Boolean)
            : [];
        if (list.length > 0) return Array.from(new Set(list)).sort();
      } catch {
        // Ignore CORS / network errors
      }
    }
    return null;
  };

  const handleLoadModels = async () => {
    if (!baseUrl.trim()) {
      onNotify("Enter a Base URL first.", "error");
      return;
    }
    setLoadingModels(true);
    try {
      const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.|10\.)/i.test(baseUrl.trim());
      if (isLocal) {
        const localModels = await tryBrowserFetchModels(baseUrl, apiKey);
        if (localModels) {
          setLoadedModels(localModels);
          setSelectedModel(localModels[0] ?? "");
          onNotify(`Loaded ${localModels.length} models from local endpoint.`);
          return;
        }
      }

      const res = await fetch("/api/providers/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: baseUrl.trim(), apiKey: apiKey.trim() }),
      });
      const data = (await res.json()) as { models?: string[]; error?: string };
      if (!res.ok || !data.models) {
        const fallback = await tryBrowserFetchModels(baseUrl, apiKey);
        if (fallback) {
          setLoadedModels(fallback);
          setSelectedModel(fallback[0] ?? "");
          onNotify(`Loaded ${fallback.length} models from endpoint.`);
          return;
        }
        onNotify(data.error ?? "Failed to load models.", "error");
        return;
      }
      setLoadedModels(data.models);
      setSelectedModel(data.models[0] ?? "");
      onNotify(`Loaded ${data.models.length} models from endpoint.`);
    } catch {
      onNotify("Network error loading models.", "error");
    } finally {
      setLoadingModels(false);
    }
  };

  const handleSaveProvider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !baseUrl.trim() || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/providers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          baseUrl: baseUrl.trim(),
          apiKey: apiKey.trim(),
          selectedModel,
          models: loadedModels,
        }),
      });
      const data = (await res.json()) as {
        provider?: ProviderConfig;
        error?: string;
      };
      if (!res.ok || !data.provider) {
        onNotify(data.error ?? "Failed to save provider.", "error");
        return;
      }
      setProviders((prev) => [data.provider!, ...prev]);
      setName("");
      setBaseUrl("");
      setApiKey("");
      setLoadedModels([]);
      setSelectedModel("");
      onNotify(`Saved provider "${data.provider.name}".`);
    } catch {
      onNotify("Failed to save provider.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProvider = async (
    id: string,
    patch: { selectedModel?: string; models?: string[]; isActive?: boolean }
  ) => {
    const res = await fetch(`/api/providers/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onNotify("Failed to update provider.", "error");
      return;
    }
    const data = (await res.json()) as { provider: ProviderConfig };
    setProviders((prev) =>
      prev.map((p) => {
        if (p.id === id) return data.provider;
        return patch.isActive ? { ...p, isActive: false } : p;
      })
    );
    if (patch.isActive) onNotify(`Active provider: ${data.provider.name}`);
  };

  const handleRefreshExisting = async (provider: ProviderConfig) => {
    setRefreshingId(provider.id);
    try {
      const res = await fetch("/api/providers/models", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          baseUrl: provider.baseUrl,
          providerId: provider.id,
        }),
      });
      const data = (await res.json()) as { models?: string[]; error?: string };
      if (!res.ok || !data.models) {
        onNotify(data.error ?? "Could not refresh models.", "error");
        return;
      }
      await handleUpdateProvider(provider.id, {
        models: data.models,
        selectedModel: data.models.includes(provider.selectedModel)
          ? provider.selectedModel
          : (data.models[0] ?? ""),
      });
      onNotify(`Refreshed ${data.models.length} models for ${provider.name}.`);
    } finally {
      setRefreshingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/providers/${id}`, { method: "DELETE" });
    if (!res.ok) {
      onNotify("Failed to delete provider.", "error");
      return;
    }
    setProviders((prev) => prev.filter((p) => p.id !== id));
    onNotify("Provider removed.");
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim() || savingCat) return;
    setSavingCat(true);
    try {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: catName.trim(), color: catColor }),
      });
      const data = (await res.json()) as {
        category?: CategoryItem;
        error?: string;
      };
      if (!res.ok || !data.category) {
        onNotify(data.error ?? "Failed to add category.", "error");
        return;
      }
      onCategoriesChange([...categories, data.category]);
      setCatName("");
      onNotify(`Added category "${data.category.name}".`);
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
    if (!res.ok) {
      onNotify("Failed to delete category.", "error");
      return;
    }
    onCategoriesChange(categories.filter((c) => c.id !== id));
    onNotify("Category removed.");
  };

  return (
    <div className="p-6 max-w-4xl space-y-8">
      {/* Master Categories Section */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            Task Categories (Master)
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Manage categories used to group tasks manually or automatically via
            AI Assistant.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#e6e6e3] p-5 space-y-4">
          <form
            onSubmit={handleAddCategory}
            className="flex flex-col sm:flex-row sm:items-center gap-3"
          >
            <input
              required
              type="text"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category name (e.g. Marketing, Health, Operations)"
              className="flex-1 h-8 px-2.5 rounded-md border border-[#e6e6e3] text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />

            <div className="flex items-center gap-1.5">
              {CAT_COLORS.map((col) => (
                <button
                  key={col}
                  type="button"
                  aria-label={`Select color ${col}`}
                  onClick={() => setCatColor(col)}
                  className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                    catColor === col
                      ? "ring-2 ring-offset-2 ring-zinc-900 scale-110"
                      : "hover:scale-105"
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={savingCat || !catName.trim()}
              className="h-8 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Category
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-1">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-[#e6e6e3] bg-[#fbfbfa] text-xs text-zinc-800"
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: cat.color }}
                />
                <Tag className="w-3 h-3 text-zinc-400" />
                <span className="font-medium">{cat.name}</span>
                <button
                  type="button"
                  aria-label={`Delete ${cat.name}`}
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="text-zinc-400 hover:text-red-600 cursor-pointer ml-0.5"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="border-t border-[#e6e6e3]" />

      {/* Custom Endpoint Providers Section */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-semibold text-zinc-900">
            Custom Endpoint Providers
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Connect any OpenAI-compatible API, LiteLLM proxy, OpenRouter, or
            local Ollama endpoint and load its available models.
          </p>
        </div>

      {/* Add Custom Endpoint Form */}
      <form
        onSubmit={handleSaveProvider}
        className="bg-white rounded-xl border border-[#e6e6e3] p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <label className="block">
            <span className="text-zinc-600 font-medium">Provider Name</span>
            <input
              required
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. OpenRouter, Local Ollama, LiteLLM"
              className="mt-1 w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </label>

          <label className="block">
            <span className="text-zinc-600 font-medium">Base URL</span>
            <input
              required
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://openrouter.ai/api/v1"
              className="mt-1 w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs items-end">
          <label className="block">
            <span className="text-zinc-600 font-medium">
              API Key <span className="text-zinc-400 font-normal">(optional for local)</span>
            </span>
            <div className="relative mt-1">
              <input
                type={showKey ? "text" : "password"}
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full h-8 pl-2.5 pr-8 rounded-md border border-[#e6e6e3] font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
              <button
                type="button"
                onClick={() => setShowKey((v) => !v)}
                aria-label={showKey ? "Hide API key" : "Show API key"}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700 cursor-pointer"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={loadingModels || !baseUrl.trim()}
              onClick={handleLoadModels}
              className="h-8 px-3 rounded-md border border-[#e6e6e3] bg-[#f4f4f2] hover:bg-zinc-200/80 text-zinc-900 text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {loadingModels ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              {loadingModels ? "Loading..." : "Load Models"}
            </button>

            {loadedModels.length > 0 && (
              <span className="font-mono text-[11px] text-emerald-700">
                {loadedModels.length} models found
              </span>
            )}
          </div>
        </div>

        {/* Model Selector (appears after loading or allows manual entry) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs items-end pt-1 border-t border-zinc-100">
          <div>
            <span className="text-zinc-600 font-medium block mb-1">
              Default Model
            </span>
            {loadedModels.length > 0 ? (
              <SearchableSelect
                allowCustom
                value={selectedModel}
                options={modelOptions}
                onChange={setSelectedModel}
                placeholder="Select or type a model..."
                searchPlaceholder="Search or type custom model ID..."
                ariaLabel="Select default model"
              />
            ) : (
              <input
                type="text"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value)}
                placeholder="Click Load Models or type model ID"
                className="w-full h-8 px-2.5 rounded-md border border-[#e6e6e3] font-mono text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-900"
              />
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || !name.trim() || !baseUrl.trim()}
              className="h-8 px-3.5 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer transition-transform active:scale-[0.985]"
            >
              <Plus className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Save Provider"}
            </button>
          </div>
        </div>
      </form>

      {/* Saved Providers */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-zinc-700">
          Configured Endpoints ({providers.length})
        </div>

        {loadingList && (
          <div className="p-6 rounded-xl border border-[#e6e6e3] bg-white text-xs text-zinc-400">
            Loading saved endpoints...
          </div>
        )}

        {!loadingList && providers.length === 0 && (
          <div className="p-6 rounded-xl border border-dashed border-[#e6e6e3] bg-white text-xs text-zinc-500">
            No custom endpoint configured yet. Add one above to fetch and select
            available models.
          </div>
        )}

        {providers.map((p) => (
          <div
            key={p.id}
            className="bg-white rounded-xl border border-[#e6e6e3] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2">
                <Cpu className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="text-[13px] font-semibold text-zinc-900">
                  {p.name}
                </span>
                {p.isActive && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono text-[10px] font-medium">
                    <Check className="w-2.5 h-2.5" />
                    Active
                  </span>
                )}
              </div>
              <div className="font-mono text-[11px] text-zinc-500 truncate">
                {p.baseUrl}
                {p.hasApiKey && (
                  <span className="ml-2 text-zinc-400">· {p.apiKeyMasked}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              {p.models.length > 0 ? (
                <div className="w-52">
                  <SearchableSelect
                    compact
                    allowCustom
                    value={p.selectedModel}
                    options={p.models.map((m) => ({ value: m, label: m }))}
                    onChange={(val) =>
                      handleUpdateProvider(p.id, { selectedModel: val })
                    }
                    searchPlaceholder="Filter or type custom model..."
                    ariaLabel={`Model for ${p.name}`}
                    align="right"
                  />
                </div>
              ) : (
                <span className="font-mono text-[11px] text-zinc-400">
                  {p.selectedModel || "No models loaded"}
                </span>
              )}

              <button
                type="button"
                title="Refresh models from endpoint"
                disabled={refreshingId === p.id}
                onClick={() => handleRefreshExisting(p)}
                className="h-7 px-2 rounded-md border border-[#e6e6e3] text-xs text-zinc-600 hover:bg-zinc-50 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-3 h-3 ${
                    refreshingId === p.id ? "animate-spin" : ""
                  }`}
                />
              </button>

              {!p.isActive && (
                <button
                  type="button"
                  onClick={() => handleUpdateProvider(p.id, { isActive: true })}
                  className="h-7 px-2.5 rounded-md border border-[#e6e6e3] text-xs font-medium text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                >
                  Set active
                </button>
              )}

              <button
                type="button"
                aria-label={`Delete ${p.name}`}
                onClick={() => handleDelete(p.id)}
                className="p-1.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      </section>
    </div>
  );
}
