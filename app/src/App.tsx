import { DraftsProvider } from "./library/DraftsContext.tsx";
import { LibraryProvider, useLibrary } from "./library/LibraryContext.tsx";
import { PieceProvider } from "./pieces/PieceStore.tsx";
import { LoginScreen } from "./screens/LoginScreen.tsx";
import { Shell } from "./screens/Shell.tsx";
import { ToastProvider } from "./ui/Toast.tsx";

function Gate() {
  const library = useLibrary();
  if (library.access === "checking") return null;
  if (library.access === "login") return <LoginScreen />;
  return <Shell />;
}

export default function App() {
  return (
    <PieceProvider>
      <LibraryProvider>
        <DraftsProvider>
          <ToastProvider>
            <Gate />
          </ToastProvider>
        </DraftsProvider>
      </LibraryProvider>
    </PieceProvider>
  );
}
