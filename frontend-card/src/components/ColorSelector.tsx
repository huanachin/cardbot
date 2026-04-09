export type ColorOption = {
  id: string;
  label: string;
  promptColor: string;
  swatchClassName: string;
};

export const DEFAULT_CARD_COLOR_OPTIONS: ColorOption[] = [
  { id: "azul-marino", label: "Azul marino", promptColor: "azul marino profundo", swatchClassName: "bg-blue-900" },
  { id: "negro-mate", label: "Negro mate", promptColor: "negro mate elegante", swatchClassName: "bg-neutral-800" },
  { id: "dorado", label: "Dorado", promptColor: "dorado metalizado premium", swatchClassName: "bg-yellow-500" },
  { id: "plateado", label: "Plateado", promptColor: "plateado metalizado", swatchClassName: "bg-gray-400" },
  { id: "verde-esmeralda", label: "Verde esmeralda", promptColor: "verde esmeralda brillante", swatchClassName: "bg-emerald-600" },
  { id: "rojo-granate", label: "Rojo granate", promptColor: "rojo granate profundo", swatchClassName: "bg-red-800" },
];

type ColorSelectorProps = {
  options: ColorOption[];
  selectedId: string;
  onSelect: (id: string) => void;
  disabled?: boolean;
};

export function ColorSelector({
  options,
  selectedId,
  onSelect,
  disabled = false,
}: ColorSelectorProps) {
  return (
    <div className="mt-4 p-4 rounded-xl border border-black/10 bg-white">
      <p className="text-sm font-medium text-black mb-3">Selecciona color de la tarjeta</p>
      <div className="flex flex-wrap gap-2">
        {options.map((color) => {
          const isSelected = color.id === selectedId;
          return (
            <button
              key={color.id}
              type="button"
              onClick={() => onSelect(color.id)}
              disabled={disabled}
              className={`inline-flex items-center gap-2 px-3 py-2 rounded-full border text-sm transition-colors ${
                isSelected
                  ? "border-theme-primary bg-theme-primary/10 text-theme-primary"
                  : "border-black/15 hover:border-theme-primary/50"
              } disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              <span
                className={`w-4 h-4 rounded-full border border-black/20 ${color.swatchClassName}`}
                aria-hidden="true"
              />
              {color.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
