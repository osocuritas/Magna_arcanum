import { useEffect, useRef, useState, type FormEvent } from "react";
import logoUrl from "../assets/magna-arcanum.png";
import { useLibrary } from "../library/LibraryContext.tsx";
import { ArcaneParticles } from "../ui/ArcaneParticles.tsx";
import { Button } from "../ui/Button.tsx";
import { riseEmbers } from "../ui/embers.ts";
import { Field } from "../ui/Field.tsx";
import { Filigree, RuneRings } from "../ui/Ornament.tsx";

export function LoginScreen() {
  const library = useLibrary();
  const [user, setUser] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(library.error);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const emblemRef = useRef<HTMLDivElement>(null);
  const castRef = useRef<HTMLDivElement>(null);
  const denyTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(denyTimer.current), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    window.clearTimeout(denyTimer.current);
    setProblem(null);
    setDenied(false);
    setBusy(true);
    riseEmbers(castRef.current);
    const result = await library.signIn(user.trim(), password);
    setBusy(false);
    setProblem(result);
    if (result) {
      setPassword("");
      setDenied(true);
      denyTimer.current = window.setTimeout(() => setDenied(false), 480);
    }
  };

  return (
    <div className="login">
      <ArcaneParticles anchor={emblemRef} />
      <div className="login-stage">
        <div className="login-emblem" ref={emblemRef}>
          <div className="login-aura" />
          <RuneRings />
          <div className="login-logo-float">
            <img className="login-logo" src={logoUrl} alt="Magna Arcanum" draggable={false} />
            <span className="login-shine" aria-hidden="true" />
          </div>
        </div>
        <h1 className="login-title">Magna Arcanum</h1>
        <p className="login-incantation">
          <span className="login-rule" aria-hidden="true" />
          Recita el conjuro
          <span className="login-rule" aria-hidden="true" />
        </p>
        <div className="login-form-slot">
          <form className={denied ? "login-form is-denied" : "login-form"} onSubmit={(event) => void submit(event)}>
            <Filigree />
            <Field label="Usuario">
              <input
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                value={user}
                onChange={(event) => setUser(event.target.value)}
              />
            </Field>
            <Field label="Contraseña">
              <input
                type="password"
                name="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            {problem && <p className="warning" role="alert">{problem}</p>}
            <div ref={castRef}>
              <Button variant="primary" type="submit" disabled={busy || !user.trim() || !password}>
                {busy ? "Entrando…" : "Entrar"}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
