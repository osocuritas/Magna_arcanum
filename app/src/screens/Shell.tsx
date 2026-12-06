import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { LibraryConflict } from "../library/http.ts";
import { useLibrary } from "../library/LibraryContext.tsx";
import { readableInk } from "../model/color.ts";
import { Button } from "../ui/Button.tsx";
import { CommandPalette, type PaletteCommand } from "../ui/CommandPalette.tsx";
import { Wordmark } from "../ui/Wordmark.tsx";
import { Dialog } from "../ui/Dialog.tsx";
import { Icon } from "../ui/icons.tsx";
import { Divider } from "../ui/Ornament.tsx";
import { useShortcut } from "../ui/shortcuts.ts";
import { DomainTintContext } from "../ui/tint.tsx";
import { useToast } from "../ui/Toast.tsx";
import { AdventurersScreen } from "./AdventurersScreen.tsx";
import { ClassesScreen } from "./ClassesScreen.tsx";
import { NewCardDialog } from "./editor/NewCardDialog.tsx";
import { EditorScreen } from "./EditorScreen.tsx";
import { GuardProvider, type LeaveGuard } from "./guard.tsx";
import { LibraryScreen } from "./LibraryScreen.tsx";
import { DomainsScreen } from "./DomainsScreen.tsx";
import { TiersScreen } from "./TiersScreen.tsx";
import { SettingsScreen } from "./SettingsScreen.tsx";
import { TemplatesScreen } from "./rules/TemplatesScreen.tsx";

type View =
  | { name: "library" }
  | { name: "adventurers" }
  | { name: "editor"; cardId: string | null; folderId: string | null; typeId: string | null }
  | { name: "templates" }
  | { name: "domains" }
  | { name: "classes" }
  | { name: "tiers" }
  | { name: "settings" };

const RULES: Array<{ name: "templates" | "domains" | "classes" | "tiers"; label: string; icon: "templates" | "domain" | "classType" | "tier" }> = [
  { name: "templates", label: "Plantillas", icon: "templates" },
  { name: "domains", label: "Dominios", icon: "domain" },
  { name: "classes", label: "Clases", icon: "classType" },
  { name: "tiers", label: "Tiers", icon: "tier" },
];

export function Shell() {
  const library = useLibrary();
  const toast = useToast();
  const [view, setView] = useState<View>({ name: "library" });
  const [libraryFolder, setLibraryFolder] = useState("all");
  const [libraryFocus, setLibraryFocus] = useState<{ key: number; typeId?: string; domainId?: string; classId?: string; tierId?: string } | null>(null);
  const [adventurerId, setAdventurerId] = useState<string | null>(null);
  const [adventurerJump, setAdventurerJump] = useState(0);
  const [picking, setPicking] = useState(false);
  const [palette, setPalette] = useState(false);
  const [tint, setTint] = useState<string | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const guardRef = useRef<LeaveGuard | null>(null);

  const register = useCallback((guard: LeaveGuard | null) => {
    guardRef.current = guard;
  }, []);

  const requestLeave = useCallback((go: () => void) => {
    if (!guardRef.current?.dirty) go();
    else setPending(() => go);
  }, []);

  const goLibrary = (folderId?: string | null) => {
    if (typeof folderId === "string") setLibraryFolder(folderId);
    setView({ name: "library" });
  };
  const showInLibrary = (filter: { typeId?: string; domainId?: string; classId?: string; tierId?: string }) => {
    requestLeave(() => {
      setLibraryFocus({ key: Date.now(), ...filter });
      setLibraryFolder("all");
      setView({ name: "library" });
    });
  };

  const openEditor = (cardId: string) => setView({ name: "editor", cardId, folderId: null, typeId: null });
  const createCard = (typeId: string) => {
    setPicking(false);
    setView({
      name: "editor",
      cardId: null,
      folderId: libraryFolder === "all" || libraryFolder === "none" ? null : libraryFolder,
      typeId,
    });
  };

  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      const guard = guardRef.current;
      void guard?.flush?.();
      if (guard?.dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    const onRejection = (event: PromiseRejectionEvent) => {
      if (event.reason instanceof LibraryConflict) event.preventDefault();
    };
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  useShortcut("ctrl+n", () => requestLeave(() => setPicking(true)), { enabled: library.ready && !palette });
  useShortcut("ctrl+k", () => setPalette(true), { allowInField: true, enabled: library.ready && !palette && pending === null });
  useShortcut("escape", () => {
    if (view.name === "editor") requestLeave(() => goLibrary());
  }, { allowInField: true, enabled: view.name === "editor" && pending === null && !picking });

  const nav = (next: View) => requestLeave(() => setView(next));
  const signOut = () => requestLeave(() => {
    void library.signOut().catch((caught: unknown) => toast.show(caught instanceof Error ? caught.message : "No se pudo salir"));
  });
  const commands: PaletteCommand[] = [
    { id: "go-library", group: "Ir a", label: "Biblioteca", run: () => nav({ name: "library" }) },
    { id: "go-adventurers", group: "Ir a", label: "Aventureros", run: () => nav({ name: "adventurers" }) },
    { id: "go-templates", group: "Ir a", label: "Plantillas", run: () => nav({ name: "templates" }) },
    { id: "go-domains", group: "Ir a", label: "Dominios", run: () => nav({ name: "domains" }) },
    { id: "go-classes", group: "Ir a", label: "Clases", run: () => nav({ name: "classes" }) },
    { id: "go-tiers", group: "Ir a", label: "Tiers", run: () => nav({ name: "tiers" }) },
    { id: "go-settings", group: "Ir a", label: "Configuración", run: () => nav({ name: "settings" }) },
    { id: "create", group: "Crear", label: "Nueva carta", run: () => requestLeave(() => setPicking(true)) },
    ...library.snapshot.adventurers.map((adventurer) => ({
      id: `adventurer-${adventurer.id}`,
      group: "Aventureros",
      label: adventurer.name || "Sin nombre",
      run: () => requestLeave(() => {
        setAdventurerId(adventurer.id);
        setAdventurerJump((current) => current + 1);
        setView({ name: "adventurers" });
      }),
    })),
    ...library.snapshot.cards.map((card) => ({
      id: `card-${card.id}`,
      group: "Cartas",
      label: card.name || "Sin título",
      run: () => requestLeave(() => openEditor(card.id)),
    })),
    ...library.snapshot.folders.map((folder) => ({
      id: `folder-${folder.id}`,
      group: "Carpetas",
      label: folder.name,
      run: () => requestLeave(() => goLibrary(folder.id)),
    })),
    ...library.snapshot.domains.map((domain) => ({
      id: `domain-${domain.id}`,
      group: "Dominios",
      label: domain.name,
      run: () => showInLibrary({ domainId: domain.id }),
    })),
    ...library.snapshot.tiers.map((tier) => ({
      id: `tier-${tier.id}`,
      group: "Tiers",
      label: tier.name,
      run: () => showInLibrary({ tierId: tier.id }),
    })),
  ];

  return (
    <DomainTintContext.Provider value={setTint}>
      <GuardProvider api={{ register, requestLeave }}>
        <div className="shell" style={tint ? ({ "--domain": tint, "--domain-ink": readableInk(tint) } as CSSProperties) : undefined}>
          <aside className="nav">
            <Wordmark />
            <button type="button" className={view.name === "library" ? "nav-main active" : "nav-main"} onClick={() => nav({ name: "library" })}>
              <Icon name="library" />
              Biblioteca
            </button>
            <button type="button" className={view.name === "adventurers" ? "nav-main active" : "nav-main"} onClick={() => nav({ name: "adventurers" })}>
              <Icon name="adventurer" />
              Aventureros
            </button>
            <Divider />
            <p className="nav-label">Reglas del mazo</p>
            {RULES.map((item) => (
              <button key={item.name} type="button" className={view.name === item.name ? "active" : ""} onClick={() => nav({ name: item.name })}>
                <Icon name={item.icon} />
                {item.label}
              </button>
            ))}
            <div className="nav-foot">
              <button type="button" className={view.name === "settings" ? "active" : ""} onClick={() => nav({ name: "settings" })}>
                <Icon name="settings" />
                Configuración
              </button>
              {library.access === "open" && (
                <button type="button" onClick={signOut}>
                  <Icon name="exit" />
                  Salir
                </button>
              )}
            </div>
          </aside>
          <main>
            {!library.ready && <p>Abriendo la biblioteca…</p>}
            {library.error && <p className="warning">{library.error}</p>}
            {library.ready && view.name === "adventurers" && (
              <AdventurersScreen selectedId={adventurerId} jump={adventurerJump} onSelected={setAdventurerId} />
            )}
            {library.ready && view.name === "library" && (
              <LibraryScreen
                folderId={libraryFolder}
                onFolderChange={setLibraryFolder}
                onOpen={openEditor}
                onCreate={() => setPicking(true)}
                initialFocus={libraryFocus}
              />
            )}
            {library.ready && view.name === "editor" && (
              <EditorScreen
                cardId={view.cardId}
                initialFolderId={view.folderId}
                typeId={view.typeId}
                onClose={goLibrary}
                onOpenCard={openEditor}
              />
            )}
            {library.ready && view.name === "templates" && <TemplatesScreen onShowUsage={(typeId) => showInLibrary({ typeId })} />}
            {library.ready && view.name === "domains" && (
              <DomainsScreen onShowUsage={(domainId) => showInLibrary({ domainId })} onOpenCard={(id) => requestLeave(() => openEditor(id))} />
            )}
            {library.ready && view.name === "classes" && (
              <ClassesScreen onShowUsage={(classId) => showInLibrary({ classId })} onOpenCard={(id) => requestLeave(() => openEditor(id))} />
            )}
            {library.ready && view.name === "tiers" && (
              <TiersScreen onShowUsage={(tierId) => showInLibrary({ tierId })} onOpenCard={(id) => requestLeave(() => openEditor(id))} />
            )}
            {library.ready && view.name === "settings" && <SettingsScreen />}
          </main>
        </div>
        <NewCardDialog open={picking} onClose={() => setPicking(false)} onChoose={createCard} />
        <CommandPalette open={palette} commands={commands} onClose={() => setPalette(false)} />
        <Dialog open={pending !== null} title="Cambios sin guardar" onClose={() => setPending(null)}>
          <p>Hay cambios sin guardar en esta pantalla.</p>
          <div className="dialog-actions">
            <Button variant="ghost" onClick={() => setPending(null)}>Cancelar</Button>
            <Button variant="secondary" onClick={() => { const go = pending; setPending(null); go?.(); }}>Descartar</Button>
            <Button
              variant="primary"
              onClick={() => {
                void guardRef.current?.save().then((ok) => {
                  if (!ok) {
                    setPending(null);
                    return;
                  }
                  const go = pending;
                  setPending(null);
                  go?.();
                }).catch((error: unknown) => {
                  if (!(error instanceof LibraryConflict)) toast.show(error instanceof Error ? error.message : "No se pudo guardar");
                  setPending(null);
                });
              }}
            >
              Guardar y salir
            </Button>
          </div>
        </Dialog>
        <Dialog open={library.conflict} title="La biblioteca ha cambiado" onClose={() => library.dismissConflict()}>
          <p>Alguien ha guardado este elemento mientras lo editabas. Recarga para ver la biblioteca actual. Lo que aún no habías guardado sigue en este navegador.</p>
          <div className="dialog-actions">
            <Button variant="ghost" onClick={() => library.dismissConflict()}>Cerrar</Button>
            <Button variant="primary" onClick={() => void library.reload()}>Recargar</Button>
          </div>
        </Dialog>
      </GuardProvider>
    </DomainTintContext.Provider>
  );
}
