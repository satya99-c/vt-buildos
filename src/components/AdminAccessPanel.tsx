import React, { useState } from 'react';
import { UserRole } from '../types';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';

const ALL_ROLES: UserRole[] = [
  'Owner',
  'Administrator',
  'Finance Manager',
  'Project Manager',
  'Site Engineer',
  'Supervisor',
  'Storekeeper',
  'Customer',
  'Supplier',
];

export const AdminAccessPanel: React.FC = () => {
  const ops = useFieldOps();
  const [name, setName] = useState('');
  const [role, setRole] = useState<UserRole>('Supervisor');
  const [site, setSite] = useState(ops.siteName);
  const [lang, setLang] = useState<'en' | 'te' | 'hi'>('te');
  const [contact, setContact] = useState('');
  const [formError, setFormError] = useState('');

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
      easyMode: !['Owner', 'Administrator', 'Finance Manager', 'Project Manager'].includes(role),
      contact: contact.trim() || '+91 —',
    });
    setName('');
    setContact('');
  };

  return (
    <section className="vt-surface rounded-3xl p-6 space-y-6">
      <div className="border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
        <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
          People &amp; Governance · Issue #17
        </div>
        <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
          Access Matrix
        </h2>
        <p className="text-xs mt-1" style={{ color: 'var(--vt-muted)' }}>
          Assign roles, sites, default language, and Easy Mode per person. Access is enforced server-side via Postgres Row-Level Security.
        </p>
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
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="lg:col-span-2 min-h-[42px] rounded-xl px-3 text-xs focus:outline-none border cursor-pointer"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        >
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>{r}</option>
          ))}
        </select>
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
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as 'en' | 'te' | 'hi')}
          className="lg:col-span-1 min-h-[42px] rounded-xl px-2 text-xs focus:outline-none border cursor-pointer"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        >
          <option value="te">తెలుగు</option>
          <option value="hi">हिन्दी</option>
          <option value="en">EN</option>
        </select>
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
            className={`py-4 flex flex-wrap items-center justify-between gap-4 ${m.active ? '' : 'opacity-50'}`}
            style={{ borderColor: 'var(--vt-border)' }}
          >
            <div className="flex items-center gap-3.5 min-w-0">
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

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={m.lang}
                onChange={(e) => fieldOpsActions.setTeamMemberLang(m.id, e.target.value as 'en' | 'te' | 'hi')}
                className="min-h-[36px] rounded-lg px-2.5 text-xs border cursor-pointer focus:outline-none"
                style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              >
                <option value="te">తెలుగు</option>
                <option value="hi">हिन्दी</option>
                <option value="en">EN</option>
              </select>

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
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};
