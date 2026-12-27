"use client";

import { ArrowUpDown, Code2, Download, Search, Table2 } from "lucide-react";
import { useMemo, useState } from "react";

function parseDelimited(text: string, delimiter: string): { headers: string[]; rows: string[][] } {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field.replace(/\r$/, ""));
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.replace(/\r$/, ""));
    if (row.some((c) => c.trim() !== "")) rows.push(row);
  }

  if (rows.length === 0) return { headers: [], rows: [] };
  const headers = rows[0].map((h, i) => h.trim() || `Coluna ${i + 1}`);
  return { headers, rows: rows.slice(1) };
}

function detectCsvDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/)[0] || "";
  const counts = [
    { d: ";", n: (firstLine.match(/;/g) || []).length },
    { d: ",", n: (firstLine.match(/,/g) || []).length },
    { d: "\t", n: (firstLine.match(/\t/g) || []).length },
  ].sort((a, b) => b.n - a.n);
  return counts[0].n > 0 ? counts[0].d : ",";
}

function parseJsonToTable(text: string): {
  headers: string[];
  rows: string[][];
  prettyJson: string;
  canTable: boolean;
} {
  try {
    const parsed = JSON.parse(text) as unknown;
    const prettyJson = JSON.stringify(parsed, null, 2);

    let list: unknown[] | null = null;
    if (Array.isArray(parsed)) {
      list = parsed;
    } else if (parsed && typeof parsed === "object") {
      const obj = parsed as Record<string, unknown>;
      const arrProp = Object.values(obj).find((v) => Array.isArray(v) && v.length > 0);
      if (Array.isArray(arrProp)) {
        list = arrProp;
      } else {
        // Key-Value table for flat object
        const entries = Object.entries(obj);
        return {
          headers: ["Chave", "Valor"],
          rows: entries.map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v) : String(v ?? "")]),
          prettyJson,
          canTable: entries.length > 0,
        };
      }
    }

    if (list && list.length > 0 && list.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      const keySet = new Set<string>();
      for (const item of list.slice(0, 200)) {
        for (const k of Object.keys(item as Record<string, unknown>)) keySet.add(k);
      }
      const headers = Array.from(keySet);
      const rows = list.map((item) => {
        const rec = item as Record<string, unknown>;
        return headers.map((h) => {
          const val = rec[h];
          if (val === null || val === undefined) return "";
          return typeof val === "object" ? JSON.stringify(val) : String(val);
        });
      });
      return { headers, rows, prettyJson, canTable: true };
    }

    return { headers: [], rows: [], prettyJson, canTable: false };
  } catch {
    return { headers: [], rows: [], prettyJson: text, canTable: false };
  }
}

export function DataTableViewer({
  content,
  fileName,
}: {
  content: string;
  fileName: string;
}) {
  const isJson = fileName.toLowerCase().endsWith(".json");
  const isTsv = fileName.toLowerCase().endsWith(".tsv");

  const parsed = useMemo(() => {
    if (isJson) return parseJsonToTable(content);
    const delimiter = isTsv ? "\t" : detectCsvDelimiter(content);
    const res = parseDelimited(content, delimiter);
    return { ...res, prettyJson: "", canTable: res.headers.length > 0 };
  }, [content, isJson, isTsv]);

  const [view, setView] = useState<"table" | "json">(parsed.canTable ? "table" : "json");
  const [search, setSearch] = useState("");
  const [sortCol, setSortCol] = useState<number | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = parsed.rows;
    if (q) {
      list = list.filter((row) => row.some((cell) => cell.toLowerCase().includes(q)));
    }
    if (sortCol !== null) {
      list = [...list].sort((a, b) => {
        const va = a[sortCol] ?? "";
        const vb = b[sortCol] ?? "";
        const na = Number(va.replace(/[R$\s.]/g, "").replace(",", "."));
        const nb = Number(vb.replace(/[R$\s.]/g, "").replace(",", "."));
        const cmp = !Number.isNaN(na) && !Number.isNaN(nb) && va !== "" && vb !== ""
          ? na - nb
          : va.localeCompare(vb, "pt-BR", { numeric: true });
        return sortDir === "asc" ? cmp : -cmp;
      });
    }
    return list;
  }, [parsed.rows, search, sortCol, sortDir]);

  function toggleSort(idx: number) {
    if (sortCol === idx) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(idx);
      setSortDir("asc");
    }
  }

  function exportCsv() {
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = [
      parsed.headers.map(esc).join(";"),
      ...filteredRows.map((r) => parsed.headers.map((_, i) => esc(r[i] ?? "")).join(";")),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${fileName.replace(/\.[^.]+$/, "")}-filtrado.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4">
      {/* KPIs & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="rounded-md bg-[var(--accent-soft)] px-2.5 py-1 font-mono font-semibold text-[var(--accent)]">
            {fileName}
          </span>
          {parsed.canTable && (
            <span className="text-[var(--fg-muted)] font-mono">
              {filteredRows.length} / {parsed.rows.length} linhas · {parsed.headers.length} colunas
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view === "table" && parsed.canTable && (
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--fg-subtle)]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar linhas..."
                className="h-8 w-48 sm:w-60 rounded-lg border border-[var(--border)] bg-[var(--bg)] pl-8 pr-3 text-xs text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
          )}

          {isJson && parsed.canTable && (
            <div className="inline-flex rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setView("table")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${
                  view === "table" ? "bg-[var(--surface)] text-[var(--fg)] font-semibold" : "text-[var(--fg-muted)]"
                }`}
              >
                <Table2 className="h-3.5 w-3.5" /> Tabela
              </button>
              <button
                type="button"
                onClick={() => setView("json")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 cursor-pointer ${
                  view === "json" ? "bg-[var(--surface)] text-[var(--fg)] font-semibold" : "text-[var(--fg-muted)]"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" /> JSON
              </button>
            </div>
          )}

          {parsed.canTable && (
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 text-xs font-semibold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar CSV
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      {view === "table" && parsed.canTable ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
          <div className="overflow-x-auto max-h-[70vh]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 z-10 bg-[var(--bg-subtle)] border-b border-[var(--border)]">
                <tr>
                  {parsed.headers.map((h, i) => (
                    <th
                      key={`${h}-${i}`}
                      onClick={() => toggleSort(i)}
                      className="py-2.5 px-3.5 font-semibold text-[var(--fg)] whitespace-nowrap cursor-pointer select-none hover:text-[var(--accent)]"
                    >
                      <span className="inline-flex items-center gap-1">
                        {h}
                        <ArrowUpDown className="h-3 w-3 opacity-50" />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredRows.slice(0, 500).map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-[var(--bg-subtle)]/50">
                    {parsed.headers.map((_, cIdx) => (
                      <td
                        key={cIdx}
                        className="py-2 px-3.5 text-[var(--fg-muted)] max-w-[320px] truncate"
                        title={row[cIdx] ?? ""}
                      >
                        {row[cIdx] ?? ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filteredRows.length > 500 && (
            <div className="border-t border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2 text-[11px] text-[var(--fg-subtle)]">
              Exibindo as primeiras 500 linhas de {filteredRows.length}. Use o filtro ou exporte CSV para ver todas.
            </div>
          )}
        </div>
      ) : (
        <pre className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--code-bg)] p-5 font-mono text-xs leading-relaxed text-[var(--fg)] max-h-[70vh]">
          <code>{parsed.prettyJson || content}</code>
        </pre>
      )}
    </div>
  );
}
