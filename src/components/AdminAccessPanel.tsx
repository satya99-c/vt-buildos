import React, { useEffect, useRef, useState } from 'react';
import { Trash2, ChevronDown, Check } from 'lucide-react';
import { UserRole } from '../types';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { dbFetchProjects, getSupabase } from '../lib/supabase';
import { AtelierSelect } from './AtelierSelect';
import {
  useAuthStatus,
  setOwnerPin,
  disableOwnerPin,
  lockOwnerSession,
  fetchUserAccounts,
  updateUserAccountStatus,
  deleteUserAccountByContact,
  UserAccountRecord,
} from '../lib/authService';

const ALL_ROLES: UserRole[] = [
  'Owner',
  'Site Engineer',
  'Supervisor',
  'Customer',
  'Supplier',
];

export const AdminAccessPanel: React.FC = () => {
  const ops = useFieldOps();
  const auth = useAuthStatus();
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('Supervisor');
  const [site, setSite] = useState(ops.siteName);
  const [lang, setLang] = useState<'en' | 'te' | 'hi'>('te');
  const [contact, setContact] = useState('');
  const [formError, setFormError] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinMsg, setPinMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [showPinForm, setShowPinForm] = useState(false);
  const [requests, setRequests] = useState<UserAccountRecord[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [requestMsg, setRequestMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const [assignProjects, setAssignProjects] = useState<Record<string, string[]>>({});
  const [openProjectPickerId, setOpenProjectPickerId] = useState<string | null>(null);
  const [availableProjects, setAvailableProjects] = useState<string[]>([]);
  const teamRef = useRef(ops.team);
  teamRef.current = ops.team;
  const projectPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openProjectPickerId) return;
    const onPointerDown = (e: MouseEvent) => {
      if (projectPickerRef.current && !projectPickerRef.current.contains(e.target as Node)) {
        setOpenProjectPickerId(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenProjectPickerId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [openProjectPickerId]);

  const loadRequests = async () => {
    setLoadingRequests(true);
    const [list, projRows] = await Promise.all([
      fetchUserAccounts(),
      dbFetchProjects().catch(() => null),
    ]);
    setRequests(list);
    // Sync approved Supabase accounts into local team directory (for WhatsApp approvals)
    const existingContacts = new Set(
      teamRef.current.map((m) => String(m.contact || '').trim().toLowerCase())
    );
    list
      .filter((u) => u.status === 'approved')
      .forEach((u) => {
        const keyPhone = String(u.phone || '').trim().toLowerCase();
        const keyEmail = String(u.email || '').trim().toLowerCase();
        const alreadyInTeam =
          (keyPhone && existingContacts.has(keyPhone)) ||
          (keyEmail && existingContacts.has(keyEmail));
        if (!alreadyInTeam) {
          const roleTyped = (ALL_ROLES.includes(u.role as UserRole) ? u.role : 'Supervisor') as UserRole;
          fieldOpsActions.addTeamMember({
            name: u.name,
            role: roleTyped,
            site: u.site || 'Unassigned',
            lang: u.lang || 'en',
            easyMode: roleTyped !== 'Owner',
            contact: u.phone || u.email,
          });
          if (keyPhone) existingContacts.add(keyPhone);
          if (keyEmail) existingContacts.add(keyEmail);
        }
      });
    const names = Array.from(
      new Set(
        [
          ...(projRows || []).map((p) => p.name.trim()).filter(Boolean),
          ops.siteName,
        ].filter(Boolean)
      )
    );
    setAvailableProjects(names);
    setLoadingRequests(false);
  };

  useEffect(() => {
    void loadRequests();
    const supabase = getSupabase();
    if (!supabase) return;
    const channel = supabase
      .channel('vt_user_accounts_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_accounts' },
        () => {
          void loadRequests();
        }
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, []);

  const toggleProjectForRequest = (reqId: string, projectName: string) => {
    setAssignProjects((prev) => {
      const current = prev[reqId] || [];
      const next = current.includes(projectName)
        ? current.filter((p) => p !== projectName)
        : [...current, projectName];
      return { ...prev, [reqId]: next };
    });
  };

  const handleApproveRequest = async (req: UserAccountRecord) => {
    setRequestMsg(null);
    const roleTyped = (ALL_ROLES.includes(req.role as UserRole) ? req.role : 'Supervisor') as UserRole;
    const picked = assignProjects[req.id] || [];
    if (picked.length === 0) {
      setRequestMsg({ tone: 'err', text: 'Select at least one project before approving.' });
      return;
    }
    const assignedSite = picked.join(', ');
    const res = await updateUserAccountStatus(req.id, 'approved', roleTyped, assignedSite);
    if (!res.ok) {
      setRequestMsg({ tone: 'err', text: res.error || 'Could not approve user.' });
      return;
    }
    fieldOpsActions.addTeamMember({
      name: req.name,
      role: roleTyped,
      site: assignedSite,
      lang: req.lang || 'en',
      easyMode: roleTyped !== 'Owner',
      contact: req.phone || req.email,
    });
    setOpenProjectPickerId(null);
    setRequestMsg({ tone: 'ok', text: `${req.name} approved (${assignedSite}) and added to the team.` });
    await loadRequests();
  };

  const handleRejectRequest = async (req: UserAccountRecord) => {
    setRequestMsg(null);
    const res = await updateUserAccountStatus(req.id, 'rejected');
    if (!res.ok) {
      setRequestMsg({ tone: 'err', text: res.error || 'Could not reject request.' });
      return;
    }
    setRequestMsg({ tone: 'ok', text: `${req.name} rejected.` });
    await loadRequests();
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setPinMsg({ tone: 'err', text: 'Enter exactly 4 digits (0–9).' });
      return;
    }
    if (pinInput !== pinConfirm) {
      setPinMsg({ tone: 'err', text: 'PIN entries do not match.' });
      return;
    }
    const res = await setOwnerPin(pinInput);
    if (!res.ok) {
      setPinMsg({ tone: 'err', text: res.error || 'Could not save PIN.' });
      return;
    }
    setPinInput('');
    setPinConfirm('');
    setShowPinForm(false);
    setPinMsg({ tone: 'ok', text: 'Owner 4-digit PIN enabled for Command Suite & Full ERP.' });
  };

  const handleDisablePin = () => {
    disableOwnerPin();
    setShowPinForm(false);
    setPinInput('');
    setPinConfirm('');
    setPinMsg({ tone: 'ok', text: 'Owner PIN lock disabled (1-tap demo mode active).' });
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Enter a name to add a team member.');
      return;
    }
    setFormError('');
    fieldOpsActions.addTeamMember({
      name: name.trim(),
      role,
      site: site.trim() || ops.siteName,
      lang,
      easyMode: role !== 'Owner',
      contact: contact.trim() || '+91 —',
    });
    setName('');
    setContact('');
  };

  return (
    <section className="vt-surface rounded-3xl p-6 space-y-6">
      <div className="border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
        <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
          People &amp; Governance
        </div>
        <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
          Access Matrix
        </h2>
        <p className="text-xs mt-1" style={{ color: 'var(--vt-muted)' }}>
          Assign roles, sites, default language, and Easy Mode per person. Access is enforced server-side via Postgres Row-Level Security when Supabase Auth is connected.
        </p>
      </div>

      {/* Owner PIN Lock & Auth Mode Card (#39) */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3 border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <h3 className="text-sm font-semibold" style={{ color: 'var(--vt-ink)' }}>
                Owner / Admin Sign-In Guard
              </h3>
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full border"
                style={{
                  borderColor: auth.mode === 'supabase' ? 'var(--vt-ok)' : 'var(--vt-brass)',
                  color: auth.mode === 'supabase' ? 'var(--vt-ok)' : 'var(--vt-brass)',
                }}
              >
                {auth.mode === 'supabase' ? 'Supabase Auth Live' : 'Local Demo Lock'}
              </span>
              {auth.lockEnabled && (
                <span
                  className="text-[10px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--vt-ok)', color: '#080808' }}
                >
                  PIN ON
                </span>
              )}
            </div>
            <p className="text-xs" style={{ color: 'var(--vt-muted)' }}>
              {auth.mode === 'supabase'
                ? `Signed in${auth.supabaseUserEmail ? ` as ${auth.supabaseUserEmail}` : ''}. Optional 4-digit PIN adds a quick shared-phone lock.`
                : 'Off by default for 1-tap demos. Enable a 4-digit PIN to guard Command Suite & Full ERP on shared site phones.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!showPinForm && (
              <button
                type="button"
                onClick={() => {
                  setPinMsg(null);
                  setShowPinForm(true);
                }}
                className="vt-tactile min-h-[38px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                {auth.lockEnabled ? 'Change PIN' : 'Enable 4-Digit PIN'}
              </button>
            )}
            {auth.lockEnabled && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    lockOwnerSession();
                    setPinMsg({ tone: 'ok', text: 'Session locked. Next admin entry will ask for your PIN.' });
                  }}
                  className="vt-tactile min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer border"
                  style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  Lock Now
                </button>
                <button
                  type="button"
                  onClick={handleDisablePin}
                  className="vt-tactile min-h-[38px] px-3 rounded-xl text-xs font-medium cursor-pointer border"
                  style={{ borderColor: 'var(--vt-danger-border)', color: 'var(--vt-danger)' }}
                >
                  Turn Off
                </button>
              </>
            )}
          </div>
        </div>

        {showPinForm && (
          <form onSubmit={handleSavePin} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--vt-border)' }}>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="New 4-digit PIN"
              aria-label="New 4-digit PIN"
              className="sm:col-span-4 min-h-[42px] rounded-xl px-3 text-xs vt-num border focus:outline-none"
              style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinConfirm}
              onChange={(e) => setPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="Confirm PIN"
              aria-label="Confirm 4-digit PIN"
              className="sm:col-span-4 min-h-[42px] rounded-xl px-3 text-xs vt-num border focus:outline-none"
              style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />
            <div className="sm:col-span-4 flex items-center gap-2">
              <button
                type="submit"
                className="vt-tactile flex-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                Save PIN
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPinForm(false);
                  setPinInput('');
                  setPinConfirm('');
                }}
                className="vt-tactile min-h-[42px] px-3 rounded-xl text-xs font-medium cursor-pointer border"
                style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {pinMsg && (
          <div
            className="text-xs font-semibold"
            role={pinMsg.tone === 'err' ? 'alert' : 'status'}
            style={{ color: pinMsg.tone === 'err' ? 'var(--vt-danger)' : 'var(--vt-ok)' }}
          >
            {pinMsg.text}
          </div>
        )}
      </div>

      {/* Pending Access Requests */}
      <div
        className="rounded-2xl p-4 sm:p-5 space-y-3 border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold" style={{ color: 'var(--vt-ink)' }}>
              Pending Access Requests
            </h3>
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5 rounded-full border"
              style={{
                borderColor: pendingRequests.length > 0 ? 'var(--vt-brass)' : 'var(--vt-border)',
                color: pendingRequests.length > 0 ? 'var(--vt-brass)' : 'var(--vt-muted)',
              }}
            >
              {pendingRequests.length} Pending
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loadRequests()}
            className="vt-tactile min-h-[34px] px-3 rounded-xl text-xs font-medium cursor-pointer border"
            style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
          >
            {loadingRequests ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>

        {requestMsg && (
          <div
            className="text-xs font-semibold"
            role={requestMsg.tone === 'err' ? 'alert' : 'status'}
            style={{ color: requestMsg.tone === 'err' ? 'var(--vt-danger)' : 'var(--vt-ok)' }}
          >
            {requestMsg.text}
          </div>
        )}

        {pendingRequests.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--vt-muted)' }}>
            No pending login requests. New users who request access on the login screen will appear here.
          </p>
        ) : (
          <div className="divide-y" style={{ borderColor: 'var(--vt-border)' }}>
            {pendingRequests.map((req) => (
              <div
                key={req.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
                style={{ borderColor: 'var(--vt-border)' }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--vt-ink)' }}>
                    <span className="truncate">{req.name}</span>
                    <span
                      className="text-[11px] font-normal px-2 py-0.5 rounded-full border"
                      style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-brass)' }}
                    >
                      {req.role}
                    </span>
                  </div>
                  <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--vt-muted)' }}>
                    {req.email}{req.phone ? ` · ${req.phone}` : ''} · {req.site || 'Unassigned'}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div
                    ref={openProjectPickerId === req.id ? projectPickerRef : undefined}
                    className="relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setOpenProjectPickerId((prev) => (prev === req.id ? null : req.id))
                      }
                      className="min-h-[36px] min-w-[180px] max-w-[240px] rounded-xl px-3 text-xs border flex items-center justify-between gap-2 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--vt-surface)',
                        borderColor:
                          openProjectPickerId === req.id
                            ? 'var(--vt-brass)'
                            : 'var(--vt-border-strong)',
                        color: 'var(--vt-ink)',
                      }}
                    >
                      <span className="truncate">
                        {(assignProjects[req.id] || []).length > 0
                          ? (assignProjects[req.id] || []).join(', ')
                          : 'Select projects'}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    </button>

                    {openProjectPickerId === req.id && (
                      <div
                        className="absolute left-0 right-0 top-full mt-1 z-[110] rounded-xl border p-1 max-h-52 overflow-y-auto"
                        style={{
                          backgroundColor: 'var(--vt-surface)',
                          borderColor: 'var(--vt-border-strong)',
                          boxShadow: '0 8px 24px -8px rgba(0, 0, 0, 0.35)',
                          backdropFilter: 'blur(12px)',
                        }}
                      >
                        {availableProjects.map((proj) => {
                          const checked = (assignProjects[req.id] || []).includes(proj);
                          return (
                            <button
                              key={proj}
                              type="button"
                              onClick={() => toggleProjectForRequest(req.id, proj)}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs cursor-pointer transition-colors"
                              style={{
                                backgroundColor: 'transparent',
                                color: 'var(--vt-ink)',
                              }}
                            >
                              <span className={`truncate ${checked ? 'font-semibold' : 'font-normal'}`}>{proj}</span>
                              {checked && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--vt-ok)' }} />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={(assignProjects[req.id] || []).length === 0}
                    onClick={() => void handleApproveRequest(req)}
                    title={
                      (assignProjects[req.id] || []).length === 0
                        ? 'Select at least one project first'
                        : 'Approve user'
                    }
                    className="vt-tactile min-h-[36px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    style={{ backgroundColor: 'var(--vt-ok)', color: '#080808' }}
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleRejectRequest(req)}
                    className="vt-tactile min-h-[36px] px-3 rounded-xl text-xs font-medium cursor-pointer border"
                    style={{ borderColor: 'var(--vt-danger-border)', color: 'var(--vt-danger)' }}
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Member Strip */}
      <form
        onSubmit={handleAdd}
        className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5"
        style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
      >
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Full name"
          className="lg:col-span-3 min-h-[42px] rounded-xl px-3 text-xs focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <AtelierSelect
          className="lg:col-span-2 w-full"
          size="lg"
          value={role}
          onChange={(val) => setRole(val as UserRole)}
          options={ALL_ROLES.map((r) => ({ value: r, label: r }))}
          ariaLabel="Role"
        />
        <input
          type="text"
          value={site}
          onChange={(e) => setSite(e.target.value)}
          placeholder="Assigned site"
          className="lg:col-span-3 min-h-[42px] rounded-xl px-3 text-xs focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <input
          type="text"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Phone (optional)"
          className="lg:col-span-2 min-h-[42px] rounded-xl px-3 text-xs vt-num focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <AtelierSelect
          className="lg:col-span-1 w-full"
          size="lg"
          value={lang}
          onChange={(val) => setLang(val as 'en' | 'te' | 'hi')}
          options={[
            { value: 'te', label: 'తెలుగు' },
            { value: 'hi', label: 'हिन्दी' },
            { value: 'en', label: 'EN' },
          ]}
          ariaLabel="Language"
        />
        <button
          type="submit"
          className="sm:col-span-2 lg:col-span-1 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer vt-tactile"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          + Add
        </button>
        {formError && (
          <div className="sm:col-span-2 lg:col-span-12 text-xs font-semibold" style={{ color: 'var(--vt-danger)' }}>
            {formError}
          </div>
        )}
      </form>

      {/* Directory */}
      <div className="divide-y" style={{ borderColor: 'var(--vt-border)' }}>
        {ops.team.map((m) => (
          <div
            key={m.id}
            className={`py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 ${m.active ? '' : 'opacity-50'}`}
            style={{ borderColor: 'var(--vt-border)' }}
          >
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              <div
                className="w-11 h-11 rounded-full vt-display text-base flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
              >
                {m.name[0]}
              </div>
              <div className="min-w-0">
                <div className="font-semibold text-sm flex items-center gap-2" style={{ color: 'var(--vt-ink)' }}>
                  <span className="truncate">{m.name}</span>
                  <span className="text-[11px] font-normal px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}>
                    {m.role}
                  </span>
                </div>
                <div className="text-xs mt-0.5 truncate" style={{ color: 'var(--vt-muted)' }}>
                  {m.site} · {m.contact}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
              <AtelierSelect
                className="w-[104px]"
                size="sm"
                value={m.lang}
                onChange={(val) => fieldOpsActions.setTeamMemberLang(m.id, val as 'en' | 'te' | 'hi')}
                options={[
                  { value: 'te', label: 'తెలుగు' },
                  { value: 'hi', label: 'हिन्दी' },
                  { value: 'en', label: 'EN' },
                ]}
                ariaLabel={`Language for ${m.name}`}
              />

              <button
                type="button"
                onClick={() => fieldOpsActions.toggleTeamEasyMode(m.id)}
                className="vt-tactile min-h-[36px] px-3 rounded-full text-xs font-semibold cursor-pointer border"
                style={
                  m.easyMode
                    ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)', borderColor: 'transparent' }
                    : { backgroundColor: 'var(--vt-bg)', color: 'var(--vt-muted)', borderColor: 'var(--vt-border)' }
                }
              >
                Easy: {m.easyMode ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => fieldOpsActions.toggleTeamActive(m.id)}
                className="vt-tactile min-h-[36px] px-3 rounded-full text-xs font-medium cursor-pointer border"
                style={{ backgroundColor: 'var(--vt-bg)', color: m.active ? 'var(--vt-muted)' : 'var(--vt-ok)', borderColor: 'var(--vt-border)' }}
              >
                {m.active ? 'Pause' : 'Restore'}
              </button>

              <button
                type="button"
                onClick={() => {
                  void (async () => {
                    setRequestMsg(null);
                    const res = await deleteUserAccountByContact(m.contact);
                    if (!res.ok) {
                      setRequestMsg({ tone: 'err', text: res.error || `Could not delete ${m.name}.` });
                      return;
                    }
                    fieldOpsActions.removeTeamMember(m.id);
                    setRequestMsg({ tone: 'ok', text: `${m.name} removed.` });
                  })();
                }}
                aria-label={`Delete ${m.name}`}
                title={`Delete ${m.name}`}
                className="vt-tactile min-h-[36px] w-9 rounded-full flex items-center justify-center cursor-pointer border"
                style={{
                  backgroundColor: 'var(--vt-bg)',
                  color: 'var(--vt-danger)',
                  borderColor: 'var(--vt-danger-border)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
