import { useEffect, useState } from 'react';
import { Check, Heart, Plus, Trash2, Users, X } from 'lucide-react';
import type { FamilyMember, FavoritesMap } from '../types';
import { getMemberInitials, MEMBER_COLOR_PALETTE } from '../utils/format';

interface MemberPickerModalProps {
  open: boolean;
  members: FamilyMember[];
  favorites: FavoritesMap;
  activeMemberId: string | null;
  pendingHikeName: string | null;
  onSelectMember: (member: FamilyMember) => void;
  onAddMember: (name: string, color?: string) => Promise<FamilyMember | null>;
  onDeleteMember: (memberId: string) => Promise<void>;
  onDismiss: () => void;
}

export function MemberPickerModal({
  open,
  members,
  favorites,
  activeMemberId,
  pendingHikeName,
  onSelectMember,
  onAddMember,
  onDeleteMember,
  onDismiss,
}: MemberPickerModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [selectedColor, setSelectedColor] = useState(MEMBER_COLOR_PALETTE[0]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Pick next unused color whenever members list updates
  useEffect(() => {
    const used = new Set(members.map((m) => m.color));
    const nextColor =
      MEMBER_COLOR_PALETTE.find((c) => !used.has(c)) ||
      MEMBER_COLOR_PALETTE[members.length % MEMBER_COLOR_PALETTE.length];
    setSelectedColor(nextColor);
  }, [members]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onDismiss();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onDismiss]);

  if (!open) return null;

  function countFavoritesFor(memberId: string): number {
    let count = 0;
    for (const ids of Object.values(favorites)) {
      if (ids.includes(memberId)) count++;
    }
    return count;
  }

  async function handleAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await onAddMember(trimmed, selectedColor);
      if (created) {
        setNameInput('');
        onSelectMember(created);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not add person');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-md"
      onClick={onDismiss}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900/98 shadow-2xl shadow-black/80"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/90 bg-gradient-to-b from-slate-800/50 to-transparent px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/25 to-amber-500/25 ring-1 ring-rose-400/35">
              {pendingHikeName ? (
                <Heart className="h-5 w-5 text-rose-400" />
              ) : (
                <Users className="h-5 w-5 text-rose-300" />
              )}
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                {pendingHikeName ? 'Who is favoriting this hike?' : "Who's planning today?"}
              </h2>
              <p className="mt-0.5 text-xs leading-snug text-slate-400">
                {pendingHikeName
                  ? `Select your name to favorite "${pendingHikeName}" — no login or password needed.`
                  : 'Pick your name (or add a family member) to mark favorite hikes together. No password needed.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            className="rounded-xl p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {/* Existing Family Members */}
          {members.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Family &amp; Group
              </div>
              <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                {members.map((member) => {
                  const isActive = member.id === activeMemberId;
                  const favCount = countFavoritesFor(member.id);
                  return (
                    <div
                      key={member.id}
                      className={`group relative flex items-center gap-2.5 rounded-2xl border p-2.5 transition-all ${
                        isActive
                          ? 'border-emerald-500/60 bg-emerald-500/12 ring-1 ring-emerald-500/30'
                          : 'border-slate-800 bg-slate-950/75 hover:border-slate-700 hover:bg-slate-800/80'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectMember(member)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold text-slate-950 shadow-sm"
                          style={{ backgroundColor: member.color }}
                        >
                          {getMemberInitials(member.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1 truncate text-sm font-bold text-white">
                            <span className="truncate">{member.name}</span>
                            {isActive && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-[11px] text-slate-400">
                            <Heart className="h-2.5 w-2.5 text-rose-400" />
                            <span>
                              {favCount} {favCount === 1 ? 'favorite' : 'favorites'}
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteMember(member.id)}
                        title={`Remove ${member.name}`}
                        className="rounded-lg p-1 text-slate-600 opacity-0 transition-all hover:bg-rose-500/15 hover:text-rose-400 group-hover:opacity-100 focus:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add New Family Member */}
          <form
            onSubmit={handleAddSubmit}
            className={members.length > 0 ? 'border-t border-slate-800/90 pt-4' : ''}
          >
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {members.length > 0 ? 'Add another person' : 'Add your name to get started'}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Tim, Mom, Dad, Lisa..."
                maxLength={32}
                autoFocus={members.length === 0}
                className="flex-1 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-rose-400/70 focus:outline-none"
              />
              <button
                type="submit"
                disabled={!nameInput.trim() || submitting}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/20 px-3.5 py-2 text-xs font-bold text-rose-100 transition-colors hover:bg-rose-500/30 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>

            {/* Color Picker */}
            <div className="mt-2.5 flex items-center gap-1.5">
              <span className="mr-1 text-[11px] text-slate-400">Badge color:</span>
              {MEMBER_COLOR_PALETTE.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  className={`h-5 w-5 rounded-full transition-transform ${
                    selectedColor === color
                      ? 'scale-115 ring-2 ring-white ring-offset-2 ring-offset-slate-900'
                      : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: color }}
                  title={`Select badge color ${color}`}
                />
              ))}
            </div>

            {errorMsg && (
              <p className="mt-2 text-xs font-medium text-rose-400">{errorMsg}</p>
            )}
          </form>

          {/* Footer Dismiss */}
          <div className="flex items-center justify-between border-t border-slate-800/80 pt-3">
            <span className="text-[11px] text-slate-500">
              Shared live across all family devices
            </span>
            <button
              type="button"
              onClick={onDismiss}
              className="rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-400 transition-colors hover:bg-slate-800 hover:text-slate-200"
            >
              {activeMemberId ? 'Done' : 'Just browsing'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
