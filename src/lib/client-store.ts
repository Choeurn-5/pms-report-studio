import type { PublicPropertyConfig, ReportTemplate } from "@/types/pms";

const PROPS_KEY = "report_studio_properties_v1";
const TEMPLATES_KEY = "report_studio_templates_v1";
const DELETED_TEMPLATES_KEY = "report_studio_deleted_templates_v1";

export function loadBrowserProperties(): PublicPropertyConfig[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PublicPropertyConfig[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBrowserProperty(prop: PublicPropertyConfig): PublicPropertyConfig[] {
  const existing = loadBrowserProperties();
  const nextItem: PublicPropertyConfig = { ...prop, source: "browser" };
  const idx = existing.findIndex((p) => p.id === prop.id);
  const next = [...existing];
  if (idx >= 0) next[idx] = nextItem;
  else next.push(nextItem);
  try {
    localStorage.setItem(PROPS_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function removeBrowserProperty(id: string): PublicPropertyConfig[] {
  const next = loadBrowserProperties().filter((p) => p.id !== id);
  try {
    localStorage.setItem(PROPS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function mergeProperties(
  serverProps: PublicPropertyConfig[],
  browserProps: PublicPropertyConfig[]
): PublicPropertyConfig[] {
  const map = new Map<string, PublicPropertyConfig>();
  for (const sp of serverProps) map.set(sp.id, sp);
  for (const bp of browserProps) {
    const existing = map.get(bp.id);
    map.set(bp.id, existing ? { ...existing, ...bp, sealedToken: bp.sealedToken || existing.sealedToken } : bp);
  }
  return Array.from(map.values());
}

export function loadBrowserTemplates(): ReportTemplate[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ReportTemplate[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBrowserTemplate(tpl: ReportTemplate): ReportTemplate[] {
  const existing = loadBrowserTemplates();
  const idx = existing.findIndex((t) => t.id === tpl.id);
  const next = [...existing];
  if (idx >= 0) next[idx] = tpl;
  else next.unshift(tpl);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function removeBrowserTemplate(id: string): void {
  const next = loadBrowserTemplates().filter((t) => t.id !== id);
  try {
    localStorage.setItem(TEMPLATES_KEY, JSON.stringify(next));
    const delRaw = localStorage.getItem(DELETED_TEMPLATES_KEY);
    const deleted = delRaw ? (JSON.parse(delRaw) as string[]) : [];
    if (!deleted.includes(id)) {
      localStorage.setItem(DELETED_TEMPLATES_KEY, JSON.stringify([...deleted, id]));
    }
  } catch {
    // ignore
  }
}

export function mergeTemplates(
  serverTemplates: ReportTemplate[],
  browserTemplates: ReportTemplate[]
): ReportTemplate[] {
  let deletedIds: string[] = [];
  if (typeof window !== "undefined") {
    try {
      const delRaw = localStorage.getItem(DELETED_TEMPLATES_KEY);
      if (delRaw) deletedIds = JSON.parse(delRaw) as string[];
    } catch {
      deletedIds = [];
    }
  }
  const map = new Map<string, ReportTemplate>();
  for (const bt of browserTemplates) map.set(bt.id, bt);
  for (const st of serverTemplates) {
    if (!map.has(st.id) && !deletedIds.includes(st.id)) {
      map.set(st.id, st);
    }
  }
  return Array.from(map.values());
}

export function encodeShareTemplate(tpl: ReportTemplate): string {
  const json = JSON.stringify(tpl);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShareTemplate(encoded: string | null | undefined): ReportTemplate | null {
  if (!encoded) return null;
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as ReportTemplate;
  } catch {
    return null;
  }
}
