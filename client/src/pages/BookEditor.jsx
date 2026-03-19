import { useEffect, useMemo, useState } from "react";
import GridLayout from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { API } from "../api";
import { Download, Save, Upload, FileText, UserSquare2, Layers } from "lucide-react";
import { PDFDownloadLink } from "@react-pdf/renderer";
import BookPdf from "./BookPdf";

const STORAGE_KEY = "family_book_layout_v1";
const API_BASE = "http://localhost:4000";

// A4-ish canvas sizing: we fake “paper” using CSS. (PDF will be exact.)
const CANVAS_W = 794; // ~A4 @96dpi
const CANVAS_H = 1123;

function uid() {
  return Math.random().toString(36).slice(2, 10);
}

function getPhotoUrl(p) {
  if (p?.profile_photo) return `${API_BASE}/${p.profile_photo}`;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(p?.full_name || "Person")}&background=EEE&color=555`;
}

export default function BookEditor() {
  const [persons, setPersons] = useState([]);
  const [loadingPersons, setLoadingPersons] = useState(true);

  // items: [{ id, type, layout:{x,y,w,h}, props:{} }]
  const [items, setItems] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try { return JSON.parse(saved); } catch { /* ignore */ }
    }
    return [
      {
        id: "intro-" + uid(),
        type: "text",
        layout: { x: 0, y: 0, w: 12, h: 6 },
        props: { text: "Introduction..." },
      },
    ];
  });

  const [selectedId, setSelectedId] = useState(null);

  const selected = useMemo(
    () => items.find((x) => x.id === selectedId) || null,
    [items, selectedId]
  );

  // Fetch persons (for picker + member cards)
  async function refreshPersons() {
    setLoadingPersons(true);
    try {
      const res = await API.get("/persons");
      setPersons(res.data || []);
    } finally {
      setLoadingPersons(false);
    }
  }

  useEffect(() => {
    refreshPersons();
  }, []);

  // Grid settings:
  // We use 12 columns. Each row is 20px. Canvas is fixed width.
  const cols = 12;
  const rowHeight = 20;
  const margin = [8, 8];

  const layout = useMemo(
    () =>
      items.map((it) => ({
        i: it.id,
        ...it.layout,
      })),
    [items]
  );

  const onLayoutChange = (newLayout) => {
    setItems((prev) =>
      prev.map((it) => {
        const L = newLayout.find((x) => x.i === it.id);
        if (!L) return it;
        return { ...it, layout: { x: L.x, y: L.y, w: L.w, h: L.h } };
      })
    );
  };

  const addText = () => {
    const id = "text-" + uid();
    setItems((prev) => [
      ...prev,
      { id, type: "text", layout: { x: 0, y: 999, w: 12, h: 6 }, props: { text: "New paragraph..." } },
    ]);
    setSelectedId(id);
  };

  const addMemberCard = () => {
    const id = "member-" + uid();
    // default memberId = first person if exists
    const first = persons?.[0]?.id || null;
    setItems((prev) => [
      ...prev,
      { id, type: "memberCard", layout: { x: 0, y: 999, w: 6, h: 5 }, props: { personId: first } },
    ]);
    setSelectedId(id);
  };

  const addBranch = () => {
    const id = "branch-" + uid();
    setItems((prev) => [
      ...prev,
      { id, type: "branch", layout: { x: 0, y: 999, w: 12, h: 10 }, props: { ancestorId: 1, title: "Branch Title" } },
    ]);
    setSelectedId(id);
  };

  const removeSelected = () => {
    if (!selected) return;
    setItems((prev) => prev.filter((x) => x.id !== selected.id));
    setSelectedId(null);
  };

  const saveDraft = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    alert("Saved ✅");
  };

  const loadDraft = () => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return alert("No saved draft");
    try {
      setItems(JSON.parse(saved));
      setSelectedId(null);
    } catch {
      alert("Draft corrupted");
    }
  };

  // For PDF export, we pass a “resolved” version (person objects included)
  const resolved = useMemo(() => {
    const byId = new Map(persons.map((p) => [p.id, p]));
    return items.map((it) => {
      if (it.type === "memberCard") {
        return { ...it, props: { ...it.props, person: byId.get(it.props.personId) || null } };
      }
      return it;
    });
  }, [items, persons]);

  return (
    <div className="min-h-screen bg-[#F7F5EF]">
      <div className="mx-auto max-w-7xl p-4 md:p-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold">Book Editor</h1>
            <p className="text-gray-600">Drag, resize, and place family blocks on a paper-like canvas. Export as clickable PDF.</p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button onClick={saveDraft} className="px-4 py-2 rounded-xl bg-black text-white hover:bg-black/90 inline-flex items-center gap-2">
              <Save className="w-4 h-4" /> Save
            </button>
            <button onClick={loadDraft} className="px-4 py-2 rounded-xl border hover:bg-gray-50 inline-flex items-center gap-2">
              <Upload className="w-4 h-4" /> Load
            </button>

            <PDFDownloadLink
              document={<BookPdf items={resolved} />}
              fileName="family-book.pdf"
              className="px-4 py-2 rounded-xl border hover:bg-gray-50 inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" /> Export PDF
            </PDFDownloadLink>
          </div>
        </div>

        {/* 3 columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Left: library */}
          <div className="lg:col-span-3 rounded-2xl border bg-white shadow-sm p-3">
            <div className="font-bold mb-2 inline-flex items-center gap-2">
              <Layers className="w-4 h-4" /> Components
            </div>

            <div className="grid gap-2">
              <button
                onClick={addText}
                className="w-full text-left rounded-xl border p-3 hover:bg-gray-50 inline-flex items-center gap-2"
              >
                <FileText className="w-4 h-4" />
                <div>
                  <div className="font-semibold">Text</div>
                  <div className="text-xs text-gray-500">Paragraph / section text</div>
                </div>
              </button>

              <button
                onClick={addMemberCard}
                disabled={loadingPersons || persons.length === 0}
                className="w-full text-left rounded-xl border p-3 hover:bg-gray-50 disabled:opacity-50 inline-flex items-center gap-2"
              >
                <UserSquare2 className="w-4 h-4" />
                <div>
                  <div className="font-semibold">Family Member Card</div>
                  <div className="text-xs text-gray-500">Clickable card linked to a person</div>
                </div>
              </button>

              <button
                onClick={addBranch}
                className="w-full text-left rounded-xl border p-3 hover:bg-gray-50 inline-flex items-center gap-2"
              >
                <Layers className="w-4 h-4" />
                <div>
                  <div className="font-semibold">Branch Section</div>
                  <div className="text-xs text-gray-500">Auto-render descendants of ancestor</div>
                </div>
              </button>
            </div>

            <div className="mt-3 text-xs text-gray-500">
              Tip: Click any element on the page to edit its properties on the right.
            </div>
          </div>

          {/* Center: A4 canvas */}
          <div className="lg:col-span-6 rounded-2xl border bg-white shadow-sm p-3 overflow-auto">
            <div className="mx-auto bg-white border rounded-xl shadow-sm"
                 style={{ width: CANVAS_W, height: CANVAS_H, position: "relative" }}>
              <GridLayout
                className="layout"
                layout={layout}
                cols={cols}
                rowHeight={rowHeight}
                width={CANVAS_W}
                margin={margin}
                onLayoutChange={onLayoutChange}
                compactType={null}
                preventCollision={false}
              >
                {items.map((it) => (
                  <div
                    key={it.id}
                    className={`rounded-xl border bg-white overflow-hidden cursor-move ${selectedId === it.id ? "ring-2 ring-black" : ""}`}
                    onMouseDown={() => setSelectedId(it.id)}
                    title="Drag to move. Resize from bottom-right."
                  >
                    <CanvasBlock item={it} persons={persons} />
                  </div>
                ))}
              </GridLayout>
            </div>
          </div>

          {/* Right: inspector */}
          <div className="lg:col-span-3 rounded-2xl border bg-white shadow-sm p-3">
            <div className="font-bold mb-2">Inspector</div>

            {!selected ? (
              <div className="text-sm text-gray-600">Select a block on the page.</div>
            ) : (
              <Inspector
                item={selected}
                persons={persons}
                onChange={(patch) => {
                  setItems((prev) =>
                    prev.map((x) => (x.id === selected.id ? { ...x, props: { ...x.props, ...patch } } : x))
                  );
                }}
                onDelete={removeSelected}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CanvasBlock({ item, persons }) {
  if (item.type === "text") {
    return (
      <div className="p-3 h-full">
        <div className="text-xs text-gray-500 mb-1">Text</div>
        <div className="text-sm whitespace-pre-wrap text-gray-800 line-clamp-6">
          {item.props.text || ""}
        </div>
      </div>
    );
  }

  if (item.type === "memberCard") {
    const person = persons.find((p) => p.id === item.props.personId);
    return (
      <div className="p-3 h-full">
        <div className="text-xs text-gray-500 mb-2">Family Member</div>
        {person ? (
          <div className="flex items-center gap-3">
            <img src={getPhotoUrl(person)} className="w-12 h-12 rounded-full object-cover border" alt="" />
            <div className="min-w-0">
              <div className="font-semibold truncate">{person.full_name}</div>
              <div className="text-xs text-gray-500 truncate">#{person.id}</div>
              <div className="text-xs text-blue-600 mt-1">Clickable in PDF export</div>
            </div>
          </div>
        ) : (
          <div className="text-sm text-gray-600">Pick a person in inspector.</div>
        )}
      </div>
    );
  }

  if (item.type === "branch") {
    return (
      <div className="p-3 h-full">
        <div className="text-xs text-gray-500 mb-1">Branch</div>
        <div className="font-bold">{item.props.title || "Branch"}</div>
        <div className="text-sm text-gray-600 mt-1">
          AncestorId: <span className="font-semibold">{item.props.ancestorId || "-"}</span>
        </div>
        <div className="text-xs text-gray-500 mt-2">
          (In the PDF/export & Book view we’ll render the real hierarchy.)
        </div>
      </div>
    );
  }

  return <div className="p-3">Unknown block</div>;
}

function Inspector({ item, persons, onChange, onDelete }) {
  return (
    <div className="grid gap-3">
      <div className="text-xs text-gray-500">
        Selected: <span className="font-semibold">{item.type}</span>
      </div>

      {item.type === "text" ? (
        <div className="grid gap-2">
          <label className="text-sm font-semibold">Text</label>
          <textarea
            className="border rounded-xl px-3 py-2 w-full h-40"
            value={item.props.text || ""}
            onChange={(e) => onChange({ text: e.target.value })}
          />
        </div>
      ) : null}

      {item.type === "memberCard" ? (
        <div className="grid gap-2">
          <label className="text-sm font-semibold">Person</label>
          <select
            className="border rounded-xl px-3 py-2 w-full bg-white"
            value={item.props.personId || ""}
            onChange={(e) => onChange({ personId: e.target.value ? Number(e.target.value) : null })}
          >
            <option value="">Select a person</option>
            {persons.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} — {p.full_name}
              </option>
            ))}
          </select>

          <label className="text-sm font-semibold">Link URL (optional)</label>
          <input
            className="border rounded-xl px-3 py-2 w-full"
            value={item.props.link || ""}
            onChange={(e) => onChange({ link: e.target.value })}
            placeholder="https://... or /members/123"
          />
        </div>
      ) : null}

      {item.type === "branch" ? (
        <div className="grid gap-2">
          <label className="text-sm font-semibold">Title</label>
          <input
            className="border rounded-xl px-3 py-2 w-full"
            value={item.props.title || ""}
            onChange={(e) => onChange({ title: e.target.value })}
          />

          <label className="text-sm font-semibold">Ancestor ID</label>
          <input
            type="number"
            className="border rounded-xl px-3 py-2 w-full"
            value={item.props.ancestorId || ""}
            onChange={(e) => onChange({ ancestorId: e.target.value ? Number(e.target.value) : null })}
          />
        </div>
      ) : null}

      <button onClick={onDelete} className="px-3 py-2 rounded-xl border hover:bg-red-50 text-red-700">
        Delete Block
      </button>
    </div>
  );
}
