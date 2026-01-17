import { useEffect, useMemo, useState } from "react";
import { API } from "./api";
import { Users, Heart, UserPlus, Upload, Pencil, Trash2, X, Link2, Image as ImageIcon } from "lucide-react";

const API_BASE = "http://localhost:4000";

const Badge = ({ children, tone = "gray" }) => {
  const tones = {
    gray: "bg-gray-100 text-gray-700",
    green: "bg-green-100 text-green-700",
    yellow: "bg-yellow-100 text-yellow-700",
    pink: "bg-pink-100 text-pink-700",
    blue: "bg-blue-100 text-blue-700",
  };
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${tones[tone]}`}>
      {children}
    </span>
  );
};

function Modal({ title, open, onClose, children }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-3xl rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b p-4">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-gray-100" title="Close">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-4">{children}</div>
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

const blankRelRow = { related_person_id: "", relationship_type: "spouse", parent_role: "father" };

function getPhotoUrl(p) {
  if (p?.profile_photo) return `${API_BASE}/${p.profile_photo}`;
  return `https://ui-avatars.com/api/?name=${encodeURIComponent(p?.full_name || "Person")}&background=EEE&color=555`;
}

async function uploadPersonPhoto(personId, file) {
  const form = new FormData();
  form.append("photo", file);

  // IMPORTANT: do NOT set Content-Type manually; browser sets boundary
  const res = await fetch(`${API_BASE}/persons/${personId}/photo`, {
    method: "POST",
    body: form,
  });

  const data = await res.json();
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

  // add person
  const [personForm, setPersonForm] = useState(blankPerson);
  const [relsDraft, setRelsDraft] = useState([blankRelRow]);

  // add photo state
  const [addPhotoFile, setAddPhotoFile] = useState(null);
  const [addPhotoPreview, setAddPhotoPreview] = useState("");

  // edit person
  const [editId, setEditId] = useState(null);
  const [editForm, setEditForm] = useState(blankPerson);
  const [existingRels, setExistingRels] = useState([]);
  const [newRels, setNewRels] = useState([blankRelRow]);

  // edit photo state
  const [editPhotoFile, setEditPhotoFile] = useState(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState("");

  async function refreshPersons() {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await API.get("/persons");
      setPersons(res.data || []);
    } catch (err) {
      setErrorMsg(err?.response?.data?.error || err.message || "Failed to load persons");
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
      `${p.id} ${p.full_name ?? ""} ${p.preferred_name ?? ""}`.toLowerCase().includes(s)
    );
  }, [persons, q]);

  // Stats
  const total = persons.length;
  const zubairiyya = persons.filter((p) => p.is_zubairiyya).length;
  const marriedIn = persons.filter((p) => !p.is_zubairiyya).length;
  const living = persons.filter((p) => p.is_living).length;

  const onPersonChange = (e) => {
    const { name, value, type, checked } = e.target;
    setPersonForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const onEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const setRelRow = (i, patch) => {
    setRelsDraft((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  };
  const addRelRow = () => setRelsDraft((prev) => [...prev, { ...blankRelRow }]);
  const removeRelRow = (i) => setRelsDraft((prev) => prev.filter((_, idx) => idx !== i));

  const setNewRelRow = (i, patch) => {
    setNewRels((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));
  };
  const addNewRelRow = () => setNewRels((prev) => [...prev, { ...blankRelRow }]);
  const removeNewRelRow = (i) => setNewRels((prev) => prev.filter((_, idx) => idx !== i));

  const closeAddModal = () => {
    setAddOpen(false);
    setPersonForm(blankPerson);
    setRelsDraft([blankRelRow]);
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
    setEditPhotoFile(null);
    setEditPhotoPreview("");
    setErrorMsg("");
    setSavingEdit(false);
  };

  const onAddPhotoPick = (e) => {
    const file = e.target.files?.[0];
    setAddPhotoFile(file || null);
    if (file) setAddPhotoPreview(URL.createObjectURL(file));
    else setAddPhotoPreview("");
  };

  const onEditPhotoPick = (e) => {
    const file = e.target.files?.[0];
    setEditPhotoFile(file || null);
    if (file) setEditPhotoPreview(URL.createObjectURL(file));
    else setEditPhotoPreview("");
  };

  // Create person + optionally create relationships + photo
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

      // optional: upload photo
      if (addPhotoFile) {
        await uploadPersonPhoto(newPersonId, addPhotoFile);
      }

      // relationships
      for (const r of relsDraft) {
        if (!r.related_person_id) continue;

        await API.post("/relationships", {
          person_id: newPersonId,
          related_person_id: Number(r.related_person_id),
          relationship_type: r.relationship_type,
          ...(r.relationship_type === "child" ? { parent_role: r.parent_role } : {}),
        });
      }

      closeAddModal();
      await refreshPersons();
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

    // reset edit photo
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
    setEditOpen(true);
  };

  const saveEdit = async () => {
    if (!editId || savingEdit) return;
    setSavingEdit(true);
    setErrorMsg("");

    try {
      const payload = {
        ...editForm,
        is_zubairiyya: editForm.is_zubairiyya ? 1 : 0,
        is_living: editForm.is_living ? 1 : 0,
      };

      await API.put(`/persons/${editId}`, payload);

      // optional: upload new photo
      if (editPhotoFile) {
        await uploadPersonPhoto(editId, editPhotoFile);
      }

      // add any new relationships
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

      closeEditModal();
      await refreshPersons();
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

  return (
    <div className="min-h-screen bg-[#F7F5EF]">
      <div className="mx-auto max-w-6xl p-4 md:p-6">
        <div className="mb-4">
          <h1 className="text-2xl md:text-3xl font-extrabold">Member Management</h1>
          <p className="text-gray-600">Manage family members, link relationships, and upload bulk data.</p>
        </div>

        {errorMsg ? (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{errorMsg}</div>
        ) : null}

        {/* Stat Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="rounded-2xl p-4 bg-gradient-to-br from-purple-500 to-purple-700 text-white shadow">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{total}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Total Members</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-orange-500 to-orange-700 text-white shadow">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{zubairiyya}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Blood Relatives</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-pink-500 to-pink-700 text-white shadow">
            <div className="flex items-center justify-between">
              <Heart />
              <span className="text-2xl font-bold">{marriedIn}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Married Into Family</p>
          </div>

          <div className="rounded-2xl p-4 bg-gradient-to-br from-green-500 to-green-700 text-white shadow">
            <div className="flex items-center justify-between">
              <Users />
              <span className="text-2xl font-bold">{living}</span>
            </div>
            <p className="mt-2 text-sm opacity-90">Living</p>
          </div>
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
          <button
            onClick={() => setAddOpen(true)}
            className="rounded-2xl border-2 border-dashed border-yellow-300 bg-white p-6 hover:bg-yellow-50 transition text-left shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-yellow-100">
                <UserPlus className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold">Add Member</p>
                <p className="text-sm text-gray-600">Add single family member and link relationships</p>
              </div>
            </div>
          </button>

          <button
            onClick={() => setBulkOpen(true)}
            className="rounded-2xl border-2 border-dashed border-blue-300 bg-white p-6 hover:bg-blue-50 transition text-left shadow-sm"
          >
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-blue-100">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <p className="font-bold">Bulk Upload</p>
                <p className="text-sm text-gray-600">Upload CSV to add multiple members</p>
              </div>
            </div>
          </button>
        </div>

        {/* Search + Table */}
        <div className="rounded-2xl bg-white shadow-sm border">
          <div className="p-4 border-b flex flex-col md:flex-row md:items-center gap-3 md:justify-between">
            <h2 className="font-bold">Family Members</h2>
            <input
              className="w-full md:w-80 rounded-xl border px-3 py-2 focus:outline-none focus:ring"
              placeholder="Search by name or id..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>

          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-gray-600">
                <tr className="border-b">
                  <th className="p-3">Name</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>

              <tbody>
                {loading ? (
                  <tr>
                    <td className="p-4" colSpan={5}>
                      Loading...
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td className="p-4" colSpan={5}>
                      No members found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((p) => (
                    <tr key={p.id} className="border-b hover:bg-gray-50">
                      <td className="p-3">
                        <div className="flex items-center gap-3">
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

                          <div>
                            <div className="font-semibold">{p.full_name}</div>
                            <div className="text-xs text-gray-500">
                              #{p.id} {p.preferred_name ? `• "${p.preferred_name}"` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">{p.email || "-"}</td>
                      <td className="p-3">
                        {p.is_zubairiyya ? (
                          <Badge tone="yellow">Blood Relative</Badge>
                        ) : (
                          <Badge tone="pink">Married In</Badge>
                        )}
                      </td>
                      <td className="p-3">
                        {p.is_living ? <Badge tone="green">Living</Badge> : <Badge tone="gray">Deceased</Badge>}
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button onClick={() => startEdit(p)} className="p-2 rounded-lg border hover:bg-gray-50" title="Edit">
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button onClick={() => deletePerson(p.id)} className="p-2 rounded-lg border hover:bg-red-50" title="Delete">
                            <Trash2 className="w-4 h-4 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ADD MEMBER MODAL */}
      <Modal title="Add Member" open={addOpen} onClose={closeAddModal}>
        <form onSubmit={submitPerson} className="grid gap-3">
          {/* PHOTO */}
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full border overflow-hidden bg-gray-50 flex items-center justify-center">
              {addPhotoPreview ? (
                <img src={addPhotoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-6 h-6 text-gray-400" />
              )}
            </div>

            <div className="flex-1">
              <label className="text-sm font-semibold">Profile photo (optional)</label>
              <input type="file" accept="image/*" onChange={onAddPhotoPick} className="block w-full text-sm mt-1" />
              {addPhotoFile ? (
                <div className="text-xs text-gray-600 mt-1">Selected: {addPhotoFile.name}</div>
              ) : null}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input className="border rounded-xl px-3 py-2" name="full_name" placeholder="Full name" value={personForm.full_name} onChange={onPersonChange} required />
            <input className="border rounded-xl px-3 py-2" name="preferred_name" placeholder="Preferred name" value={personForm.preferred_name} onChange={onPersonChange} />
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <select className="border rounded-xl px-3 py-2" name="gender" value={personForm.gender} onChange={onPersonChange}>
              <option value="male">male</option>
              <option value="female">female</option>
              <option value="other">other</option>
            </select>
            <input className="border rounded-xl px-3 py-2" name="birth_date" type="date" value={personForm.birth_date} onChange={onPersonChange} />
            <input className="border rounded-xl px-3 py-2" name="location" placeholder="Location" value={personForm.location} onChange={onPersonChange} />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input className="border rounded-xl px-3 py-2" name="occupation" placeholder="Occupation" value={personForm.occupation} onChange={onPersonChange} />
            <input className="border rounded-xl px-3 py-2" name="phone" placeholder="Phone" value={personForm.phone} onChange={onPersonChange} />
          </div>

          <input className="border rounded-xl px-3 py-2" name="email" placeholder="Email" value={personForm.email} onChange={onPersonChange} />

          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="is_zubairiyya" checked={personForm.is_zubairiyya} onChange={onPersonChange} />
              Is Zubairiyya
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="is_living" checked={personForm.is_living} onChange={onPersonChange} />
              Is Living
            </label>
          </div>

          {/* Relationship builder */}
          <div className="mt-2 border rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="font-bold flex items-center gap-2">
                <Link2 className="w-4 h-4" /> Relationships (optional)
              </div>
              <button type="button" onClick={addRelRow} className="text-sm px-3 py-1 rounded-lg border hover:bg-gray-50">
                + Add relationship
              </button>
            </div>

            <div className="grid gap-2">
              {relsDraft.map((r, i) => (
                <div key={i} className="grid md:grid-cols-12 gap-2 items-center">
                  <select
                    className="border rounded-xl px-3 py-2 md:col-span-5"
                    value={r.related_person_id}
                    onChange={(e) => setRelRow(i, { related_person_id: e.target.value })}
                  >
                    <option value="">Select existing person</option>
                    {persons.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.id} — {p.full_name}
                      </option>
                    ))}
                  </select>

                  <select
                    className="border rounded-xl px-3 py-2 md:col-span-4"
                    value={r.relationship_type}
                    onChange={(e) => setRelRow(i, { relationship_type: e.target.value })}
                  >
                    <option value="spouse">spouse</option>
                    <option value="child">child</option>
                    <option value="father">father</option>
                    <option value="mother">mother</option>
                  </select>

                  {r.relationship_type === "child" ? (
                    <select
                      className="border rounded-xl px-3 py-2 md:col-span-2"
                      value={r.parent_role}
                      onChange={(e) => setRelRow(i, { parent_role: e.target.value })}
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
                    className="md:col-span-1 p-2 rounded-lg border hover:bg-red-50"
                    title="Remove"
                    disabled={relsDraft.length === 1}
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 mt-2">
            <button type="button" onClick={closeAddModal} className="px-4 py-2 rounded-xl border hover:bg-gray-50">
              Cancel
            </button>
            <button type="submit" disabled={savingAdd} className="px-4 py-2 rounded-xl bg-black text-white hover:bg-black/90 disabled:opacity-60">
              {savingAdd ? "Saving..." : "Save"}
            </button>
          </div>
        </form>
      </Modal>

      {/* EDIT MODAL */}
      <Modal title={`Edit Member #${editId ?? ""}`} open={editOpen} onClose={closeEditModal}>
        <div className="grid gap-4">
          {/* PHOTO */}
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-full border overflow-hidden bg-gray-50 flex items-center justify-center">
              {editPhotoPreview ? (
                <img src={editPhotoPreview} alt="Preview" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-6 h-6 text-gray-400" />
              )}
            </div>

            <div className="flex-1">
              <label className="text-sm font-semibold">Change photo (optional)</label>
              <input type="file" accept="image/*" onChange={onEditPhotoPick} className="block w-full text-sm mt-1" />
              {editPhotoFile ? <div className="text-xs text-gray-600 mt-1">Selected: {editPhotoFile.name}</div> : null}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input className="border rounded-xl px-3 py-2" name="full_name" value={editForm.full_name || ""} onChange={onEditChange} />
            <input className="border rounded-xl px-3 py-2" name="preferred_name" value={editForm.preferred_name || ""} onChange={onEditChange} />
          </div>

          <div className="grid md:grid-cols-3 gap-3">
            <select className="border rounded-xl px-3 py-2" name="gender" value={editForm.gender || "male"} onChange={onEditChange}>
              <option value="male">male</option>
              <option value="female">female</option>
              <option value="other">other</option>
            </select>
            <input className="border rounded-xl px-3 py-2" name="birth_date" type="date" value={editForm.birth_date || ""} onChange={onEditChange} />
            <input className="border rounded-xl px-3 py-2" name="location" value={editForm.location || ""} onChange={onEditChange} placeholder="Location" />
          </div>

          <div className="grid md:grid-cols-2 gap-3">
            <input className="border rounded-xl px-3 py-2" name="occupation" value={editForm.occupation || ""} onChange={onEditChange} placeholder="Occupation" />
            <input className="border rounded-xl px-3 py-2" name="phone" value={editForm.phone || ""} onChange={onEditChange} placeholder="Phone" />
          </div>

          <input className="border rounded-xl px-3 py-2" name="email" value={editForm.email || ""} onChange={onEditChange} placeholder="Email" />

          <div className="flex gap-6 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="is_zubairiyya" checked={!!editForm.is_zubairiyya} onChange={onEditChange} />
              Is Zubairiyya
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="is_living" checked={!!editForm.is_living} onChange={onEditChange} />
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
                  <div key={r.id} className="flex items-center justify-between border rounded-xl px-3 py-2">
                    <div className="text-sm">
                      <span className="font-semibold">{r.relationship_type}</span> → #{r.related_person_id} ({r.related_full_name})
                    </div>
                    <button onClick={() => deleteRel(r.id)} className="p-2 rounded-lg border hover:bg-red-50" title="Delete relationship">
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add new relationships */}
          <div className="border rounded-2xl p-3">
            <div className="flex items-center justify-between mb-2">
              <div className="font-bold">Add Relationships</div>
              <button type="button" onClick={addNewRelRow} className="text-sm px-3 py-1 rounded-lg border hover:bg-gray-50">
                + Add relationship
              </button>
            </div>

            <div className="grid gap-2">
              {newRels.map((r, i) => (
                <div key={i} className="grid md:grid-cols-12 gap-2 items-center">
                  <select
                    className="border rounded-xl px-3 py-2 md:col-span-5"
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
                    className="border rounded-xl px-3 py-2 md:col-span-4"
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
                      className="border rounded-xl px-3 py-2 md:col-span-2"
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
                    className="md:col-span-1 p-2 rounded-lg border hover:bg-red-50"
                    title="Remove"
                    disabled={newRels.length === 1}
                  >
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button onClick={closeEditModal} className="px-4 py-2 rounded-xl border hover:bg-gray-50">
              Cancel
            </button>
            <button onClick={saveEdit} disabled={savingEdit} className="px-4 py-2 rounded-xl bg-black text-white hover:bg-black/90 disabled:opacity-60">
              {savingEdit ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      </Modal>

      {/* BULK UPLOAD MODAL */}
      <Modal title="Bulk Upload (CSV)" open={bulkOpen} onClose={() => setBulkOpen(false)}>
        <p className="text-sm text-gray-600 mb-3">Upload a CSV to add multiple members.</p>
        <div className="rounded-xl border p-4 bg-gray-50">
          <p className="text-sm font-semibold mb-2">CSV columns (minimum):</p>
          <pre className="text-xs bg-white p-3 rounded-lg border overflow-auto">
id,full_name,preferred_name,gender,birth_date,is_zubairiyya,is_living,location,email,phone
          </pre>
          <p className="text-xs text-gray-600 mt-2">Next we’ll support a single CSV with relationship columns like father_id, mother_id, spouse_ids.</p>
        </div>
      </Modal>
    </div>
  );
}
