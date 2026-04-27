import { ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import DebitCardCard from "../components/DebitCardCard";
import type { CardFilters, DebitCard } from "../utils/types";

interface CardListProps {
  filteredCards: DebitCard[];
  filters: CardFilters;
  setFilters: React.Dispatch<React.SetStateAction<CardFilters>>;
  allTypes: DebitCard["type"][];
  allNetworks: DebitCard["network"][];
  voiceSearchResults?: DebitCard[] | null;
  isVoiceActive?: boolean;
}

const CardList: React.FC<CardListProps> = ({
  filteredCards,
  filters,
  setFilters,
  allTypes,
  allNetworks,
  voiceSearchResults,
  isVoiceActive,
}) => {
  const displayedCards = voiceSearchResults ?? filteredCards;
  const [showFilters, setShowFilters] = useState(false);
  const [tempFilters, setTempFilters] = useState<CardFilters>(filters);

  const handleTempFilterChange = <K extends keyof CardFilters>(
    key: K,
    value: CardFilters[K] | "",
  ) => {
    setTempFilters((prev) => ({
      ...prev,
      [key]: value === "" ? undefined : value,
    }));
  };

  const applyFilters = () => {
    setFilters(tempFilters);
    setShowFilters(false);
  };

  const clearAllFilters = () => {
    setTempFilters({});
    setFilters({});
  };

  const activeFiltersCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== "",
  ).length;

  const removeFilter = (key: keyof CardFilters) => {
    const newFilters = { ...filters };
    delete newFilters[key];
    setFilters(newFilters);
    setTempFilters(newFilters);
  };

  const currencyOptions: DebitCard["currency"][] = ["PEN", "USD", "PEN/USD"];

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
            <Link
              to="/"
              className="text-gray-500 hover:text-gray-900 font-inter"
            >
              Inicio
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-900 font-inter">Tarjetas</span>
          </div>

          <div className="flex flex-col gap-6">
            <h1 className="text-5xl lg:text-[56px] font-inter leading-tight tracking-[-1.68px]">
              Encuentra tu tarjeta{" "}
              <span className="bg-gradient-to-b from-theme-primary via-theme-secondary to-theme-primary bg-clip-text text-transparent">
                ideal
              </span>
            </h1>

            <p className="text-xl lg:text-[21px] font-inter text-gray-900 leading-relaxed max-w-2xl">
              Explora nuestras tarjetas de débito y crédito. Elige la que mejor
              se adapte a tu estilo de vida, sin sorpresas y con todos los
              beneficios que mereces.
            </p>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-2 px-2 py-1 border border-gray-500/50 rounded-full text-sm font-inter">
                <Shield className="w-4 h-4" />
                Emisión gratuita
              </div>
              <div className="inline-flex items-center gap-2 px-2 py-1 border border-gray-500/50 rounded-full text-sm font-inter">
                <Shield className="w-4 h-4" />
                Activación inmediata
              </div>
              <div className="inline-flex items-center gap-2 px-2 py-1 border border-gray-500/50 rounded-full text-sm font-inter">
                <Shield className="w-4 h-4" />
                Soporte 24/7
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3.5 relative">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#0168FF] text-[#005B96] rounded-full text-base font-medium font-inter hover:bg-gray-50 transition-all cursor-pointer"
              >
                <SlidersHorizontal className="w-5 h-5" />
                Filtros
                {activeFiltersCount > 0 && (
                  <span className="ml-1 bg-theme-primary text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>

              {activeFiltersCount > 0 && (
                <button
                  onClick={clearAllFilters}
                  className="inline-flex items-center gap-1 px-3 py-1 text-gray-700 text-sm font-inter hover:bg-gray-100 rounded-full transition-all"
                >
                  Limpiar todo
                  <X className="w-4 h-4" />
                </button>
              )}

              {showFilters && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-200 rounded-2xl shadow-lg p-6 w-full max-w-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-inter font-medium text-lg">
                      Filtrar tarjetas
                    </h3>
                    <button
                      onClick={() => setShowFilters(false)}
                      className="p-1 hover:bg-gray-100 rounded-full transition-all"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">
                        Categoría
                      </label>
                      <select
                        value={tempFilters.cardCategory || ""}
                        onChange={(e) =>
                          handleTempFilterChange(
                            "cardCategory",
                            e.target.value,
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2"
                      >
                        <option value="">Todas</option>
                        <option value="debito">Débito</option>
                        <option value="credito">Crédito</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">
                        Tipo de tarjeta
                      </label>
                      <select
                        value={tempFilters.type || ""}
                        onChange={(e) =>
                          handleTempFilterChange(
                            "type",
                            e.target.value as DebitCard["type"],
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2"
                      >
                        <option value="">Todos los tipos</option>
                        {allTypes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">
                        Red de pago
                      </label>
                      <select
                        value={tempFilters.network || ""}
                        onChange={(e) =>
                          handleTempFilterChange(
                            "network",
                            e.target.value as DebitCard["network"],
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2"
                      >
                        <option value="">Todas las redes</option>
                        {allNetworks.map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">
                        Moneda
                      </label>
                      <select
                        value={tempFilters.currency || ""}
                        onChange={(e) =>
                          handleTempFilterChange(
                            "currency",
                            e.target.value as DebitCard["currency"],
                          )
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2"
                      >
                        <option value="">Todas las monedas</option>
                        {currencyOptions.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mt-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tempFilters.maxFee === 0}
                        onChange={(e) =>
                          setTempFilters((prev) => ({
                            ...prev,
                            maxFee: e.target.checked ? 0 : undefined,
                          }))
                        }
                        className="w-4 h-4 text-theme-primary rounded"
                      />
                      <span className="text-sm font-inter font-medium text-gray-700">
                        Solo tarjetas sin costo de membresía
                      </span>
                    </label>
                  </div>

                  <div className="flex gap-2 pt-4 mt-4 border-t border-gray-200">
                    <button
                      onClick={clearAllFilters}
                      className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-full font-inter text-sm hover:bg-gray-50 transition-all"
                    >
                      Limpiar filtros
                    </button>
                    <button
                      onClick={applyFilters}
                      className="flex-1 px-4 py-2 bg-theme-primary text-white rounded-full font-inter text-sm hover:bg-opacity-90 transition-all"
                    >
                      Aplicar filtros
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filters.cardCategory && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Categoría: {filters.cardCategory === "credito" ? "Crédito" : "Débito"}
                  <button
                    onClick={() => removeFilter("cardCategory")}
                    className="p-1 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {filters.type && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Tipo: {filters.type}
                  <button
                    onClick={() => removeFilter("type")}
                    className="p-1 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {filters.network && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Red: {filters.network}
                  <button
                    onClick={() => removeFilter("network")}
                    className="p-1 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {filters.currency && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Moneda: {filters.currency}
                  <button
                    onClick={() => removeFilter("currency")}
                    className="p-1 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {filters.maxFee === 0 && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Sin costo de membresía
                  <button
                    onClick={() => removeFilter("maxFee")}
                    className="p-1 hover:bg-white/10 rounded-full transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {isVoiceActive && voiceSearchResults !== null && (
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-theme-secondary/10 text-theme-secondary text-sm font-inter rounded-full">
              Mostrando resultados de búsqueda por voz
            </div>
          )}

          <p className="text-sm italic font-inter text-gray-900">
            Mostrando {displayedCards.length}{" "}
            {displayedCards.length === 1 ? "tarjeta" : "tarjetas"}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-5 pb-8">
            {displayedCards.map((card) => (
              <DebitCardCard key={card.id} {...card} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

function Shield({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10.3663 2.53329C10.633 2.25996 10.633 1.81329 10.3663 1.53996C10.0997 1.26663 9.66634 1.26663 9.39968 1.53996L1.87301 9.25996C1.60634 9.53329 1.60634 9.97996 1.87301 10.2533C2.13967 10.5266 2.57301 10.5266 2.83967 10.2533L10.3663 2.53329ZM5.91967 1.88663C6.18634 2.15996 6.18634 2.60663 5.91967 2.87996L2.49967 6.38663C2.23301 6.65996 1.79967 6.65996 1.53301 6.38663C1.26634 6.11329 1.26634 5.66663 1.53301 5.39329L4.95301 1.88663C5.21967 1.61329 5.65301 1.61329 5.91967 1.88663ZM14.4663 9.95996C14.733 10.2333 14.733 10.68 14.4663 10.9533L11.0463 14.46C10.7797 14.7333 10.3463 14.7333 10.0797 14.46C9.81301 14.1866 9.81301 13.74 10.0797 13.4666L13.4997 9.95996C13.7663 9.68663 14.1997 9.68663 14.4663 9.95996ZM14.4663 5.74663C14.733 6.01996 14.733 6.46663 14.4663 6.73996L6.94634 14.46C6.67967 14.7333 6.24634 14.7333 5.97967 14.46C5.71301 14.1866 5.71301 13.74 5.97967 13.4666L13.4997 5.74663C13.7663 5.47329 14.1997 5.47329 14.4663 5.74663ZM13.7797 3.23329C14.0463 2.95996 14.0463 2.51329 13.7797 2.23996C13.513 1.96663 13.0797 1.96663 12.813 2.23996L2.53967 12.8C2.27301 13.0733 2.27301 13.52 2.53967 13.7933C2.80634 14.0666 3.23967 14.0666 3.50634 13.7933L13.7797 3.23329Z"
        fill="#121212"
      />
    </svg>
  );
}

export default CardList;
