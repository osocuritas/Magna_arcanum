import { Slider } from "../../ui/Slider.tsx";

interface FineTuneSectionProps {
  showSeparator: boolean;
  separatorTop: number;
  separatorMin: number;
  separatorMax: number;
  fontSize: number;
  onSeparator: (value: number) => void;
  onResetSeparator: () => void;
  onFontSize: (value: number) => void;
  onResetFont: () => void;
}

export function FineTuneSection({ showSeparator, separatorTop, separatorMin, separatorMax, fontSize, onSeparator, onResetSeparator, onFontSize, onResetFont }: FineTuneSectionProps) {
  return (
    <>
      {showSeparator && (
        <div data-field="separator">
          <Slider label="Altura del separador" min={separatorMin} max={separatorMax} value={separatorTop} onChange={onSeparator} onReset={onResetSeparator} />
        </div>
      )}
      <Slider label="Tamaño del texto" min={12} max={48} value={fontSize} onChange={onFontSize} onReset={onResetFont} />
    </>
  );
}
