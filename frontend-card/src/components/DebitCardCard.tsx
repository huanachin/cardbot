import type { DebitCard } from "@/utils/types";
import { useNavigate } from "react-router-dom";
import { CheckCircle } from "lucide-react";

export default function DebitCardCard({
  id,
  imageUrl,
  name,
  type,
  network,
  annualFee,
  benefits,
  tags,
  isNew,
  recommendedFor,
}: DebitCard) {
  const navigate = useNavigate();

  const typeColors: Record<string, string> = {
    Clásica: "bg-theme-cyan",
    Plus: "bg-theme-primary",
    Gold: "bg-theme-gold",
    Internacional: "bg-theme-green",
    Joven: "bg-purple-500",
    Platinum: "bg-slate-700",
    Empresarial: "bg-indigo-600",
    Digital: "bg-sky-500",
    Cashback: "bg-emerald-600",
    Premium: "bg-rose-600",
  };

  const feeLabel =
    annualFee === 0
      ? "Sin costo"
      : new Intl.NumberFormat("es-PE", {
          style: "currency",
          currency: "PEN",
          maximumFractionDigits: 0,
        }).format(annualFee) + "/año";

  return (
    <div className="flex flex-col w-full max-w-[273px] min-h-[460px] border-2 border-black/20 rounded-[20px] overflow-hidden bg-white hover:shadow-lg transition-shadow">
      <div className="relative h-[180px] overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200">
        <img
          src={imageUrl}
          alt={name}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute top-2 left-3 flex gap-1 flex-wrap">
          {isNew && (
            <span className="inline-flex items-center px-2 py-0.5 bg-red-500 text-white text-xs font-medium rounded-full">
              Nuevo
            </span>
          )}
          {tags
            ?.filter((t) => t !== "Nuevo")
            .map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center px-2 py-0.5 bg-theme-secondary/90 text-white text-xs font-medium rounded-full"
              >
                {tag}
              </span>
            ))}
        </div>
        <div className="absolute bottom-2 left-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-0.5 text-white text-sm font-medium rounded-lg ${typeColors[type] ?? "bg-gray-500"}`}
          >
            {type}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-4 flex-1">
        <div className="flex flex-col gap-1">
          <h3 className="text-theme-primary font-inter text-xl font-medium leading-tight">
            {name}
          </h3>
          <p className="text-gray-500 font-inter text-sm">
            {network} · {recommendedFor}
          </p>
        </div>

        <div className="flex flex-col gap-1.5 text-gray-900 font-inter text-sm flex-1">
          {benefits.slice(0, 3).map((b, i) => (
            <div key={i} className="flex items-start gap-2">
              <CheckCircle className="max-w-4 min-w-4 mt-0.5 text-theme-primary flex-shrink-0" />
              <span className="leading-snug">{b}</span>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100 mt-auto">
          <div className="flex flex-col">
            <span className="text-gray-500 text-xs font-inter">Membresía</span>
            <span
              className={`text-xl font-medium font-inter leading-tight ${annualFee === 0 ? "text-theme-green" : "text-gray-900"}`}
            >
              {feeLabel}
            </span>
          </div>
          <button
            onClick={() => navigate(`/tarjeta/${id}`)}
            className="px-4 py-2 bg-theme-primary text-white font-inter text-sm font-medium rounded-full hover:bg-opacity-90 transition-all whitespace-nowrap cursor-pointer"
          >
            Ver detalles
          </button>
        </div>
      </div>
    </div>
  );
}
