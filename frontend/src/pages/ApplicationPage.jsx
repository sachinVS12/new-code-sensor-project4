import { useEffect, useState } from 'react';
import { cachedList, fetchList, forgetList, rememberList } from '../utils/listCache';
import { toast } from '../utils/toast';
import Modal from '../components/common/Modal';
import { confirmDialog } from '../utils/confirm';
import { MODAL_BTN, MODAL_BTN_CANCEL, MODAL_BTN_PRIMARY } from '../components/common/modalClasses';
import { pageClass } from '../utils/layout';

// Application page - the application list, nothing else.
// Applications live in ChirpStack (a device belongs to one application), so everything here talks to ChirpStack
// through the backend (/api/applications). The small "Add application" button under the table and the pencil icon
// of a row both open the same pop-up window (add / edit); the table itself is never edited in place.
// The Application ID shown in the list is the one to enter as "Application ID" in Device Creation.

const emptyForm = { name: '', description: '' };

const formatTime = (iso) => {
    if (!iso) return '-';
    const d = new Date(iso);
    return isNaN(d) ? '-' : d.toLocaleString();
};

const iconProps = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };
const PlusIcon = ({ size = 18 }) => (<svg {...iconProps} width={size} height={size}><path d="M12 5v14" /><path d="M5 12h14" /></svg>);
const EditIcon = () => (<svg {...iconProps}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>);
const TrashIcon = () => (<svg {...iconProps}><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>);
const EyeIcon = () => (<svg {...iconProps} width="17" height="17"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z" /><circle cx="12" cy="12" r="3" /></svg>);

// fixed column widths (they add up to 100%), so the headers and the cells always line up; Device and Actions are centred
const COLUMNS = [
    { key: 'name', label: 'Name', width: '22%', align: 'left' },
    { key: 'id', label: 'Application ID', width: '38%', align: 'left' },
    { key: 'device', label: 'Device', width: '12%', align: 'center' },
    { key: 'created', label: 'Created', width: '16%', align: 'left' },
    { key: 'actions', label: 'Actions', width: '12%', align: 'center' },
];

const APPS_URL = '/api/applications';
const NODES_URL = '/api/nodes';

export default function ApplicationPage({ isCollapsed, onOpenDeviceCreation }) {
    const [applications, setApplications] = useState(() => cachedList(APPS_URL) || []);   // the last list shows at once
    const [devicesModalApp, setDevicesModalApp] = useState(null);   // application whose devices are shown in the pop-up
    const [devices, setDevices] = useState(() => cachedList(NODES_URL) || []);   // devices of the dashboard, grouped by application in the Device column
    const [loading, setLoading] = useState(() => !cachedList(APPS_URL));
    const [search, setSearch] = useState('');

    const [showForm, setShowForm] = useState(false);   // the add / edit pop-up window is open
    const [editingId, setEditingId] = useState(null);  // null = adding a new application, otherwise the one being edited
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState(null);         // application being loaded for edit / deleted

    const loadApplications = async () => {
        setLoading(!cachedList(APPS_URL));   // the list that was shown last time stays on screen; "Loading..." only when there is none
        try {
            // started together, shown separately: the device counts do not wait for ChirpStack, nor the list for the devices
            fetchList(NODES_URL, setDevices).catch(() => {});
            await fetchList(APPS_URL, setApplications);
        } catch (err) {
            if (!cachedList(APPS_URL)) setApplications([]);
            toast.error(err.message);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { loadApplications(); }, []);

    const isEdit = editingId !== null;
    const setField = (field) => (e) => setForm((prev) => ({ ...prev, [field]: e.target.value }));

    const copyId = async (id) => {
        try {
            await navigator.clipboard.writeText(id);
            toast.success('Application ID copied');
        } catch {
            toast.error('Could not copy. Select the ID and copy it by hand.');
        }
    };

    const openCreate = () => {
        setEditingId(null);
        setForm(emptyForm);
        setShowForm(true);
    };

    const closeForm = () => {
        if (saving) return;
        setShowForm(false);
        setEditingId(null);
        setForm(emptyForm);
    };

    // Edit: load the application from ChirpStack, then open the pop-up window with its values
    const startEdit = async (a) => {
        setBusyId(a.id);
        try {
            const res = await fetch(`/api/applications/${a.id}`);
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to load application');
            setForm({ name: data.name || '', description: data.description || '' });
            setEditingId(a.id);
            setShowForm(true);
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyId(null);
        }
    };

    // Submit of the pop-up window: creates the application in ChirpStack, or saves the changes of the edited one
    const saveApplication = async (e) => {
        e.preventDefault();
        if (saving) return;
        if (!form.name.trim()) {
            toast.error('Name is required');
            return;
        }
        setSaving(true);
        try {
            const res = await fetch(isEdit ? `/api/applications/${editingId}` : '/api/applications', {
                method: isEdit ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: form.name.trim(), description: form.description.trim() })
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || `Failed to ${isEdit ? 'update' : 'create'} application`);
            toast.success(`Application "${data.name}" ${isEdit ? 'updated' : 'created'} in ChirpStack.`);
            setShowForm(false);
            setEditingId(null);
            setForm(emptyForm);
            forgetList(APPS_URL);   // the list changed: never show the old one
            setLoading(true);
            await loadApplications();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
    };

    const devicesOf = (appId) => devices.filter(d => (d.applicationId || '').toLowerCase() === (appId || '').toLowerCase());

    // Delete: asks first (ChirpStack removes the devices of the application too)
    const handleDelete = async (a) => {
        const deviceCount = devicesOf(a.id).length;
        const ok = await confirmDialog({
            title: 'Delete application?',
            message: `"${a.name}" will be deleted from ChirpStack together with all its devices${deviceCount > 0 ? `, including the ${deviceCount} device${deviceCount === 1 ? '' : 's'} saved in the dashboard` : ''}. This cannot be undone.`,
            confirmText: 'Delete'
        });
        if (!ok) return;
        setBusyId(a.id);
        try {
            const res = await fetch(`/api/applications/${a.id}`, { method: 'DELETE' });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.error || 'Failed to delete application');
            setApplications(list => { const next = list.filter(x => x.id !== a.id); rememberList(APPS_URL, next); return next; });
            forgetList(NODES_URL);   // its devices are gone too
            setDevices(list => list.filter(d => (d.applicationId || '').toLowerCase() !== a.id.toLowerCase()));
            toast.success('Deleted successfully');
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const shown = applications.filter(a => {
        const q = search.trim().toLowerCase();
        return !q || (a.name || '').toLowerCase().includes(q) || (a.id || '').toLowerCase().includes(q);
    });

    // ---- styles ----
    const alignClass = (key) => (COLUMNS.find((c) => c.key === key).align === 'center' ? 'text-center' : 'text-left');
    const thClass = (key) => `py-2.5 px-3 ${alignClass(key)} bg-[color:var(--c-header)] text-[color:var(--c-on-header)] text-[14px] font-bold border-b-2 border-b-[color:var(--c-header-line)] whitespace-nowrap`;
    const tdClass = (key) => `py-2.5 px-3 ${alignClass(key)} border-b border-b-[color:var(--c-border)] text-[14px] leading-[1.4] text-[color:var(--c-text)] align-middle [overflow-wrap:anywhere]`;
    const fieldClass = 'block w-full h-9.5 py-0 px-2.5 m-0 box-border border border-[color:var(--c-border-strong)] rounded-[6px] text-[14px] font-[inherit] text-[color:var(--c-text)] bg-[color:var(--c-surface)] outline-none';
    const iconBtn = 'w-8 h-8 p-0 inline-flex items-center justify-center border-none rounded-[6px] text-white';

    const deviceCell = (a) => {
        const count = devicesOf(a.id).length;
        return (
            <div className="flex items-center justify-center gap-2">
                <button
                    type="button"
                    onClick={() => setDevicesModalApp(a)}
                    disabled={count === 0}
                    title={count === 0 ? 'No devices in this application' : `View devices (${count})`}
                    aria-label={`View devices of ${a.name}`}
                    className={`relative w-8 h-8 p-0 bg-[color:var(--c-surface)] rounded-[50%] inline-flex items-center justify-center ${count === 0 ? 'text-[color:var(--c-muted)] cursor-default' : 'text-[color:var(--c-accent)] cursor-pointer'}`} style={{ border: `1px solid ${count === 0 ? 'var(--c-border)' : 'var(--c-border-strong)'}` }}
                >
                    <EyeIcon />
                    {count > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 py-0 px-1 rounded-[999px] bg-[color:var(--c-accent)] text-[color:var(--c-on-accent)] text-[10px] font-bold leading-[16px] text-center box-border">{count}</span>
                    )}
                </button>
                <button
                    type="button"
                    onClick={() => onOpenDeviceCreation && onOpenDeviceCreation({ applicationId: a.id })}
                    title="Add a device to this application"
                    aria-label={`Add a device to ${a.name}`}
                    className="w-8 h-8 p-0 inline-flex items-center justify-center bg-[color:var(--c-accent2)] text-[color:var(--c-on-accent)] border-none rounded-[50%] cursor-pointer"
                ><PlusIcon size={16} /></button>
            </div>
        );
    };

    const idCell = (a) => (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
            <code className="text-[13px] text-[color:var(--c-text)] [overflow-wrap:anywhere]">{a.id}</code>
            <button
                type="button"
                onClick={() => copyId(a.id)}
                title="Copy Application ID"
                className="py-[3px] px-2.5 bg-[color:var(--c-surface)] text-[color:var(--c-accent2)] border border-[color:var(--c-accent2)] rounded-[4px] cursor-pointer text-[12px] leading-[1.3] shrink-0"
            >Copy</button>
        </div>
    );

    return (
        <div className={pageClass(isCollapsed)}>
            <h2 className="mb-5">Application</h2>

            <div className="bg-[color:var(--c-surface)] p-5 rounded-[8px] [box-shadow:0_0_0_1px_var(--c-border),_0_2px_10px_rgba(0,0,0,0.1)]">
                <div className="flex justify-between items-center gap-3 mb-3 flex-wrap">
                    <h3 className="m-0 text-[color:var(--c-text-2)]">Application List</h3>
                    <div className="flex items-center gap-3 flex-wrap">
                        <input
                            className="block h-9.5 py-0 px-2.5 m-0 box-border border border-[color:var(--c-border-strong)] rounded-[6px] text-[14px] font-[inherit] text-[color:var(--c-text)] bg-[color:var(--c-surface)] outline-none w-[280px] max-w-full max-[480px]:w-full"
                            placeholder="Search by name or ID"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                        <button
                            type="button"
                            onClick={loadApplications}
                            disabled={loading}
                            className={`h-9.5 py-0 px-4.5 bg-[color:var(--c-surface)] text-[color:var(--c-accent2)] border border-[color:var(--c-accent2)] rounded-[6px] text-[14px] ${loading ? 'cursor-default' : 'cursor-pointer'}`}
                        >{loading ? 'Loading...' : 'Refresh'}</button>
                    </div>
                </div>

                <div className="border border-[color:var(--c-border)] rounded-[8px] overflow-x-auto [-webkit-overflow-scrolling:touch]">
                    <table className="w-full border-collapse table-fixed min-w-[900px]">
                        <colgroup>
                            {COLUMNS.map((c) => (<col key={c.key} style={{ width: c.width }} />))}
                        </colgroup>
                        <thead>
                            <tr>
                                {COLUMNS.map((c) => (<th key={c.key} className={thClass(c.key)}>{c.label}</th>))}
                            </tr>
                        </thead>
                        <tbody className="[&>tr:last-child>td]:border-b-0">
                            {shown.length === 0 && (
                                <tr>
                                    <td colSpan={COLUMNS.length} className="text-[14px] align-middle text-center text-[color:var(--c-muted)] py-6 px-3">
                                        {loading ? 'Loading...' : (applications.length === 0 ? 'No applications yet - click "Add application" below to add your first one' : 'No application matches your search')}
                                    </td>
                                </tr>
                            )}

                            {shown.map((a, i) => (
                                <tr key={a.id} className={i % 2 === 0 ? 'bg-[color:var(--c-surface)]' : 'bg-[color:var(--c-surface-2)]'}>
                                    <td className={`${tdClass('name')} font-semibold`}>{a.name}</td>
                                    <td className={tdClass('id')}>{idCell(a)}</td>
                                    <td className={tdClass('device')}>{deviceCell(a)}</td>
                                    <td className={tdClass('created')}>{formatTime(a.createdAt)}</td>
                                    <td className={tdClass('actions')}>
                                        <div className="flex items-center justify-center gap-2">
                                            <button type="button" onClick={() => startEdit(a)} disabled={busyId === a.id} className={`${iconBtn} bg-[#f39c12] ${busyId === a.id ? 'cursor-not-allowed opacity-[0.45]' : 'cursor-pointer'}`} title="Edit application" aria-label={`Edit ${a.name}`}><EditIcon /></button>
                                            <button type="button" onClick={() => handleDelete(a)} disabled={busyId === a.id} className={`${iconBtn} bg-[#e74c3c] ${busyId === a.id ? 'cursor-not-allowed opacity-[0.45]' : 'cursor-pointer'}`} title="Delete application" aria-label={`Delete ${a.name}`}><TrashIcon /></button>
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {/* small outlined button in the centre: opens the pop-up window to add an application */}
                <div className="flex justify-center mt-4">
                    <button
                        type="button"
                        onClick={openCreate}
                        title="Add an application"
                        className="inline-flex items-center justify-center gap-1.5 w-[160px] h-9 p-0 rounded-[4px] [border:2px_solid_#f39c12] bg-[color:var(--c-surface)] text-[#f39c12] text-[13px] font-semibold font-[inherit] cursor-pointer [transition:background-color_0.15s,_border-color_0.15s,_color_0.15s] hover:bg-[#27ae60] hover:border-[#27ae60] hover:text-white"
                    >
                        <PlusIcon size={15} />
                        Application
                    </button>
                </div>

                <p className="text-[12px] text-[color:var(--c-muted)] mt-3 mx-0 mb-0">{applications.length} application{applications.length === 1 ? '' : 's'} in ChirpStack. A new application is created in ChirpStack; use its ID as the Application ID when you create a device.</p>
            </div>

            {showForm && (
                <Modal
                    title={isEdit ? 'Edit application' : 'Add application'}
                    subtitle={isEdit ? 'Changes are saved to ChirpStack' : 'It is created in ChirpStack'}
                    onClose={closeForm}
                    maxWidth="480px"
                >
                    <form onSubmit={saveApplication} className="flex flex-col gap-4">
                        <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-[color:var(--c-text-2)]">
                            Name
                            <input className={fieldClass} type="text" placeholder="e.g. Temperature sensors" maxLength={100} required autoFocus value={form.name} onChange={setField('name')} />
                        </label>
                        <div className="flex justify-end gap-3 mt-1.5 max-[420px]:flex-col-reverse max-[420px]:[&>button]:w-full">
                            <button type="button" onClick={closeForm} disabled={saving} className={`${MODAL_BTN} ${MODAL_BTN_CANCEL}`}>Cancel</button>
                            <button type="submit" disabled={saving} className={`${MODAL_BTN} ${MODAL_BTN_PRIMARY} ${saving ? 'opacity-[0.6]' : ''}`}>{saving ? 'Saving...' : (isEdit ? 'Save' : 'Create')}</button>
                        </div>
                    </form>
                </Modal>
            )}

            {devicesModalApp && (
                <Modal
                    title="Devices"
                    subtitle={devicesModalApp.name}
                    onClose={() => setDevicesModalApp(null)}
                    maxWidth="560px"
                >
                    <table className="w-full border-collapse">
                        <thead>
                            <tr>
                                <th className={`${thClass('name')} w-[40%]`}>Device name</th>
                                <th className={thClass('name')}>Device EUI</th>
                                <th className={thClass('actions')}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {devicesOf(devicesModalApp.id).map((d, i) => (
                                <tr key={d._id} className={i % 2 === 0 ? 'bg-[color:var(--c-surface)]' : 'bg-[color:var(--c-surface-2)]'}>
                                    <td className={`${tdClass('name')} font-semibold`}>{d.deviceName}</td>
                                    <td className={tdClass('name')}><code className="text-[13px] text-[color:var(--c-text)]">{d.devEui}</code></td>
                                    <td className={`${tdClass('name')} text-right`}>
                                        <button
                                            type="button"
                                            onClick={() => { setDevicesModalApp(null); if (onOpenDeviceCreation) onOpenDeviceCreation({ device: d }); }}
                                            title="Open this device in Device Creation"
                                            className="py-1 px-3 bg-[#f39c12] text-white border-none rounded-[4px] cursor-pointer text-[12px]"
                                        >Edit</button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </Modal>
            )}
        </div>
    );
}
