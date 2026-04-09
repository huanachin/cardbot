import { Loader2, Sparkles, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  ColorSelector,
  DEFAULT_CARD_COLOR_OPTIONS,
} from "./ColorSelector";

export type CustomizationPreset = {
  id: string;
  title: string;
  description: string;
  prompt: string;
};

const customizationPresets: CustomizationPreset[] = [
  {
    id: "card-color-change",
    title: "Cambio de color",
    description: "Personaliza el color de fondo de la tarjeta.",
    prompt: "",
  },
  {
    id: "holographic",
    title: "Efecto holográfico",
    description: "Aplica un acabado holográfico iridiscente sobre la tarjeta.",
    prompt:
      "Mantener el diseño y texto de la tarjeta. Agregar un acabado holográfico iridiscente que refleje colores arcoíris sutiles sobre la superficie, con aspecto premium y realista.",
  },
  {
    id: "dark-premium",
    title: "Diseño dark premium",
    description: "Transforma la tarjeta con un estilo oscuro y elegante.",
    prompt:
      "Mantener el texto y logo de la tarjeta. Cambiar el fondo a negro profundo con detalles sutiles en dorado o plateado, acabado premium tipo tarjeta de lujo.",
  },
  {
    id: "geometric-pattern",
    title: "Patrón geométrico",
    description: "Añade un patrón geométrico moderno al fondo.",
    prompt:
      "Mantener el texto y logo de la tarjeta. Añadir un patrón geométrico moderno y sutil en el fondo, con líneas o formas repetidas en tono ligeramente más oscuro o más claro que el fondo actual.",
  },
  {
    id: "gradient-glow",
    title: "Gradiente luminoso",
    description: "Aplica un degradado vibrante con efecto glow.",
    prompt:
      "Mantener el texto y logo de la tarjeta. Reemplazar el fondo por un degradado vibrante de azul a cyan con un efecto glow sutil, estilo fintech moderno.",
  },
  {
    id: "carbon-fiber",
    title: "Fibra de carbono",
    description: "Dale un acabado en fibra de carbono a la tarjeta.",
    prompt:
      "Mantener el texto y logo de la tarjeta. Reemplazar el fondo por una textura de fibra de carbono realista, de color negro con reflejos sutiles, aspecto tecnológico premium.",
  },
  {
    id: "add-logo",
    title: "Añadir logo personalizado",
    description: "Agrega un logo o símbolo al diseño de la tarjeta.",
    prompt:
      "Mantener el diseño base de la tarjeta. Añadir un logo o emblema elegante en la esquina superior izquierda, integrado de forma armoniosa con el diseño existente.",
  },
  {
    id: "custom-prompt",
    title: "Prompt personalizado",
    description: "Escribe una instrucción libre para personalizar la tarjeta.",
    prompt: "",
  },
];

type CardCustomizationModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onApply?: (preset: CustomizationPreset) => Promise<void> | void;
  isApplying?: boolean;
  applyError?: string | null;
};

export function CardCustomizationModal({
  isOpen,
  onClose,
  onApply,
  isApplying = false,
  applyError = null,
}: CardCustomizationModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [selectedColorId, setSelectedColorId] = useState<string>(DEFAULT_CARD_COLOR_OPTIONS[0].id);
  const [customPrompt, setCustomPrompt] = useState<string>("");

  useEffect(() => {
    if (isOpen) return;

    setSelectedPresetId(null);
    setSelectedColorId(DEFAULT_CARD_COLOR_OPTIONS[0].id);
    setCustomPrompt("");
  }, [isOpen]);

  const selectedPreset = useMemo(
    () => customizationPresets.find((preset) => preset.id === selectedPresetId) ?? null,
    [selectedPresetId],
  );
  const selectedColor = useMemo(
    () =>
      DEFAULT_CARD_COLOR_OPTIONS.find((color) => color.id === selectedColorId) ??
      DEFAULT_CARD_COLOR_OPTIONS[0],
    [selectedColorId],
  );
  const isColorPresetSelected = selectedPreset?.id === "card-color-change";
  const isCustomPromptPresetSelected = selectedPreset?.id === "custom-prompt";
  const normalizedCustomPrompt = customPrompt.trim();

  const resolvedPrompt = useMemo(() => {
    if (!selectedPreset) return null;
    if (isCustomPromptPresetSelected) return normalizedCustomPrompt || null;
    if (isColorPresetSelected) {
      return `Mantener el texto, logo y demás elementos de la tarjeta. Cambiar solo el color de fondo de la tarjeta a ${selectedColor.promptColor}, con acabado liso y uniforme.`;
    }
    return selectedPreset.prompt;
  }, [
    selectedPreset,
    isColorPresetSelected,
    isCustomPromptPresetSelected,
    normalizedCustomPrompt,
    selectedColor.promptColor,
  ]);

  const handleApply = async () => {
    if (!selectedPreset || !resolvedPrompt) return;

    await onApply?.({
      ...selectedPreset,
      prompt: resolvedPrompt,
    });
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 animate-fadeIn"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl animate-fadeIn"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="sticky top-0 bg-white border-b border-black/10 px-6 py-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-2xl font-medium text-black flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-theme-primary" />
              Personalizar tarjeta
            </h3>
            <p className="text-sm text-black/65 mt-1">
              Elige una opción para editar el diseño de la tarjeta con IA.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isApplying}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full border border-black/15 hover:bg-black/5 transition-colors cursor-pointer"
            aria-label="Cerrar modal de personalización"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customizationPresets.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => setSelectedPresetId(preset.id)}
                  disabled={isApplying}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "border-theme-primary bg-theme-primary/5 shadow-sm"
                      : "border-black/15 hover:border-theme-primary/50 hover:bg-theme-primary/3"
                  } disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <h4 className="text-base font-medium text-black">{preset.title}</h4>
                    <Sparkles className="w-4 h-4 text-theme-primary flex-shrink-0 mt-0.5" />
                  </div>
                  <p className="text-sm text-black/65 mt-2">{preset.description}</p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 p-4 rounded-xl border border-black/10 bg-black/[0.02]">
            <p className="text-sm font-medium text-black">Prompt de referencia</p>
            <p className="text-sm text-black/70 mt-1">
              {resolvedPrompt ??
                "Selecciona una opción para ver el prompt que enviaremos al modelo."}
            </p>
          </div>

          {isColorPresetSelected && (
            <ColorSelector
              options={DEFAULT_CARD_COLOR_OPTIONS}
              selectedId={selectedColorId}
              onSelect={setSelectedColorId}
              disabled={isApplying}
            />
          )}

          {isCustomPromptPresetSelected && (
            <div className="mt-4 p-4 rounded-xl border border-black/10 bg-white">
              <label htmlFor="custom-card-prompt" className="text-sm font-medium text-black mb-2 block">
                Escribe tu prompt personalizado
              </label>
              <textarea
                id="custom-card-prompt"
                value={customPrompt}
                onChange={(event) => setCustomPrompt(event.target.value)}
                disabled={isApplying}
                placeholder="Ejemplo: Añadir un fondo con diseño de ondas oceánicas en tonos azules y turquesa."
                rows={4}
                className="w-full rounded-lg border border-black/20 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-theme-primary/40"
              />
              <p className="mt-2 text-xs text-black/55">
                Describe cambios concretos y realistas para obtener mejores resultados.
              </p>
            </div>
          )}

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isApplying}
              className="px-4 py-2 rounded-full border border-black/20 text-black hover:bg-black/5 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                void handleApply();
              }}
              disabled={!selectedPreset || !resolvedPrompt || isApplying}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-theme-primary text-white disabled:opacity-50 disabled:cursor-not-allowed hover:bg-theme-primary/90 transition-colors cursor-pointer"
            >
              {isApplying ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {isApplying ? "Aplicando..." : "Aplicar"}
            </button>
          </div>
          {applyError && (
            <p className="mt-3 text-sm text-red-600">{applyError}</p>
          )}
        </div>
      </div>
    </div>
  );
}
