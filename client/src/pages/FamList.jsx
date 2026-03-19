import { useEffect, useMemo, useState } from "react";
import { API } from "../api";
import { Users, Search, GitBranch, RefreshCw } from "lucide-react";

const API_BASE = "http://localhost:4000";

function getPhotoUrl(p) {
  if (p?.profile_photo) return `${API_BASE}/${p.profile_photo}`;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(p?.full_name || "Person")}&background=EEE&color=555`;
}

function groupRelationships(rels) {
  const parents = { father: null, mother: null };
  const spouses = [];
  const children = [];
  const others = [];

  for (const r of rels || []) {
    if (r.relationship_type === "father") parents.father = r;
    else if (r.relationship_type === "mother") parents.mother = r;
    else if (r.relationship_type === "spouse") spouses.push(r);
    else if (r.relationship_type === "child") children.push(r);
    else others.push(r);
  }

  // Sort for nicer list
  spouses.sort((a, b) => (a.related_full_name || "").localeCompare(b.related_full_name || ""));
  children.sort((a, b) => (a.related_full_name || "").localeCompare(b.related_full_name || ""));

  return { parents, spouses, children, others };
}

function Card({ title, children }) {
  return (
    <div className="rounded-2xl border bg-white shadow-sm">
      <div className="p-4 border-b font-bold">{title}</div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function RelRow({ rel, onClick }) {
  if (!rel) return null;
  return (
    <button
      type="button"
      onClick={() => onClick?.(rel.related_person_id)}
      className="w-full text-left flex items-center justify-between rounded-xl border px-3 py-2 hover:bg-gray-50"
    >
      <div className="min-w-0">
        <div className="font-semibold truncate">{rel.related_full_name}</div>
        <div className="text-xs text-gray-500">#{rel.related_person_id}</div>
      </div>
      <span className="text-xs text-gray-500">View</span>
    </button>
  );
}

export default function Book() {
  const [persons, setPersons] = useState([]);
  const [loadingPersons, setLoadingPersons] = useState(true);

  const [q, setQ] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState(null);

  const [rels, setRels] = useState([]);
  const [loadingRels, setLoadingRels] = useState(false);

  const [tree, setTree] = useState(null);
  const [loadingTree, setLoadingTree] = useState(false);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return persons;
    return persons.filter((p) =>
      `${p.id} ${p.full_name ?? ""} ${p.preferred_name ?? ""}`.toLowerCase().includes(s)
    );
  }, [persons, q]);

  const relGroups = useMemo(() => groupRelationships(rels), [rels]);

  async function refreshPersons() {
    setLoadingPersons(true);
    try {
      const res = await API.get("/persons");
      setPersons(res.data || []);
      // auto-select first if none
      if (!selectedId && res.data?.length) setSelectedId(res.data[0].id);
    } finally {
      setLoadingPersons(false);
    }
  }

  async function loadRelationships(personId) {
    if (!personId) return;
    setLoadingRels(true);
    setTree(null);
    try {
      const res = await API.get(`/persons/${personId}/relationships`);
      setRels(res.data || []);
    } finally {
      setLoadingRels(false);
    }
  }

  async function loadTree(personId) {
    if (!personId) return;
    setLoadingTree(true);
    try {
      const res = await API.get(`/tree/${personId}`);
      setTree(res.data || null);
    } finally {
      setLoadingTree(false);
    }
  }

  useEffect(() => {
    refreshPersons();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const p = persons.find((x) => Number(x.id) === Number(selectedId)) || null;
    setSelectedPerson(p);
    if (selectedId) loadRelationships(selectedId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, persons]);

  const jumpToPerson = (id) => {
    if (!id) return;
    setSelectedId(Number(id));
    const el = document.getElementById(`person-row-${id}`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF]">
      <div className="mx-auto max-w-6xl p-4 md:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold">Family Book</h1>
            <p className="text-gray-600">Browse members, view relationships, and preview the tree.</p>
          </div>
          <button
            onClick={refreshPersons}
            className="px-3 py-2 rounded-xl border bg-white hover:bg-gray-50 flex items-center gap-2"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* LEFT: LIST */}
          <div className="md:col-span-4">
            <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
              <div className="p-4 border-b">
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-gray-500" />
                  <input
                    className="w-full outline-none text-sm"
                    placeholder="Search by name or id..."
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                  />
                </div>
              </div>

              <div className="max-h-[70vh] overflow-auto">
                {loadingPersons ? (
                  <div className="p-4 text-sm text-gray-600">Loading persons...</div>
                ) : filtered.length === 0 ? (
                  <div className="p-4 text-sm text-gray-600">No persons found.</div>
                ) : (
                  filtered.map((p) => {
                    const active = Number(p.id) === Number(selectedId);
                    return (
                      <button
                        key={p.id}
                        id={`person-row-${p.id}`}
                        type="button"
                        onClick={() => setSelectedId(p.id)}
                        className={`w-full text-left p-3 border-b hover:bg-gray-50 flex items-center gap-3 ${
                          active ? "bg-yellow-50" : ""
                        }`}
                      >
                        <img
                          src={getPhotoUrl(p)}
                          alt={p.full_name}
                          className="w-10 h-10 rounded-full object-cover border"
                          onError={(e) => {
                            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                              p.full_name || "Person"
                            )}&background=EEE&color=555`;
                          }}
                        />
                        <div className="min-w-0">
                          <div className="font-semibold truncate">{p.full_name}</div>
                          <div className="text-xs text-gray-500 truncate">
                            #{p.id} {p.preferred_name ? `• "${p.preferred_name}"` : ""}{" "}
                            {p.user_status ? `• user: ${p.user_status}` : ""}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* RIGHT: DETAILS */}
          <div className="md:col-span-8 grid gap-4">
            {!selectedPerson ? (
              <div className="rounded-2xl border bg-white p-6 text-sm text-gray-600">
                Select a person to view details.
              </div>
            ) : (
              <>
                <Card title="Profile">
                  <div className="flex items-start gap-4">
                    <img
                      src={getPhotoUrl(selectedPerson)}
                      alt={selectedPerson.full_name}
                      className="w-16 h-16 rounded-full object-cover border"
                      onError={(e) => {
                        e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                          selectedPerson.full_name || "Person"
                        )}&background=EEE&color=555`;
                      }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-xl font-extrabold truncate">{selectedPerson.full_name}</div>
                      <div className="text-sm text-gray-600">
                        <span className="font-semibold">#{selectedPerson.id}</span>{" "}
                        {selectedPerson.preferred_name ? `• "${selectedPerson.preferred_name}"` : ""}
                      </div>
                      <div className="mt-2 text-sm text-gray-700 grid grid-cols-1 md:grid-cols-2 gap-1">
                        <div>
                          <span className="font-semibold">Gender:</span> {selectedPerson.gender || "-"}
                        </div>
                        <div>
                          <span className="font-semibold">Birth:</span> {selectedPerson.birth_date || "-"}
                        </div>
                        <div>
                          <span className="font-semibold">Email:</span> {selectedPerson.email || "-"}
                        </div>
                        <div>
                          <span className="font-semibold">Phone:</span> {selectedPerson.phone || "-"}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => loadTree(selectedPerson.id)}
                      className="px-3 py-2 rounded-xl border bg-white hover:bg-gray-50 flex items-center gap-2"
                      title="Preview tree"
                    >
                      <GitBranch className="w-4 h-4" /> Tree
                    </button>
                  </div>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card title="Parents">
                    {loadingRels ? (
                      <div className="text-sm text-gray-600">Loading relationships...</div>
                    ) : (
                      <div className="grid gap-2">
                        {relGroups.parents.father ? (
                          <>
                            <div className="text-xs text-gray-500">Father</div>
                            <RelRow rel={relGroups.parents.father} onClick={jumpToPerson} />
                          </>
                        ) : (
                          <div className="text-sm text-gray-500">Father: -</div>
                        )}

                        {relGroups.parents.mother ? (
                          <>
                            <div className="text-xs text-gray-500 mt-2">Mother</div>
                            <RelRow rel={relGroups.parents.mother} onClick={jumpToPerson} />
                          </>
                        ) : (
                          <div className="text-sm text-gray-500 mt-2">Mother: -</div>
                        )}
                      </div>
                    )}
                  </Card>

                  <Card title="Spouse(s)">
                    {loadingRels ? (
                      <div className="text-sm text-gray-600">Loading relationships...</div>
                    ) : relGroups.spouses.length === 0 ? (
                      <div className="text-sm text-gray-500">No spouses.</div>
                    ) : (
                      <div className="grid gap-2">
                        {relGroups.spouses.map((r) => (
                          <RelRow key={r.id} rel={r} onClick={jumpToPerson} />
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card title="Children">
                    {loadingRels ? (
                      <div className="text-sm text-gray-600">Loading relationships...</div>
                    ) : relGroups.children.length === 0 ? (
                      <div className="text-sm text-gray-500">No children.</div>
                    ) : (
                      <div className="grid gap-2">
                        {relGroups.children.map((r) => (
                          <RelRow key={r.id} rel={r} onClick={jumpToPerson} />
                        ))}
                      </div>
                    )}
                  </Card>

                  <Card title="Tree preview">
                    {!tree ? (
                      <div className="text-sm text-gray-500">
                        Click <span className="font-semibold">Tree</span> on the profile card to load a JSON preview.
                      </div>
                    ) : loadingTree ? (
                      <div className="text-sm text-gray-600">Loading tree...</div>
                    ) : (
                      <pre className="text-xs bg-gray-50 border rounded-xl p-3 overflow-auto max-h-72">
                        {JSON.stringify(tree, null, 2)}
                      </pre>
                    )}
                  </Card>
                </div>
              </>
            )}
          </div>
        </div>

        {/* footer note */}
        <div className="mt-6 text-xs text-gray-500 flex items-center gap-2">
          <Users className="w-4 h-4" />
          Book page uses: <span className="font-semibold">/persons</span>,{" "}
          <span className="font-semibold">/persons/:id/relationships</span>,{" "}
          <span className="font-semibold">/tree/:ancestorId</span>
        </div>
      </div>
    </div>
  );
}

/*
import { useEffect, useMemo, useState } from "react";
import { Puck } from "@measured/puck";
import "@measured/puck/puck.css";

// ---------- helpers ----------
function getPhotoUrl(p) {
  if (p?.profile_photo) return `${API_BASE}/${p.profile_photo}`;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    p?.full_name || "Person"
  )}&background=EEE&color=555`;
}

async function fetchTree(ancestorId) {
  const res = await fetch(`${API_BASE}/tree/${ancestorId}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

// ---------- UI: Member Card ----------
function MemberCard({ person, onClick }) {
  if (!person) return null;

  const ring = person.is_living ? "ring-2 ring-green-500" : "ring-2 ring-gray-700";
  const nameColor = person.is_zubairiyya ? "text-orange-600" : "text-yellow-700";

  return (
    <button
      type="button"
      onClick={() => onClick?.(person)}
      className="w-full text-left rounded-2xl border bg-white p-3 hover:bg-gray-50 transition"
      title="Click to open member"
    >
      <div className="flex items-center gap-3">
        <img
          src={getPhotoUrl(person)}
          className={`w-11 h-11 rounded-full object-cover border ${ring}`}
          alt={person.full_name}
          onError={(e) => {
            e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
              person.full_name || "Person"
            )}&background=EEE&color=555`;
          }}
        />
        <div className="min-w-0">
          <div className={`font-semibold truncate ${nameColor}`}>{person.full_name}</div>
          <div className="text-xs text-gray-500 truncate">
            #{person.id} {person.preferred_name ? `• "${person.preferred_name}"` : ""}
          </div>
        </div>
      </div>
    </button>
  );
}

// ---------- UI: Recursive Branch Renderer ----------
function BranchTree({ node, depth = 0, onMemberClick }) {
  if (!node) return null;

  return (
    <div className="grid gap-2">
      <MemberCard person={node} onClick={onMemberClick} />

      {node.children?.length ? (
        <div className="ml-6 pl-4 border-l grid gap-3">
          {node.children.map((c) => (
            <div key={c.id} className="grid gap-2">
              <BranchTree node={c} depth={depth + 1} onMemberClick={onMemberClick} />
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

// ---------- Puck Custom Component: FamilyBranch ----------
function FamilyBranchRenderer({ ancestorId, title }) {
  const [tree, setTree] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let alive = true;
    setErr("");
    setTree(null);

    if (!ancestorId) return;

    fetchTree(ancestorId)
      .then((data) => {
        if (!alive) return;
        setTree(data);
      })
      .catch((e) => {
        if (!alive) return;
        setErr(e?.message || "Failed to load tree");
      });

    return () => {
      alive = false;
    };
  }, [ancestorId]);

  const onMemberClick = (p) => {
    // later: open side panel / modal or navigate to /members/:id
    alert(`Member clicked: #${p.id} ${p.full_name}`);
  };

  return (
    <div className="rounded-3xl border bg-[#fffefb] p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="text-xs font-semibold text-gray-500">Branch</div>
          <h3 className="text-xl font-extrabold">{title || `Ancestor #${ancestorId}`}</h3>
        </div>
        <div className="text-xs text-gray-500">
          Auto-updates from database
        </div>
      </div>

      {!ancestorId ? (
        <div className="text-sm text-gray-600">Select an ancestorId.</div>
      ) : err ? (
        <div className="text-sm text-red-600">{err}</div>
      ) : !tree ? (
        <div className="text-sm text-gray-600">Loading branch…</div>
      ) : (
        <BranchTree node={tree} onMemberClick={onMemberClick} />
      )}
    </div>
  );
}

// ---------- Puck Custom Component: RichText (simple for now) ----------
function RichTextRenderer({ text }) {
  return (
    <div className="prose max-w-none">
      <p className="whitespace-pre-wrap">{text}</p>
    </div>
  );
}

// ---------- Puck config ----------
const config = {
  components: {
    RichText: {
      fields: {
        text: {
          type: "textarea",
          label: "Text",
        },
      },
      defaultProps: {
        text: "Write your story here…",
      },
      render: (props) => <RichTextRenderer {...props} />,
    },

    FamilyBranch: {
      fields: {
        title: { type: "text", label: "Branch Title" },
        ancestorId: { type: "number", label: "Ancestor ID" },
      },
      defaultProps: {
        title: "Branch Title",
        ancestorId: 1,
      },
      render: (props) => <FamilyBranchRenderer {...props} />,
    },
  },
};

const STORAGE_KEY = "zubairiyya_book_draft_v1";

export default function BookEditor() {
  const [data, setData] = useState(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        return null;
      }
    }
    return {
      content: [
        { type: "RichText", props: { text: "Introduction..." } },
        { type: "FamilyBranch", props: { title: "Zubairiyya Branch", ancestorId: 1 } },
      ],
      root: { props: { title: "Zubairiyya Book" } },
    };
  });

  const onSave = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    alert("Saved locally ✅");
  };

  const onReset = () => {
    if (!confirm("Reset draft?")) return;
    localStorage.removeItem(STORAGE_KEY);
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-[#F7F5EF]">
      <div className="mx-auto max-w-7xl p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold">Book Editor</h1>
            <p className="text-gray-600">
              Build pages with Puck blocks. Family blocks auto-populate from your database.
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={onSave}
              className="px-4 py-2 rounded-xl bg-black text-white hover:bg-black/90"
            >
              Save Draft
            </button>
            <button
              onClick={onReset}
              className="px-4 py-2 rounded-xl border hover:bg-gray-50"
            >
              Reset
            </button>
          </div>
        </div>

        <div className="rounded-2xl border bg-white shadow-sm overflow-hidden">
          <Puck config={config} data={data} onChange={setData} />
        </div>
      </div>
    </div>
  );
}*/
