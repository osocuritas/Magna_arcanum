import { DraftsProvider } from "./library/DraftsContext.tsx";
import { LibraryProvider } from "./library/LibraryContext.tsx";
import { PieceProvider } from "./pieces/PieceStore.tsx";
import { Shell } from "./screens/Shell.tsx";
import { ToastProvider } from "./ui/Toast.tsx";

export default function App() {
  return (
    <PieceProvider>
      <LibraryProvider>
        <DraftsProvider>
          <ToastProvider>
            <Shell />
          </ToastProvider>
        </DraftsProvider>
      </LibraryProvider>
    </PieceProvider>
  );
}
