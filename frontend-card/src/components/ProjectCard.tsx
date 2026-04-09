import { useNavigate } from "react-router-dom";
import { MapPin, BedDouble, Bath, Maximize2, Building2, Sparkles } from "lucide-react";
import type { ProjectItem } from "@/utils/types";

export default function ProjectCard({
  id, name, developer, district, type, status, priceFrom, bedrooms, bathrooms,
  areaFrom, areaTo, imageUrl, selling_pitch, tags, isNew,
}: ProjectItem) {
  const navigate = useNavigate();

  const formattedPrice = new Intl.NumberFormat("es-PE", {
    style: "currency", currency: "PEN", maximumFractionDigits: 0,
  }).format(priceFrom);

  const statusColors: Record<string, string> = {
    "En planta": "bg-blue-500",
    "En construcción": "bg-amber-500",
    "Entrega inmediata": "bg-emerald-500",
  };

  return (
    <div className="flex flex-col w-full max-w-[320px] min-h-[440px] border border-gray-200 rounded-2xl overflow-hidden bg-white hover:shadow-xl transition-all hover:-translate-y-1">
      {/* Image */}
      <div className="relative h-[180px] bg-gray-100">
        <img src={imageUrl} alt={name} className="w-full h-full object-cover" onError={(e) => {
          (e.target as HTMLImageElement).src = "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=400&h=200&fit=crop";
        }} />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <span className={`px-2.5 py-0.5 text-white text-xs font-semibold rounded-lg ${statusColors[status] ?? "bg-gray-500"}`}>
            {status}
          </span>
          {isNew && (
            <span className="px-2.5 py-0.5 bg-violet-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1">
              <Sparkles size={10} /> Nuevo
            </span>
          )}
        </div>
        <div className="absolute bottom-3 left-3">
          <span className="px-2.5 py-1 bg-black/60 backdrop-blur-sm text-white text-xs font-medium rounded-lg">
            {type}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col gap-3 p-4 flex-1">
        <div>
          <h3 className="text-gray-900 font-inter text-lg font-semibold leading-tight">{name}</h3>
          <p className="text-gray-500 text-sm font-inter mt-0.5">{developer}</p>
        </div>

        <div className="flex items-center gap-1.5 text-gray-600">
          <MapPin size={14} className="text-theme-primary flex-shrink-0" />
          <span className="text-sm font-inter">{district}</span>
        </div>

        <p className="text-gray-500 text-sm font-inter italic leading-snug">{selling_pitch}</p>

        {/* Stats */}
        <div className="flex flex-wrap gap-3 text-sm text-gray-700">
          <div className="flex items-center gap-1.5">
            <BedDouble size={14} className="text-theme-primary" />
            <span className="font-inter">{bedrooms.join("-")} dorm.</span>
          </div>
          {bathrooms.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Bath size={14} className="text-theme-primary" />
              <span className="font-inter">{bathrooms.join("-")} baños</span>
            </div>
          )}
          <div className="flex items-center gap-1.5">
            <Maximize2 size={14} className="text-theme-primary" />
            <span className="font-inter">{areaFrom}{areaTo ? `-${areaTo}` : "+"} m²</span>
          </div>
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.slice(0, 3).map((tag, i) => (
              <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-inter">{tag}</span>
            ))}
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
          <div className="flex flex-col">
            <span className="text-gray-500 text-xs font-inter">Desde</span>
            <span className="text-gray-900 text-lg font-semibold font-inter leading-tight">{formattedPrice}</span>
          </div>
          <button
            onClick={() => navigate(`/proyecto/${id}`)}
            className="px-4 py-2 bg-theme-primary text-white font-inter text-sm font-medium rounded-full hover:bg-opacity-90 transition-all cursor-pointer"
          >
            Ver proyecto
          </button>
        </div>
      </div>
    </div>
  );
}
