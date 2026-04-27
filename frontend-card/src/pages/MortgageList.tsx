import { ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import MortgageCard from "../components/MortgageCard";
import type { MortgageFilters, MortgageItem } from "../utils/types";

interface MortgageListProps {
  filteredMortgages: MortgageItem[];
  filters: MortgageFilters;
  setFilters: React.Dispatch<React.SetStateAction<MortgageFilters>>;
  allTypes: string[];
  voiceSearchResults?: MortgageItem[] | null;
  isVoiceActive?: boolean;
}

const MortgageList: React.FC<MortgageListProps> = ({
  filteredMortgages, filters, setFilters, allTypes,
  voiceSearchResults,
}) => {
  const displayedMortgages = voiceSearchResults ?? filteredMortgages;
  const [showFilters, setShowFilters] = useState(false);
  const [tempFilters, setTempFilters] = useState<MortgageFilters>(filters);

  const applyFilters = () => { setFilters(tempFilters); setShowFilters(false); };
  const clearAllFilters = () => { setTempFilters({}); setFilters({}); };

  const activeFiltersCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== "",
  ).length;

  const removeFilter = (key: keyof MortgageFilters) => {
    const next = { ...filters }; delete next[key];
    setFilters(next); setTempFilters(next);
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
            <Link to="/" className="text-gray-500 hover:text-gray-900 font-inter">Inicio</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-900 font-inter">Créditos Hipotecarios</span>
          </div>

          <div className="flex flex-col gap-6">
            <h1 className="text-5xl lg:text-[56px] font-inter leading-tight tracking-[-1.68px]">
              Créditos{" "}
              <span className="bg-gradient-to-b from-theme-primary via-theme-secondary to-theme-primary bg-clip-text text-transparent">
                hipotecarios
              </span>
            </h1>
            <p className="text-xl lg:text-[21px] font-inter text-gray-900 leading-relaxed max-w-2xl">
              Compra, renueva o construye tu vivienda propia.
              Encuentra el crédito ideal con las mejores tasas y plazos flexibles.
            </p>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3.5 relative">
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-[#0168FF] text-[#005B96] rounded-full text-base font-medium font-inter hover:bg-gray-50 transition-all cursor-pointer"
              >
                <SlidersHorizontal className="w-5 h-5" /> Filtros
                {activeFiltersCount > 0 && (
                  <span className="ml-1 bg-theme-primary text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {activeFiltersCount}
                  </span>
                )}
              </button>
              {activeFiltersCount > 0 && (
                <button onClick={clearAllFilters} className="inline-flex items-center gap-1 px-3 py-1 text-gray-700 text-sm font-inter hover:bg-gray-100 rounded-full">
                  Limpiar todo <X className="w-4 h-4" />
                </button>
              )}

              {showFilters && (
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-200 rounded-2xl shadow-lg p-6 w-full max-w-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-inter font-medium text-lg">Filtrar créditos</h3>
                    <button onClick={() => setShowFilters(false)} className="p-1 hover:bg-gray-100 rounded-full"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Tipo</label>
                      <select value={tempFilters.type || ""} onChange={(e) => setTempFilters((p) => ({ ...p, type: e.target.value || undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Todos</option>
                        {allTypes.map((t) => <option key={t} value={t}>{t}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Tasa máxima TEA</label>
                      <select value={tempFilters.maxRate ?? ""} onChange={(e) => setTempFilters((p) => ({ ...p, maxRate: e.target.value ? parseFloat(e.target.value) : undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Sin límite</option>
                        <option value="7">Hasta 7%</option>
                        <option value="8">Hasta 8%</option>
                        <option value="10">Hasta 10%</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Moneda</label>
                      <select value={tempFilters.currency || ""} onChange={(e) => setTempFilters((p) => ({ ...p, currency: e.target.value || undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Todas</option>
                        <option value="PEN">Soles (PEN)</option>
                        <option value="USD">Dólares (USD)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-2 pt-4 mt-4 border-t border-gray-200">
                    <button onClick={clearAllFilters} className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-full font-inter text-sm hover:bg-gray-50">Limpiar filtros</button>
                    <button onClick={applyFilters} className="flex-1 px-4 py-2 bg-theme-primary text-white rounded-full font-inter text-sm hover:bg-opacity-90">Aplicar filtros</button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filters.type && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.type} <button onClick={() => removeFilter("type")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.maxRate !== undefined && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Hasta {filters.maxRate}% TEA <button onClick={() => removeFilter("maxRate")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.currency && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.currency} <button onClick={() => removeFilter("currency")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm italic font-inter text-gray-900">
            Mostrando {displayedMortgages.length} crédito{displayedMortgages.length !== 1 ? "s" : ""}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pb-8">
            {displayedMortgages.map((m) => <MortgageCard key={m.id} {...m} />)}
          </div>

          {displayedMortgages.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg font-inter">No se encontraron créditos con esos filtros.</p>
              <button onClick={clearAllFilters} className="mt-4 px-6 py-2 bg-theme-primary text-white rounded-full font-inter text-sm hover:bg-opacity-90">
                Ver todos los créditos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default MortgageList;
