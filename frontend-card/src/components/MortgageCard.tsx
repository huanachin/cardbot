import { useNavigate } from "react-router-dom";
import { Percent, Calendar, Shield, Sparkles } from "lucide-react";
import type { MortgageItem } from "@/utils/types";

const FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=800&h=400&fit=crop&auto=format";

export default function MortgageCard({
  id, name, type, rateFrom, maxTermYears, financingPct,
  maxAmount, selling_pitch, tags, isNew, imageUrl,
}: MortgageItem) {
  const navigate = useNavigate();

  const formattedMax = new Intl.NumberFormat("es-PE", {
    style: "currency", currency: "PEN", maximumFractionDigits: 0,
  }).format(maxAmount);

  const typeColors: Record<string, string> = {
    "Tradicional": "bg-blue-500",
    "MiVivienda": "bg-emerald-500",
    "Ahorro Local": "bg-amber-500",
    "Compartido": "bg-violet-500",
  };

  return (
    <div className="flex flex-col w-full max-w-[320px] min-h-[440px] border border-gray-200 rounded-2xl overflow-hidden bg-white hover:shadow-xl transition-all hover:-translate-y-1">
      <div className="relative h-[180px] bg-gray-100">
        <img
          src={imageUrl}
          alt={name}
          className="w-full h-full object-cover"
          onError={(e) => { (e.target as HTMLImageElement).src = FALLBACK_IMAGE; }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-1.5">
          <span className={`px-2.5 py-0.5 text-white text-xs font-semibold rounded-lg ${typeColors[type] ?? "bg-gray-500"}`}>
            {type}
          </span>
          {isNew && (
            <span className="px-2.5 py-0.5 bg-violet-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1">
              <Sparkles size={10} /> Nuevo
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 p-4 flex-1">
        <h3 className="text-gray-900 font-inter text-lg font-semibold leading-tight">{name}</h3>
        <p className="text-gray-500 text-sm font-inter italic leading-snug">{selling_pitch}</p>

        <div className="flex flex-wrap gap-3 text-sm text-gray-700">
          <div className="flex items-center gap-1.5">
            <Percent size={14} className="text-theme-primary" />
            <span className="font-inter">Desde {rateFrom}% TEA</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar size={14} className="text-theme-primary" />
            <span className="font-inter">Hasta {maxTermYears} años</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield size={14} className="text-theme-primary" />
            <span className="font-inter">Hasta {financingPct}%</span>
          </div>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.slice(0, 3).map((tag, i) => (
              <span key={i} className="px-2 py-0.5 bg-gray-100 text-gray-600 text-xs rounded-full font-inter">{tag}</span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-auto">
          <div className="flex flex-col">
            <span className="text-gray-500 text-xs font-inter">Hasta</span>
            <span className="text-gray-900 text-lg font-semibold font-inter leading-tight">{formattedMax}</span>
          </div>
          <button
            onClick={() => navigate(`/credito-hipotecario/${id}`)}
            className="px-4 py-2 bg-theme-primary text-white font-inter text-sm font-medium rounded-full hover:bg-opacity-90 transition-all cursor-pointer"
          >
            Ver detalle
          </button>
        </div>
      </div>
    </div>
  );
}
