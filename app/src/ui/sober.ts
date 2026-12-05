const KEY = "ga-sober";

export function readSober(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function applySober(on: boolean): void {
  document.documentElement.dataset.sober = on ? "true" : "false";
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // La preferencia sigue valiendo durante esta sesión.
  }
}
