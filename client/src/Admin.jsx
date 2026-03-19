import { useEffect, useMemo, useState } from "react";
import { API } from "./api";
import {
  Users,
  UserPlus,
  Upload,
  Pencil,
  Trash2,
  X,
  Link2,
  Image as ImageIcon,
} from "lucide-react";

const API_BASE = "http://localhost:4000";

const inputClass =
  "border rounded-xl px-3 py-2 w-full focus:outline-none focus:ring-2 focus:ring-black/20";
const selectClass =
  "border rounded-xl px-3 py-2 w-full bg-white focus:outline-none focus:ring-2 focus:ring-black/20";
const btnPrimary =
  "px-4 py-2 rounded-xl bg-black text-white hover:bg-black/90 disabled:opacity-60 disabled:cursor-not-allowed";
const btnGhost = "px-4 py-2 rounded-xl border hover:bg-gray-50";
const btnDanger = "px-3 py-2 rounded-xl border hover:bg-red-50";

function classNames(...xs) {
  return xs.filter(Boolean).join(" ");
}

function Modal({ title, open, onClose, children, footer }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-3xl rounded-2xl bg-white shadow-xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between border-b p-4 shrink-0">
          <h2 className="text-lg font-bold">{title}</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-gray-100"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto">{children}</div>

        {footer ? (
          <div className="border-t p-4 shrink-0 bg-white">{footer}</div>
        ) : null}
      </div>
    </div>
  );
}

const blankPerson = {
  full_name: "",
  preferred_name: "",
  gender: "male",
  birth_date: "",
  is_zubairiyya: true,
  is_living: true,
  occupation: "",
  location: "",
  phone: "",
  email: "",
};

const blankRelRow = {
  related_person_id: "",
  relationship_type: "spouse",
  parent_role: "father",
};

function getPhotoUrl(p) {
  if (p?.profile_photo) return `${API_BASE}/${p.profile_photo}`;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(
    p?.full_name || "Person"
  )}&background=EEE&color=555`;
}

async function uploadPersonPhoto(personId, file) {
  const form = new FormData();
  form.append("photo", file);

  const res = await fetch(`${API_BASE}/persons/${personId}/photo`, {
    method: "POST",
    body: form,
  });

  const text = await res.text();
  let data = {};
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Photo upload failed: ${text.slice(0, 160)}`);
  }
  if (!res.ok) throw new Error(data?.error || "Photo upload failed");
  return data;
}

export default function Admin() {
  const [persons, setPersons] = useState([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  // modals
  const [addOpen, setAddOpen] = useState(false);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  // request states
  const [savingAdd, setSavingAdd] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // add person + rels
  const [personForm, setPersonForm] = useState(blankPerson);
  const [relsDraft, setRelsDraft] = useState([blankRelRow]);
  const [showRelsAdd, setShowRelsAdd] = useState(true);

  // add photo
  const [addPhotoFile, setAddPhotoFile] = useState(null);
  const [addPhotoPreview, setAddPhotoPreview] = useState("");

  // edit person + rels
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState(blankPerson);
  const [existingRels, setExistingRels] = useState([]);
  const [newRels, setNewRels] = useState([blankRelRow]);
  const [showRelsEdit, setShowRelsEdit] = useState(true);

  // edit photo
  const [editPhotoFile, setEditPhotoFile] = useState(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState("");

  // selection (email only)
  const [selectedIds, setSelectedIds] = useState(new Set());
  const hasEmail = (p) => !!(p?.email && String(p.email).trim());
  const isInvitable = (p) => hasEmail(p) && !p.user_status; // skip invited/active/deactivated

  // bulk csv
  const [csvFile, setCsvFile] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkMsg, setBulkMsg] = useState("");

  // bulk photos
  const [photoFiles, setPhotoFiles] = useState([]);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [photosMsg, setPhotosMsg] = useState("");
// bulk photos preview + validation
const [photoPreview, setPhotoPreview] = useState([]); // [{name,id,isValidId,existsInDb}]

  async function refreshPersons() {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await API.get("/persons");
      setPersons(res.data || []);
    } catch (err) {
      setErrorMsg(
        err?.response?.data?.error || err.message || "Failed to load persons"
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refreshPersons();
  }, []);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return persons;
    return persons.filter((p) =>
      `${p.id} ${p.full_name ?? ""} ${p.preferred_name ?? ""} ${p.email ?? ""} ${
        p.phone ?? ""
      }`
        .toLowerCase()
        .includes(s)
    );
  }, [persons, q]);

  // Eligible for selection = has email
  const emailEligibleIds = useMemo(() => {
    return persons.filter(hasEmail).map((p) => p.id);
  }, [persons]);

  const allEligibleSelected = useMemo(() => {
    if (emailEligibleIds.length === 0) return false;
    return emailEligibleIds.every((id) => selectedIds.has(id));
  }, [emailEligibleIds, selectedIds]);

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);

  const invitablesCount = useMemo(() => {
    return selectedArray.filter((id) => {
      const p = persons.find((x) => x.id === id);
      return p && isInvitable(p);
    }).length;
  }, [selectedArray, persons]);

  const toggleOne = (id) => {
    const p = persons.find((x) => x.id === id);
    if (!p || !hasEmail(p)) return;

    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllEligible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      const shouldSelectAll = !allEligibleSelected;

      if (shouldSelectAll) {
        emailEligibleIds.forEach((id) => next.add(id));
      } else {
        emailEligibleIds.forEach((id) => next.delete(id));
      }
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  const onPersonChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPersonForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const onEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const personIdSet = useMemo(() => new Set(persons.map((p) => Number(p.id))), [persons]);

  const parsePhotoId = (filename) => {
    // id is "before dot" (filename without extension)
    const base = String(filename || "").split(".")[0].trim();
    const id = Number(base);
    return Number.isInteger(id) && id > 0 ? id : null;
  };

  const onPickBulkPhotos = (e) => {
    const files = Array.from(e.target.files || []);
    setPhotoFiles(files);

    const preview = files.map((f) => {
      const id = parsePhotoId(f.name);
      const isValidId = !!id;
      const existsInDb = isValidId ? personIdSet.has(id) : false;
      return {
        name: f.name,
        id,
        isValidId,
        existsInDb,
      };
    });

    setPhotoPreview(preview);
  };

  const validPhotoCount = useMemo(() => {
    return photoPreview.filter((x) => x.isValidId && x.existsInDb).length;
  }, [photoPreview]);

  const invalidPhotoCount = useMemo(() => {
    return photoPreview.filter((x) => !x.isValidId || !x.existsInDb).length;
  }, [photoPreview]);

  // relationship rows
  const setRelRow = (i, patch) =>
    setRelsDraft((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const addRelRow = () => setRelsDraft((prev) => [...prev, { ...blankRelRow }]);
  const removeRelRow = (i) => setRelsDraft((prev) => prev.filter((_, idx) => idx !== i));

  const setNewRelRow = (i, patch) =>
    setNewRels((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  const addNewRelRow = () => setNewRels((prev) => [...prev, { ...blankRelRow }]);
  const removeNewRelRow = (i) => setNewRels((prev) => prev.filter((_, idx) => idx !== i));

  const closeAddModal = () => {
    setAddOpen(false);
    setPersonForm(blankPerson);
    setRelsDraft([blankRelRow]);
    setShowRelsAdd(true);
    setAddPhotoFile(null);
    setAddPhotoPreview("");
    setErrorMsg("");
    setSavingAdd(false);
  };

  const closeEditModal = () => {
    setEditOpen(false);
    setEditId(null);
    setEditForm(blankPerson);
    setExistingRels([]);
    setNewRels([blankRelRow]);
    setShowRelsEdit(true);
    setErrorMsg("");
    setSavingEdit(false);
    setEditPhotoFile(null);
    setEditPhotoPreview("");
  };

  const onAddPhotoPick = (e) => {
    const file = e.target.files?.[0];
    setAddPhotoFile(file || null);
    setAddPhotoPreview(file ? URL.createObjectURL(file) : "");
  };

  const onEditPhotoPick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setEditPhotoFile(file);
    setEditPhotoPreview(URL.createObjectURL(file));
  };

  // CSV template download (client-side)
  const downloadCsvTemplate = () => {
    const headers = [
      "id",
      "full_name",
      "preferred_name",
      "gender",
      "birth_date",
      "is_zubairiyya",
      "is_living",
      "occupation",
      "location",
      "phone",
      "email",
      "father_id",
      "mother_id",
      "spouse_ids",
    ];

    const example1 = [
      "1",
      "Liman Zubair",
      "Zubair",
      "male",
      "1950-01-01",
      "1",
      "0",
      "Trader",
      "Kano",
      "08000000000",
      "liman@example.com",
      "",
      "",
      "2|3",
    ];

    const example2 = [
      "2",
      "Aisha Zubair",
      "",
      "female",
      "1955-02-02",
      "1",
      "1",
      "",
      "Kano",
      "",
      "aisha@example.com",
      "",
      "",
      "1",
    ];

    const csv =
      headers.join(",") +
      "\n" +
      example1.map(escapeCsv).join(",") +
      "\n" +
      example2.map(escapeCsv).join(",") +
      "\n";

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = url;
    a.download = "family_bulk_upload_template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  function escapeCsv(value) {
    const s = String(value ?? "");
    if (s.includes(",") || s.includes('"') || s.includes("\n")) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  // Bulk CSV upload
  const uploadCsv = async (e) => {
    e.preventDefault();
    if (!csvFile || bulkBusy) return;

    setBulkBusy(true);
    setBulkMsg("");
    setErrorMsg("");

    try {
      const form = new FormData();
      form.append("file", csvFile);

      const res = await fetch(`${API_BASE}/import/csv`, {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "CSV upload failed");

      setBulkMsg(
        `✅ Imported ${data.rows} rows — inserted: ${data.inserted}, updated: ${data.updated}, rel_created: ${data.relationships_created}, rel_skipped: ${data.relationships_skipped}`
      );
      setCsvFile(null);
      await refreshPersons();
    } catch (err) {
      setErrorMsg(err.message || "CSV upload failed");
    } finally {
      setBulkBusy(false);
    }
  };

  // Bulk photos upload UI -> POST /photos/bulk (photos[])
  const uploadBulkPhotos = async (e) => {
    e.preventDefault();
    if (!photoFiles.length || photosBusy) return;

    setPhotosBusy(true);
    setPhotosMsg("");
    setErrorMsg("");

    try {
      const form = new FormData();
      for (const f of photoFiles) {
        form.append("photos", f); // IMPORTANT: field name "photos"
      }

      const res = await fetch(`${API_BASE}/photos/bulk`, {
        method: "POST",
        body: form,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "Bulk photos upload failed");

      setPhotosMsg(`✅ Photos done — uploaded: ${data.uploaded}, skipped: ${data.skipped}`);
      setPhotoFiles([]);
      await refreshPersons();
    } catch (err) {
      setErrorMsg(err.message || "Bulk photos upload failed");
    } finally {
      setPhotosBusy(false);
    }
  };

  // Create person + optional relationships + photo
  const submitPerson = async (e) => {
    e.preventDefault();
    if (savingAdd) return;
    setSavingAdd(true);
    setErrorMsg("");

    try {
      const payload = {
        ...personForm,
        is_zubairiyya: personForm.is_zubairiyya ? 1 : 0,
        is_living: personForm.is_living ? 1 : 0,
      };

      const created = await API.post("/persons", payload);
      const newPersonId = created.data.person_id;

      if (addPhotoFile) {
        await uploadPersonPhoto(newPersonId, addPhotoFile);
      }

      for (const r of relsDraft) {
        if (!r.related_person_id) continue;
        await API.post("/relationships", {
          person_id: newPersonId,
          related_person_id: Number(r.related_person_id),
          relationship_type: r.relationship_type,
          ...(r.relationship_type === "child" ? { parent_role: r.parent_role } : {}),
        });
      }

      await refreshPersons();
      closeAddModal();
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to create person");
      setSavingAdd(false);
    }
  };

  const startEdit = async (p) => {
    setErrorMsg("");
    setEditId(p.id);
    setEditForm({
      full_name: p.full_name || "",
      preferred_name: p.preferred_name || "",
      gender: p.gender || "male",
      birth_date: p.birth_date || "",
      is_zubairiyya: !!p.is_zubairiyya,
      is_living: !!p.is_living,
      occupation: p.occupation || "",
      location: p.location || "",
      phone: p.phone || "",
      email: p.email || "",
    });

    // reset edit photo state
    setEditPhotoFile(null);
    setEditPhotoPreview(p.profile_photo ? `${API_BASE}/${p.profile_photo}` : "");

    try {
      const rels = await API.get(`/persons/${p.id}/relationships`);
      setExistingRels(rels.data || []);
    } catch (err) {
      setExistingRels([]);
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to load relationships");
    }

    setNewRels([blankRelRow]);
    setShowRelsEdit(true);
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!editId || savingEdit) return;
    setSavingEdit(true);
    setErrorMsg("");

    try {
      const payload = {
        full_name: editForm.full_name,
        preferred_name: editForm.preferred_name,
        gender: editForm.gender,
        birth_date: editForm.birth_date,
        is_zubairiyya: editForm.is_zubairiyya ? 1 : 0,
        is_living: editForm.is_living ? 1 : 0,
        occupation: editForm.occupation,
        location: editForm.location,
        phone: editForm.phone,
        email: editForm.email,
        // IMPORTANT: do not send profile_photo here
      };

      await API.put(`/persons/${editId}`, payload);

      // ONLY upload if new file chosen
      if (editPhotoFile instanceof File) {
        await uploadPersonPhoto(editId, editPhotoFile);
      }

      // add new relationships
      for (const r of newRels) {
        if (!r.related_person_id) continue;
        if (Number(r.related_person_id) === Number(editId)) continue;

        await API.post("/relationships", {
          person_id: editId,
          related_person_id: Number(r.related_person_id),
          relationship_type: r.relationship_type,
          ...(r.relationship_type === "child" ? { parent_role: r.parent_role } : {}),
        });
      }

      await refreshPersons();
      closeEditModal();
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to save changes");
      setSavingEdit(false);
    }
  };

  const deletePerson = async (id) => {
    if (!confirm(`Delete person #${id}? This will also remove relationships.`)) return;
    setErrorMsg("");
    try {
      await API.delete(`/persons/${id}`);
      await refreshPersons();
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to delete person");
    }
  };

  const deleteRel = async (relId) => {
    setErrorMsg("");
    try {
      await API.delete(`/relationships/${relId}`);
      const rels = await API.get(`/persons/${editId}/relationships`);
      setExistingRels(rels.data || []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to delete relationship");
    }
  };

  // UI coloring rules
  const avatarRing = (p) => (p.is_living ? "ring-2 ring-green-500" : "ring-2 ring-gray-700");
  const nameColor = (p) => (p.is_zubairiyya ? "text-orange-600" : "text-yellow-700");

  const total = persons.length;
  const zub = persons.filter((p) => p.is_zubairiyya).length;
  const notZub = persons.filter((p) => !p.is_zubairiyya).length;
  const living = persons.filter((p) => p.is_living).length;

  return (
    <div className="min-h-screen bg-[#F7F5EF]">
      <div className="mx-auto max-w-6xl p-4 md:p-6">
        <div className="mb-4">
          <h1 className="text-2xl md:text-3xl font-extrabold">Member Management</h1>
          <p className="text-gray-600">Manage family members, relationships, CSV import, and bulk photos.</p>
        </div>

        {errorMsg ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {errorMsg}
          </div>
        ) : null}

        {/* ONE GRID: stats + actions (same height) */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 mb-4">
          <div className="rounded-2xl p-4 bg-gradient-to-br from-purple-500 to-purple-700 text-white shadow h-full">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{total}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Total Members</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow h-full">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{zub}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Zubairiyya</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-yellow-500 to-yellow-700 text-white shadow h-full">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{notZub}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Not Zubairiyya</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-green-500 to-green-700 text-white shadow h-full">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{living}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Living</p>
          </div>

          <button
            onClick={() => setAddOpen(true)}
            className="rounded-2xl border bg-white p-4 hover:bg-yellow-50 transition text-left shadow-sm h-full flex"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-yellow-100 shrink-0">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold">Add Member</p>
                <p className="text-sm text-gray-600">Create one member</p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setBulkOpen(true)}
            className="rounded-2xl border bg-white p-4 hover:bg-blue-50 transition text-left shadow-sm h-full flex"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-100 shrink-0">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold">Bulk Upload</p>
                <p className="text-sm text-gray-600">CSV + Photos</p>
              </div>
            </div>
          </button>
        </div>

        {/* Search + Table */}
        <div className="rounded-2xl bg-white shadow-sm border">
          <div className="p-4 border-b flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
            <h2 className="font-bold">Family Members</h2>

            <div className="flex gap-2 w-full md:w-auto">
              <input
                className="w-full md:w-80 rounded-xl border px-3 py-2 focus:outline-none focus:ring"
                placeholder="Search by name, id, email, phone..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />

              <button
                onClick={clearSelection}
                className="px-3 py-2 rounded-xl border hover:bg-gray-50 text-sm"
                title="Clear selected"
              >
                Clear
              </button>
            </div>
          </div>

          {/* Selection info */}
          <div className="px-4 py-3 border-b flex items-center justify-between gap-2">
            <div className="text-sm text-gray-600">
              Selected (email-only):{" "}
              <span className="font-semibold text-gray-900">{selectedIds.size}</span>{" "}
              <span className="text-gray-400">•</span>{" "}
              Eligible-to-invite (future):{" "}
              <span className="font-semibold text-gray-900">{invitablesCount}</span>
            </div>
          </div>

          <div className="overflow-auto max-h-[60vh]">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-600 sticky top-0 bg-white z-10">
                <tr className="border-b">
                  <th className="p-3 w-[44px]">
                    <input
                      type="checkbox"
                      checked={allEligibleSelected}
                      onChange={toggleAllEligible}
                      disabled={emailEligibleIds.length === 0}
                      title="Select all (only members with email)"
                    />
                  </th>
                  <th className="p-3">Name</th>
                  <th className="p-3">Birthdate</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Phone</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td className="p-4" colSpan={6}>
                      Loading...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td className="p-4" colSpan={6}>
                      No members found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => {
                    const emailOk = hasEmail(p);
                    let dotClass = "bg-gray-300";
                    if (p.user_status === "invited") dotClass = "bg-blue-500";
                    if (p.user_status === "active") dotClass = "bg-green-500";
                    if (p.user_status === "deactivated") dotClass = "bg-gray-700";

                    return (
                      <tr key={p.id} className="border-b hover:bg-gray-50">
                        <td className="p-3">
                          <input
                            type="checkbox"
                            disabled={!emailOk}
                            checked={selectedIds.has(p.id)}
                            onChange={() => toggleOne(p.id)}
                            title={emailOk ? "Select" : "Needs email to select"}
                          />
                        </td>

                        <td className="p-3">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              <img
                                src={getPhotoUrl(p)}
                                alt={p.full_name}
                                className={`w-10 h-10 rounded-full object-cover border ${avatarRing(p)}`}
                                onError={(e) => {
                                  e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                    p.full_name || "Person"
                                  )}&background=EEE&color=555`;
                                }}
                              />
                              <span
                                className={`absolute -right-0.5 -bottom-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${dotClass}`}
                                title={p.user_status ? `User: ${p.user_status}` : "No user yet"}
                              />
                            </div>

                            <div>
                              <div className={`font-semibold ${nameColor(p)}`}>
                                {p.full_name}
                              </div>
                              <div className="text-xs text-gray-500">
                                #{p.id}{" "}
                                {p.preferred_name ? `• "${p.preferred_name}"` : ""}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="p-3">{p.birth_date || "-"}</td>
                        <td className="p-3">
                          {p.email ? (
                            <span className="font-medium">{p.email}</span>
                          ) : (
                            <span className="text-gray-400">No email</span>
                          )}
                        </td>
                        <td className="p-3">{p.phone || "-"}</td>

                        <td className="p-3">
                          <div className="flex gap-2 items-center">
                            <button
                              onClick={() => startEdit(p)}
                              className="p-2 rounded-lg border hover:bg-gray-50"
                              title="Edit"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => deletePerson(p.id)}
                              className="p-2 rounded-lg border hover:bg-red-50"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4 text-red-600" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ADD MEMBER MODAL */}
      <Modal
        title="Add Member"
        open={addOpen}
        onClose={closeAddModal}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={closeAddModal} className={btnGhost}>
              Cancel
            </button>
            <button
              form="add-person-form"
              type="submit"
              disabled={savingAdd}
              className={btnPrimary}
            >
              {savingAdd ? "Saving..." : "Save"}
            </button>
          </div>
        }
      >
        <form id="add-person-form" onSubmit={submitPerson} className="grid gap-4">
          {/* PHOTO */}
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full border overflow-hidden bg-gray-50 flex items-center justify-center">
              {addPhotoPreview ? (
                <img
                  src={addPhotoPreview}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              ) : (
                <ImageIcon className="w-6 h-6 text-gray-400" />
              )}
            </div>

            <div className="flex-1">
              <label className="text-sm font-semibold">Profile photo (optional)</label>
              <input
                type="file"
                accept="image/*"
                onChange={onAddPhotoPick}
                className="block w-full text-sm mt-1"
              />
              {addPhotoFile ? (
                <div className="text-xs text-gray-600 mt-1">
                  Selected: {addPhotoFile.name}
                </div>
              ) : null}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input
              className={inputClass}
              name="full_name"
              placeholder="Full name"
              value={personForm.full_name}
              onChange={onPersonChange}
              required
            />
            <input
              className={inputClass}
              name="preferred_name"
              placeholder="Preferred name"
              value={personForm.preferred_name}
              onChange={onPersonChange}
            />
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <select
              className={selectClass}
              name="gender"
              value={personForm.gender}
              onChange={onPersonChange}
            >
              <option value="male">male</option>
              <option value="female">female</option>
              <option value="other">other</option>
            </select>
            <input
              className={inputClass}
              name="birth_date"
              type="date"
              value={personForm.birth_date}
              onChange={onPersonChange}
            />
            <input
              className={inputClass}
              name="location"
              placeholder="Location"
              value={personForm.location}
              onChange={onPersonChange}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input
              className={inputClass}
              name="occupation"
              placeholder="Occupation"
              value={personForm.occupation}
              onChange={onPersonChange}
            />
            <input
              className={inputClass}
              name="phone"
              placeholder="Phone"
              value={personForm.phone}
              onChange={onPersonChange}
            />
          </div>

          <input
            className={inputClass}
            name="email"
            placeholder="Email"
            value={personForm.email}
            onChange={onPersonChange}
          />

          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="is_zubairiyya"
                checked={personForm.is_zubairiyya}
                onChange={onPersonChange}
              />
              Is Zubairiyya
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="is_living"
                checked={personForm.is_living}
                onChange={onPersonChange}
              />
              Is Living
            </label>
          </div>

          {/* Relationships */}
          <div className="border rounded-2xl p-3">
            <button
              type="button"
              onClick={() => setShowRelsAdd((v) => !v)}
              className="w-full flex items-center justify-between font-bold"
            >
              <span className="flex items-center gap-2">
                <Link2 className="w-4 h-4" /> Relationships (optional)
              </span>
              <span className="text-sm text-gray-500">
                {showRelsAdd ? "Hide" : "Show"}
              </span>
            </button>

            {showRelsAdd ? (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-600">
                    Link this person to existing members.
                  </p>
                  <button type="button" onClick={addRelRow} className={btnGhost}>
                    + Add relationship
                  </button>
                </div>

                <div className="grid gap-2">
                  {relsDraft.map((r, i) => (
                    <div key={i} className="grid md:grid-cols-12 gap-2 items-center">
                      <select
                        className={classNames(selectClass, "md:col-span-5")}
                        value={r.related_person_id}
                        onChange={(e) =>
                          setRelRow(i, { related_person_id: e.target.value })
                        }
                      >
                        <option value="">Select existing person</option>
                        {persons.map((p) => (
                          <option key={p.id} value={p.id}>
                            #{p.id} — {p.full_name}
                          </option>
                        ))}
                      </select>

                      <select
                        className={classNames(selectClass, "md:col-span-4")}
                        value={r.relationship_type}
                        onChange={(e) =>
                          setRelRow(i, { relationship_type: e.target.value })
                        }
                      >
                        <option value="spouse">spouse</option>
                        <option value="child">child</option>
                        <option value="father">father</option>
                        <option value="mother">mother</option>
                      </select>

                      {r.relationship_type === "child" ? (
                        <select
                          className={classNames(selectClass, "md:col-span-2")}
                          value={r.parent_role}
                          onChange={(e) =>
                            setRelRow(i, { parent_role: e.target.value })
                          }
                        >
                          <option value="father">father</option>
                          <option value="mother">mother</option>
                        </select>
                      ) : (
                        <div className="md:col-span-2" />
                      )}

                      <button
                        type="button"
                        onClick={() => removeRelRow(i)}
                        className={classNames(
                          "md:col-span-1 p-2 rounded-lg border hover:bg-red-50",
                          relsDraft.length === 1 && "opacity-50"
                        )}
                        title="Remove"
                        disabled={relsDraft.length === 1}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </form>
      </Modal>

      {/* EDIT MODAL */}
      <Modal
        title={`Edit Member #${editId ?? ""}`}
        open={editOpen}
        onClose={closeEditModal}
        footer={
          <div className="flex justify-end gap-2">
            <button onClick={closeEditModal} className={btnGhost}>
              Cancel
            </button>
            <button onClick={saveEdit} disabled={savingEdit} className={btnPrimary}>
              {savingEdit ? "Saving..." : "Save changes"}
            </button>
          </div>
        }
      >
        <div className="grid gap-4">
          {/* PHOTO (safe: if no file chosen, no changes) */}
          <div className="grid gap-2">
            <label className="text-sm font-semibold">Profile Photo</label>

            <div className="flex items-center gap-3">
              <img
                src={
                  editPhotoPreview ||
                  `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    editForm.full_name || "Person"
                  )}&background=EEE&color=555`
                }
                className="w-14 h-14 rounded-full object-cover border"
                alt="preview"
                onError={(e) => {
                  e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(
                    editForm.full_name || "Person"
                  )}&background=EEE&color=555`;
                }}
              />

              <div className="flex-1">
                <input
                  type="file"
                  accept="image/*"
                  onChange={onEditPhotoPick}
                  className="block w-full text-sm"
                />
                <p className="text-xs text-gray-500 mt-1">
                  Leave empty to keep current photo.
                </p>

                {editPhotoFile ? (
                  <div className="text-xs text-gray-600 mt-1">
                    Selected: {editPhotoFile.name}
                  </div>
                ) : null}
              </div>

              {editPhotoFile ? (
                <button
                  type="button"
                  className={btnGhost}
                  onClick={() => {
                    setEditPhotoFile(null);
                    const current = persons.find((x) => x.id === editId);
                    setEditPhotoPreview(
                      current?.profile_photo ? `${API_BASE}/${current.profile_photo}` : ""
                    );
                  }}
                >
                  Clear
                </button>
              ) : null}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input
              className={inputClass}
              name="full_name"
              value={editForm.full_name || ""}
              onChange={onEditChange}
            />
            <input
              className={inputClass}
              name="preferred_name"
              value={editForm.preferred_name || ""}
              onChange={onEditChange}
            />
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <select
              className={selectClass}
              name="gender"
              value={editForm.gender || "male"}
              onChange={onEditChange}
            >
              <option value="male">male</option>
              <option value="female">female</option>
              <option value="other">other</option>
            </select>

            <input
              className={inputClass}
              name="birth_date"
              type="date"
              value={editForm.birth_date || ""}
              onChange={onEditChange}
            />
            <input
              className={inputClass}
              name="location"
              value={editForm.location || ""}
              onChange={onEditChange}
              placeholder="Location"
            />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input
              className={inputClass}
              name="occupation"
              value={editForm.occupation || ""}
              onChange={onEditChange}
              placeholder="Occupation"
            />
            <input
              className={inputClass}
              name="phone"
              value={editForm.phone || ""}
              onChange={onEditChange}
              placeholder="Phone"
            />
          </div>

          <input
            className={inputClass}
            name="email"
            value={editForm.email || ""}
            onChange={onEditChange}
            placeholder="Email"
          />

          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="is_zubairiyya"
                checked={!!editForm.is_zubairiyya}
                onChange={onEditChange}
              />
              Is Zubairiyya
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                name="is_living"
                checked={!!editForm.is_living}
                onChange={onEditChange}
              />
              Is Living
            </label>
          </div>

          {/* Existing relationships */}
          <div className="border rounded-2xl p-3">
            <div className="font-bold mb-2">Existing Relationships</div>
            {existingRels.length === 0 ? (
              <p className="text-sm text-gray-600">No relationships.</p>
            ) : (
              <div className="grid gap-2">
                {existingRels.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between border rounded-xl px-3 py-2"
                  >
                    <div className="text-sm">
                      <span className="font-semibold">{r.relationship_type}</span> → #
                      {r.related_person_id} ({r.related_full_name})
                    </div>
                    <button
                      onClick={() => deleteRel(r.id)}
                      className="p-2 rounded-lg border hover:bg-red-50"
                      title="Delete relationship"
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add new relationships */}
          <div className="border rounded-2xl p-3">
            <button
              type="button"
              onClick={() => setShowRelsEdit((v) => !v)}
              className="w-full flex items-center justify-between font-bold"
            >
              <span className="flex items-center gap-2">
                <Link2 className="w-4 h-4" /> Add Relationships
              </span>
              <span className="text-sm text-gray-500">{showRelsEdit ? "Hide" : "Show"}</span>
            </button>

            {showRelsEdit ? (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-2">
                  <p className="text-sm text-gray-600">Link to additional members.</p>
                  <button type="button" onClick={addNewRelRow} className={btnGhost}>
                    + Add relationship
                  </button>
                </div>

                <div className="grid gap-2">
                  {newRels.map((r, i) => (
                    <div key={i} className="grid md:grid-cols-12 gap-2 items-center">
                      <select
                        className={classNames(selectClass, "md:col-span-5")}
                        value={r.related_person_id}
                        onChange={(e) => setNewRelRow(i, { related_person_id: e.target.value })}
                      >
                        <option value="">Select existing person</option>
                        {persons
                          .filter((p) => Number(p.id) !== Number(editId))
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              #{p.id} — {p.full_name}
                            </option>
                          ))}
                      </select>

                      <select
                        className={classNames(selectClass, "md:col-span-4")}
                        value={r.relationship_type}
                        onChange={(e) => setNewRelRow(i, { relationship_type: e.target.value })}
                      >
                        <option value="spouse">spouse</option>
                        <option value="child">child</option>
                        <option value="father">father</option>
                        <option value="mother">mother</option>
                      </select>

                      {r.relationship_type === "child" ? (
                        <select
                          className={classNames(selectClass, "md:col-span-2")}
                          value={r.parent_role}
                          onChange={(e) => setNewRelRow(i, { parent_role: e.target.value })}
                        >
                          <option value="father">father</option>
                          <option value="mother">mother</option>
                        </select>
                      ) : (
                        <div className="md:col-span-2" />
                      )}

                      <button
                        type="button"
                        onClick={() => removeNewRelRow(i)}
                        className={classNames(
                          "md:col-span-1 p-2 rounded-lg border hover:bg-red-50",
                          newRels.length === 1 && "opacity-50"
                        )}
                        title="Remove"
                        disabled={newRels.length === 1}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </Modal>

      {/* BULK UPLOAD MODAL */}
      <Modal title="Bulk Upload (CSV + Photos)" open={bulkOpen} onClose={() => setBulkOpen(false)}>
        <div className="grid gap-6">
          {/* CSV SECTION */}
          <div className="rounded-2xl border p-4 bg-gray-50">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
              <div>
                <div className="font-bold">1) Upload CSV</div>
                <div className="text-sm text-gray-600">
                  Import people + relationships fields like father_id / mother_id / spouse_ids.
                </div>
              </div>

              <button type="button" onClick={downloadCsvTemplate} className={btnGhost}>
                Download CSV Template
              </button>
            </div>

            <form onSubmit={uploadCsv} className="mt-3 grid gap-2">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => setCsvFile(e.target.files?.[0] || null)}
                className="block w-full text-sm"
              />

              <div className="flex justify-end gap-2">
                <button type="submit" className={btnPrimary} disabled={!csvFile || bulkBusy}>
                  {bulkBusy ? "Uploading..." : "Upload CSV"}
                </button>
              </div>

              {bulkMsg ? (
                <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl p-3">
                  {bulkMsg}
                </div>
              ) : null}
            </form>
          </div>

          {/* PHOTOS SECTION */}
          <div className="rounded-2xl border p-4 bg-gray-50">
            <div className="font-bold">2) Bulk Upload Photos</div>
            <div className="text-sm text-gray-600">
              Select multiple images named like: <span className="font-semibold">7.jpg</span>,{" "}
              <span className="font-semibold">12.png</span> … (filename before dot must be the person id)
            </div>

            <form onSubmit={uploadBulkPhotos} className="mt-3 grid gap-2">
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={onPickBulkPhotos}
                className="block w-full text-sm"
              />
              {photoPreview.length ? (
                <div className="mt-3 rounded-xl border bg-white p-3">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span>
                      Selected: <span className="font-semibold">{photoPreview.length}</span>
                    </span>
                    <span className="text-gray-300">•</span>
                    <span className="text-green-700">
                      Valid (ID ok + exists): <span className="font-semibold">{validPhotoCount}</span>
                    </span>
                    <span className="text-gray-300">•</span>
                    <span className="text-red-700">
                      Invalid/Not found: <span className="font-semibold">{invalidPhotoCount}</span>
                    </span>
                  </div>

                  <div className="mt-2 max-h-44 overflow-auto">
                    <ul className="text-xs divide-y">
                      {photoPreview.map((x, idx) => {
                        const ok = x.isValidId && x.existsInDb;
                        return (
                          <li key={idx} className="py-2 flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="truncate font-medium">{x.name}</div>
                              <div className="text-gray-500">
                                {x.isValidId ? (
                                  <>Extracted ID: <span className="font-semibold">{x.id}</span></>
                                ) : (
                                  <>Extracted ID: <span className="font-semibold">Invalid</span></>
                                )}
                              </div>
                            </div>

                            <span
                              className={classNames(
                                "shrink-0 px-2 py-1 rounded-full border",
                                ok
                                  ? "bg-green-50 border-green-200 text-green-700"
                                  : "bg-red-50 border-red-200 text-red-700"
                              )}
                            >
                              {ok ? "OK" : x.isValidId ? "ID not found" : "Bad filename"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <div className="mt-2 text-xs text-gray-500">
                    Filename rule: <span className="font-semibold">ID must be before the dot</span> (e.g. <span className="font-semibold">12.jpg</span>)
                  </div>
                </div>
              ) : null}

              {photoFiles.length ? (
                <div className="text-xs text-gray-600">
                  Selected:{" "}
                  <span className="font-semibold">{photoFiles.length}</span> file(s)
                </div>
              ) : null}

              <div className="flex justify-end gap-2">
                <button
                  type="submit"
                  className={btnPrimary}
                  disabled={validPhotoCount === 0 || photosBusy}
                >
                  {photosBusy ? "Uploading..." : "Upload Photos"}
                </button>
              </div>

              {photosMsg ? (
                <div className="text-sm text-green-700 bg-green-50 border border-green-200 rounded-xl p-3">
                  {photosMsg}
                </div>
              ) : null}
            </form>
          </div>
        </div>
      </Modal>
    </div>
  );
}
