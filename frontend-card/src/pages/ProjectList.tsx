import { ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import ProjectCard from "../components/ProjectCard";
import type { ProjectFilters, ProjectItem } from "../utils/types";

interface ProjectListProps {
  filteredProjects: ProjectItem[];
  filters: ProjectFilters;
  setFilters: React.Dispatch<React.SetStateAction<ProjectFilters>>;
  allDistricts: string[];
  allStatuses: string[];
  voiceSearchResults?: ProjectItem[] | null;
  isVoiceActive?: boolean;
}

const ProjectList: React.FC<ProjectListProps> = ({
  filteredProjects, filters, setFilters, allDistricts, allStatuses,
  voiceSearchResults, isVoiceActive,
}) => {
  const displayedProjects = voiceSearchResults ?? filteredProjects;
  const [showFilters, setShowFilters] = useState(false);
  const [tempFilters, setTempFilters] = useState<ProjectFilters>(filters);

  const applyFilters = () => { setFilters(tempFilters); setShowFilters(false); };
  const clearAllFilters = () => { setTempFilters({}); setFilters({}); };

  const activeFiltersCount = Object.values(filters).filter(
    (v) => v !== undefined && v !== "",
  ).length;

  const removeFilter = (key: keyof ProjectFilters) => {
    const next = { ...filters }; delete next[key];
    setFilters(next); setTempFilters(next);
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col gap-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
            <Link to="/" className="text-gray-500 hover:text-gray-900 font-inter">Inicio</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-900 font-inter">Proyectos Inmobiliarios</span>
          </div>

          {/* Hero */}
          <div className="flex flex-col gap-6">
            <h1 className="text-5xl lg:text-[56px] font-inter leading-tight tracking-[-1.68px]">
              Encuentra tu{" "}
              <span className="bg-gradient-to-b from-theme-primary via-theme-secondary to-theme-primary bg-clip-text text-transparent">
                hogar ideal
              </span>
            </h1>
            <p className="text-xl lg:text-[21px] font-inter text-gray-900 leading-relaxed max-w-2xl">
              Explora los mejores proyectos inmobiliarios en Lima.
              Departamentos y casas con financiamiento directo.
            </p>
          </div>

          {/* Filters */}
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
                <div className="absolute top-full left-0 mt-2 z-10 bg-white border border-gray-200 rounded-2xl shadow-lg p-6 w-full max-w-3xl">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-inter font-medium text-lg">Filtrar proyectos</h3>
                    <button onClick={() => setShowFilters(false)} className="p-1 hover:bg-gray-100 rounded-full"><X className="w-5 h-5" /></button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Distrito</label>
                      <select value={tempFilters.district || ""} onChange={(e) => setTempFilters((p) => ({ ...p, district: e.target.value || undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Todos</option>
                        {allDistricts.map((d) => <option key={d} value={d}>{d}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Tipo</label>
                      <select value={tempFilters.type || ""} onChange={(e) => setTempFilters((p) => ({ ...p, type: e.target.value || undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Todos</option>
                        <option value="Departamento">Departamento</option>
                        <option value="Casa">Casa</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Estado</label>
                      <select value={tempFilters.status || ""} onChange={(e) => setTempFilters((p) => ({ ...p, status: e.target.value || undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Todos</option>
                        {allStatuses.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Precio máximo (S/)</label>
                      <select value={tempFilters.maxPrice ?? ""} onChange={(e) => setTempFilters((p) => ({ ...p, maxPrice: e.target.value ? parseInt(e.target.value) : undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Sin límite</option>
                        <option value="200000">Hasta S/ 200,000</option>
                        <option value="300000">Hasta S/ 300,000</option>
                        <option value="500000">Hasta S/ 500,000</option>
                        <option value="800000">Hasta S/ 800,000</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Dormitorios mínimo</label>
                      <select value={tempFilters.minBedrooms ?? ""} onChange={(e) => setTempFilters((p) => ({ ...p, minBedrooms: e.target.value ? parseInt(e.target.value) : undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Cualquiera</option>
                        <option value="1">1+</option>
                        <option value="2">2+</option>
                        <option value="3">3+</option>
                        <option value="4">4+</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Baños mínimo</label>
                      <select value={tempFilters.minBathrooms ?? ""} onChange={(e) => setTempFilters((p) => ({ ...p, minBathrooms: e.target.value ? parseInt(e.target.value) : undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Cualquiera</option>
                        <option value="1">1+</option>
                        <option value="2">2+</option>
                        <option value="3">3+</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-inter font-medium text-gray-700 mb-2">Área mínima (m²)</label>
                      <select value={tempFilters.minArea ?? ""} onChange={(e) => setTempFilters((p) => ({ ...p, minArea: e.target.value ? parseInt(e.target.value) : undefined }))}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg font-inter text-sm focus:outline-none focus:ring-2">
                        <option value="">Sin mínimo</option>
                        <option value="30">Desde 30 m²</option>
                        <option value="50">Desde 50 m²</option>
                        <option value="80">Desde 80 m²</option>
                        <option value="100">Desde 100 m²</option>
                        <option value="150">Desde 150 m²</option>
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

            {/* Active filter badges */}
            <div className="flex flex-wrap items-center gap-2">
              {filters.district && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.district} <button onClick={() => removeFilter("district")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.type && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.type} <button onClick={() => removeFilter("type")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.status && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.status} <button onClick={() => removeFilter("status")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.maxPrice !== undefined && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Hasta S/ {filters.maxPrice.toLocaleString()} <button onClick={() => removeFilter("maxPrice")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.minBedrooms !== undefined && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.minBedrooms}+ dorm. <button onClick={() => removeFilter("minBedrooms")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.minBathrooms !== undefined && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  {filters.minBathrooms}+ baños <button onClick={() => removeFilter("minBathrooms")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
              {filters.minArea !== undefined && (
                <div className="inline-flex items-center gap-1 px-3 py-1 bg-[#212932] text-white rounded-full text-sm font-inter">
                  Desde {filters.minArea} m² <button onClick={() => removeFilter("minArea")} className="p-1 hover:bg-white/10 rounded-full"><X className="w-3 h-3" /></button>
                </div>
              )}
            </div>
          </div>

          <p className="text-sm italic font-inter text-gray-900">
            Mostrando {displayedProjects.length} proyecto{displayedProjects.length !== 1 ? "s" : ""}
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 pb-8">
            {displayedProjects.map((p) => <ProjectCard key={p.id} {...p} />)}
          </div>

          {displayedProjects.length === 0 && (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg font-inter">No se encontraron proyectos con esos filtros.</p>
              <button onClick={clearAllFilters} className="mt-4 px-6 py-2 bg-theme-primary text-white rounded-full font-inter text-sm hover:bg-opacity-90">
                Ver todos los proyectos
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ProjectList;
