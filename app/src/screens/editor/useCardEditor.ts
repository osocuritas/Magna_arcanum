import { useCallback, useEffect, useRef, useState } from "react";
import { useDrafts } from "../../library/DraftsContext.tsx";
import { LibraryConflict } from "../../library/http.ts";
import { useLibrary } from "../../library/LibraryContext.tsx";
import { cardImageRel } from "../../library/repository.ts";
import { emptyBlocks, normalizeCard } from "../../model/defaults.ts";
import { defaultArmorStats } from "../../model/armor.ts";
import { defaultWeaponStats } from "../../model/weapon.ts";
import { clampSeparatorTop, defaultSeparatorTop, frameHeight } from "../../model/geometry.ts";
import { createHistory, pushHistory, redoHistory, undoHistory, type HistoryState } from "../../model/history.ts";
import type { Card } from "../../model/types.ts";
import { usePieces } from "../../pieces/PieceStore.tsx";
import { useToast } from "../../ui/Toast.tsx";
import { cardSignature } from "./signature.ts";

export interface CardSnap {
  card: Card;
  image: string | null;
}

interface UseCardEditorArgs {
  cardId: string | null;
  initialFolderId: string | null;
  typeId: string | null;
}

function sameSnap(a: CardSnap, b: CardSnap): boolean {
  return cardSignature(a.card, a.image) === cardSignature(b.card, b.image);
}

export function useCardEditor({ cardId, initialFolderId, typeId }: UseCardEditorArgs) {
  const library = useLibrary();
  const drafts = useDrafts();
  const { pieces } = usePieces();
  const toast = useToast();
  const historyRef = useRef<HistoryState<CardSnap> | null>(null);
  const baselineRef = useRef<string>("");
  const isNewRef = useRef(cardId === null);
  const imageTouchedRef = useRef(false);
  const prepared = useRef<string | null>(null);
  const timer = useRef(0);
  const skipPersist = useRef(false);
  const snapRef = useRef<CardSnap | null>(null);
  const [snap, setSnap] = useState<CardSnap | null>(null);
  const [baseline, setBaseline] = useState("");
  const [saving, setSaving] = useState(false);
  const [epoch, setEpoch] = useState(0);
  snapRef.current = snap;

  const persist = useCallback(async (current: CardSnap) => {
    const sig = cardSignature(current.card, current.image);
    if (sig === baselineRef.current) {
      await drafts.discard(current.card.id);
      return;
    }
    await drafts.save({
      id: current.card.id,
      card: current.card,
      image: current.image,
      imageTouched: imageTouchedRef.current,
      isNew: isNewRef.current,
      savedSig: baselineRef.current,
      at: new Date().toISOString(),
    });
  }, [drafts]);

  const schedule = useCallback((current: CardSnap) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void persist(current);
    }, 400);
  }, [persist]);

  const flush = useCallback(async () => {
    window.clearTimeout(timer.current);
    const current = snapRef.current;
    if (!current || skipPersist.current) return;
    await persist(current);
  }, [persist]);

  const commit = useCallback((next: CardSnap, key: string) => {
    const history = historyRef.current;
    if (!history) return;
    const pushed = pushHistory(history, next, key, Date.now(), sameSnap);
    if (pushed === history) return;
    historyRef.current = pushed;
    setSnap(pushed.present);
    schedule(pushed.present);
  }, [schedule]);

  const update = useCallback((partial: Partial<Card>, key = "card") => {
    const current = snapRef.current;
    if (!current) return;
    commit({ ...current, card: { ...current.card, ...partial, updatedAt: new Date().toISOString() } }, key);
  }, [commit]);

  const replaceImage = useCallback((image: string | null, file: string | null) => {
    const current = snapRef.current;
    if (!current) return;
    imageTouchedRef.current = true;
    commit({
      image,
      card: {
        ...current.card,
        image: { file, scale: 1, offsetX: 0, offsetY: 0 },
        updatedAt: new Date().toISOString(),
      },
    }, "image");
  }, [commit]);

  const step = useCallback((kind: "undo" | "redo") => {
    const history = historyRef.current;
    if (!history) return;
    const next = kind === "undo" ? undoHistory(history) : redoHistory(history);
    if (next === history) return;
    historyRef.current = next;
    setSnap(next.present);
    schedule(next.present);
  }, [schedule]);

  const undo = useCallback(() => step("undo"), [step]);
  const redo = useCallback(() => step("redo"), [step]);

  const save = useCallback(async () => {
    const current = snapRef.current;
    if (!current || !current.card.name.trim()) return false;
    const sig = cardSignature(current.card, current.image);
    if (sig === baselineRef.current) return !isNewRef.current;
    setSaving(true);
    try {
      await library.saveCard(current.card, current.image);
      window.clearTimeout(timer.current);
      await drafts.discard(current.card.id);
      isNewRef.current = false;
      baselineRef.current = sig;
      setBaseline(sig);
      return true;
    } catch (error) {
      if (error instanceof LibraryConflict) return false;
      throw error;
    } finally {
      setSaving(false);
    }
  }, [drafts, library]);

  const discardRecovered = useCallback(() => {
    const current = snapRef.current;
    if (!current) return;
    window.clearTimeout(timer.current);
    skipPersist.current = true;
    void drafts.discard(current.card.id).then(() => {
      prepared.current = null;
      setEpoch((value) => value + 1);
    });
  }, [drafts]);

  useEffect(() => {
    const key = cardId ?? `new:${typeId ?? ""}:${initialFolderId ?? ""}`;
    if (prepared.current === key) return;
    let alive = true;
    void (async () => {
      const found = cardId ? library.snapshot.cards.find((item) => item.id === cardId) : undefined;
      const stored = cardId ? await drafts.get(cardId) : null;
      if (!alive || (cardId && !found && !stored)) return;

      let present: CardSnap;
      let base: string;
      let isNew = false;
      let touched = false;
      let recovered = false;

      if (stored && !found) {
        present = {
          card: normalizeCard(stored.card),
          image: stored.image,
        };
        base = stored.savedSig ?? cardSignature(present.card, null);
        touched = stored.imageTouched;
        isNew = stored.isNew;
        recovered = true;
      } else if (stored && found) {
        const rel = cardImageRel(found);
        const libraryImage = rel ? library.blobs[rel] ?? null : null;
        present = {
          card: normalizeCard(stored.card),
          image: stored.imageTouched ? stored.image : libraryImage,
        };
        base = stored.savedSig ?? cardSignature(normalizeCard(found), libraryImage);
        touched = stored.imageTouched;
        recovered = true;
      } else if (found) {
        const rel = cardImageRel(found);
        const image = rel ? library.blobs[rel] ?? null : null;
        const card = normalizeCard(found);
        present = { card, image };
        base = cardSignature(card, image);
      } else {
        const type = library.snapshot.cardTypes.find((item) => item.id === typeId) ?? library.snapshot.cardTypes[0];
        const separator = library.snapshot.separators.find((item) => item.id === type?.separatorId);
        const shape = separator ? pieces.get(separator.shapeFile) : undefined;
        if (!type || !separator || !shape) return;
        const height = frameHeight(shape.viewBox.w, shape.viewBox.h);
        const folderId = initialFolderId && library.snapshot.folders.some((item) => item.id === initialFolderId) ? initialFolderId : null;
        const card: Card = {
          id: crypto.randomUUID(),
          name: "Nueva carta",
          folderId,
          typeId: type.id,
          domainId: null,
          classId: null,
          tierId: null,
          bannerNumber: null,
          stressCost: null,
          separatorTop: clampSeparatorTop(defaultSeparatorTop(separator.clip, height), height, separator.clip),
          bodyFontSize: library.snapshot.settings.bodyDefaultPx,
          secondText: "",
          usageMarks: 0,
          weapon: type.profile === "weapon" ? defaultWeaponStats() : null,
          armor: type.profile === "armor" ? defaultArmorStats() : null,
          image: { file: null, scale: 1, offsetX: 0, offsetY: 0 },
          blocks: emptyBlocks(),
          updatedAt: new Date().toISOString(),
        };
        present = { card, image: null };
        base = cardSignature(card, null);
        isNew = true;
      }

      if (!alive) return;
      prepared.current = key;
      isNewRef.current = isNew;
      imageTouchedRef.current = touched;
      skipPersist.current = false;
      historyRef.current = createHistory(present);
      baselineRef.current = base;
      setSnap(present);
      setBaseline(base);
      if (recovered) toast.show("Borrador recuperado", { label: "Descartar", run: () => discardRecovered() });
    })();
    return () => {
      alive = false;
    };
  }, [cardId, discardRecovered, drafts, epoch, initialFolderId, library.blobs, library.snapshot.cardTypes, library.snapshot.cards, library.snapshot.folders, library.snapshot.separators, library.snapshot.settings.bodyDefaultPx, pieces, toast, typeId]);

  useEffect(() => () => {
    window.clearTimeout(timer.current);
    if (skipPersist.current) return;
    const current = snapRef.current;
    if (current) void persist(current);
  }, [persist]);

  const dirty = snap ? cardSignature(snap.card, snap.image) !== baseline : false;

  return {
    card: snap?.card ?? null,
    imageDataUrl: snap?.image ?? null,
    dirty,
    saving,
    update,
    replaceImage,
    undo,
    redo,
    save,
    flush,
  };
}
