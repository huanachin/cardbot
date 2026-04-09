import { useState } from "react";
import { ArrowRight, CreditCard } from "lucide-react";
import { useUser } from "../context/UserContext";

export default function WelcomeScreen() {
  const { setUserName } = useUser();
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState(false);

  const handleContinue = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) {
      setError(true);
      return;
    }
    setUserName(trimmed);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-white">
      {/* Decorative background */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-40 w-[600px] h-[600px] rounded-full bg-theme-primary/5" />
        <div className="absolute -bottom-40 -left-40 w-[600px] h-[600px] rounded-full bg-theme-secondary/5" />
        <div className="absolute top-1/4 right-1/4 w-64 h-40 bg-white/80 rounded-2xl rotate-12 border border-theme-primary/10 shadow-sm" />
        <div className="absolute top-1/3 right-1/3 w-48 h-32 bg-white/60 rounded-2xl rotate-6 border border-theme-secondary/10 shadow-sm" />
      </div>

      <div className="relative w-full max-w-md mx-4">
        {/* Logo / Brand */}
        <div className="flex items-center gap-3 mb-10">
          <div className="w-12 h-12 rounded-full bg-theme-primary flex items-center justify-center">
            <CreditCard className="w-6 h-6 text-white" />
          </div>
          <span className="font-museo text-2xl font-semibold text-theme-primary tracking-tight">
            NTT Cards
          </span>
        </div>

        {/* Greeting */}
        <div className="mb-8 space-y-2">
          <h1 className="font-museo text-4xl font-semibold text-theme-dark leading-tight tracking-tight">
            Bienvenido
          </h1>
          <p className="font-inter text-gray-500 text-lg">
            Dinos tu nombre para personalizar tu experiencia
          </p>
        </div>

        {/* Input */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="user-name"
              className="block text-sm font-inter font-medium text-gray-700"
            >
              Tu nombre
            </label>
            <input
              id="user-name"
              type="text"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                if (error) setError(false);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleContinue()}
              placeholder="Ej. María García"
              autoFocus
              className={`w-full px-4 py-3.5 border-2 rounded-xl font-inter text-base transition-colors outline-none focus:border-theme-primary ${
                error
                  ? "border-red-400 focus:border-red-400"
                  : "border-gray-200 focus:border-theme-primary"
              }`}
            />
            {error && (
              <p className="text-sm text-red-500 font-inter">
                Por favor ingresa tu nombre para continuar.
              </p>
            )}
          </div>

          <button
            onClick={handleContinue}
            className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-theme-primary text-white font-inter text-base font-semibold rounded-xl hover:bg-opacity-90 transition-all cursor-pointer"
          >
            Continuar
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>

        {/* Footer note */}
        <p className="mt-8 text-xs font-inter text-gray-400 text-center">
          Tu nombre se usará para personalizar la atención del asistente virtual
        </p>
      </div>
    </div>
  );
}
