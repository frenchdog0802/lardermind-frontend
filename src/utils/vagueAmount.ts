/**
 * Vague amounts ("a pinch", "少許", "適量") are stored with quantity 0, unit '' and an
 * `amount_note`. Older rows may carry the note as a trailing suffix of the name instead,
 * e.g. "black pepper（少許）" or "salt (a pinch)". Never render those as "0" / "0 pcs".
 */
export interface AmountLike {
  name?: string | null;
  quantity?: number | string | null;
  unit?: string | null;
  amount_note?: string | null;
}

export interface ResolvedAmount {
  /** Name with any vague suffix removed. */
  name: string;
  /** Note to show next to the name (empty string when the amount is concrete). */
  note: string;
  vague: boolean;
}

const SUFFIX = /\s*[（(]\s*([^（）()]+?)\s*[）)]\s*$/u;

/**
 * Split ALL trailing （…）/(...) groups off a name (idempotent: "鹽（一小撮）（一小撮）" and
 * "salt (a pinch) (a pinch)" both reduce to the clean name). The innermost-first note wins;
 * repeated identical notes collapse. Mixed full/half width and stray spaces are handled.
 */
export function splitNameSuffix(name: string | null | undefined): { name: string; note: string } {
  let rest = (name ?? '').trim();
  const notes: string[] = [];
  for (;;) {
    const m = SUFFIX.exec(rest);
    if (!m) break;
    const clean = rest.slice(0, m.index).trim();
    // A name that is only a parenthetical stays as-is.
    if (!clean) break;
    notes.unshift(m[1].trim());
    rest = clean;
  }
  const note = notes.find(n => n) ?? '';
  return { name: rest, note };
}

/** Clean display name: every vague suffix removed. */
export function cleanIngredientName(name: string | null | undefined): string {
  return splitNameSuffix(name).name;
}

const FILLER_UNITS = new Set(['', 'pcs', 'pc', 'piece', 'pieces', 'unit', 'units']);

function numericQuantity(q: AmountLike['quantity']): number | null {
  if (q === null || q === undefined) return null;
  if (typeof q === 'string') {
    if (q.trim() === '') return null;
    const n = Number(q);
    return Number.isFinite(n) ? n : null;
  }
  return Number.isFinite(q) ? q : null;
}

export function resolveAmount(item: AmountLike): ResolvedAmount {
  const { name, note: suffixNote } = splitNameSuffix(item.name);
  const explicit = (item.amount_note ?? '').trim();
  const qty = numericQuantity(item.quantity);
  const unit = (item.unit ?? '').trim().toLowerCase();
  const noQuantity = qty === null || qty <= 0;
  const vague = !!explicit || !!suffixNote || (noQuantity && FILLER_UNITS.has(unit));
  if (!vague) return { name: item.name?.trim() ?? '', note: '', vague: false };
  return { name, note: explicit || suffixNote, vague: true };
}

/** "Black pepper  少許" style text; never contains a bare "0". */
export function formatVagueLine(item: AmountLike): string {
  const r = resolveAmount(item);
  return r.note ? `${r.name}  ${r.note}` : r.name;
}

export interface EditableIngredient extends AmountLike {
  amount_note?: string;
}

/** Form-state helpers: switch a row between a numeric quantity and a free-text note. */
export function toNoteRow<T extends EditableIngredient>(item: T): T {
  const r = resolveAmount(item);
  return { ...item, name: r.name || item.name, quantity: 0, unit: '', amount_note: r.note };
}

export function toQuantityRow<T extends EditableIngredient>(item: T, defaultUnit: string): T {
  const { amount_note: _drop, ...rest } = item;
  void _drop;
  const q = numericQuantity(item.quantity);
  return { ...rest, quantity: q && q > 0 ? q : 1, unit: item.unit && item.unit.trim() ? item.unit : defaultUnit } as unknown as T;
}

/**
 * Normalise ingredient rows before sending. Rows in note mode with text save as vague
 * (quantity 0, unit '', amount_note, clean name); note-mode rows left blank fall back to a
 * concrete quantity so "0 pcs" is never saved. Concrete rows are untouched.
 */
export function finalizeIngredients<T extends EditableIngredient>(rows: T[], defaultUnit: string): T[] {
  return rows.map(row => {
    if (row.amount_note === undefined) return row;
    const note = row.amount_note.trim();
    if (note) return { ...row, name: splitNameSuffix(row.name).name || (row.name ?? ''), quantity: 0, unit: '', amount_note: note };
    return toQuantityRow(row, defaultUnit);
  });
}

/** Plain-text line for chat cards: "Black pepper  少許" or "Flour 200 g"; never "0" / "0 pcs". */
export function formatIngredientText(item: AmountLike): string {
  const r = resolveAmount(item);
  if (r.vague) return r.note ? `${r.name}  ${r.note}` : r.name;
  const qty = numericQuantity(item.quantity);
  const unit = (item.unit ?? '').trim();
  return [r.name, qty !== null ? String(qty) : '', unit].filter(Boolean).join(' ');
}
