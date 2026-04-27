import { ChevronRight, Percent, Calendar, Banknote, Shield, CheckCircle, FileText, ArrowRight } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useMortgages } from "../hooks/useMortgages";

export default function MortgageDetail() {
  const { id } = useParams();
  const { allMortgages, loading } = useMortgages();
  const mortgage = allMortgages.find((m) => m.id === id);

  if (loading) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-theme-primary/20 border-t-theme-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!mortgage) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-medium mb-4">Crédito no encontrado</h2>
          <Link to="/creditos-hipotecarios" className="text-theme-primary hover:underline">Ver todos los créditos</Link>
        </div>
      </div>
    );
  }

  const formattedMin = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 }).format(mortgage.minAmount);
  const formattedMax = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 }).format(mortgage.maxAmount);

  const typeColors: Record<string, string> = {
    "Tradicional": "bg-blue-100 text-blue-700",
    "MiVivienda": "bg-emerald-100 text-emerald-700",
    "Ahorro Local": "bg-amber-100 text-amber-700",
    "Compartido": "bg-violet-100 text-violet-700",
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col gap-8">
          <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
            <Link to="/" className="text-gray-500 hover:text-gray-900 font-inter">Inicio</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <Link to="/creditos-hipotecarios" className="text-gray-500 hover:text-gray-900 font-inter">Créditos Hipotecarios</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-900 font-inter">{mortgage.name}</span>
          </div>

          {/* Hero */}
          <div className="relative h-[320px] lg:h-[400px] rounded-2xl overflow-hidden bg-gray-100">
            <img
              src={mortgage.imageUrl}
              alt={mortgage.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                (e.target as HTMLImageElement).src =
                  "https://images.unsplash.com/photo-1568605114967-8130f3a36994?w=1200&h=600&fit=crop&auto=format";
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
            <div className="absolute bottom-6 left-6 right-6">
              <span className={`inline-block px-3 py-1 text-sm font-semibold rounded-lg ${typeColors[mortgage.type] ?? "bg-gray-100 text-gray-700"}`}>
                {mortgage.type}
              </span>
              <h1 className="text-3xl lg:text-4xl font-inter font-bold text-white mt-3">{mortgage.name}</h1>
              <p className="text-lg text-white/90 font-inter mt-2 max-w-2xl">{mortgage.description}</p>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gray-50 rounded-xl p-4 text-center">
              <Percent className="w-6 h-6 text-theme-primary mx-auto mb-2" />
              <p className="text-sm text-gray-500 font-inter">Tasa desde</p>
              <p className="text-lg font-semibold font-inter">{mortgage.rateFrom}% TEA</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 text-center">
              <Calendar className="w-6 h-6 text-theme-primary mx-auto mb-2" />
              <p className="text-sm text-gray-500 font-inter">Plazo</p>
              <p className="text-lg font-semibold font-inter">{mortgage.minTermYears}-{mortgage.maxTermYears} años</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 text-center">
              <Shield className="w-6 h-6 text-theme-primary mx-auto mb-2" />
              <p className="text-sm text-gray-500 font-inter">Financiamiento</p>
              <p className="text-lg font-semibold font-inter">Hasta {mortgage.financingPct}%</p>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 text-center">
              <Banknote className="w-6 h-6 text-theme-primary mx-auto mb-2" />
              <p className="text-sm text-gray-500 font-inter">Moneda</p>
              <p className="text-lg font-semibold font-inter">{mortgage.currency}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2 flex flex-col gap-8">
              {/* Benefits */}
              <div>
                <h2 className="text-xl font-semibold font-inter mb-4">Beneficios</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mortgage.benefits.map((b, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <CheckCircle className="w-5 h-5 text-theme-primary flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700 font-inter">{b}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Features */}
              <div>
                <h2 className="text-xl font-semibold font-inter mb-4">Características</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mortgage.features.map((f, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <CheckCircle className="w-5 h-5 text-cyan-500 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700 font-inter">{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Requirements */}
              <div>
                <h2 className="text-xl font-semibold font-inter mb-4">Requisitos</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {mortgage.requirements.map((r, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <FileText className="w-5 h-5 text-gray-400 flex-shrink-0 mt-0.5" />
                      <span className="text-gray-700 font-inter">{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <div className="sticky top-28 bg-gray-50 rounded-2xl p-6 flex flex-col gap-4">
                <h3 className="text-lg font-semibold font-inter">Monto del crédito</h3>
                <div>
                  <span className="text-sm text-gray-500 font-inter">Desde</span>
                  <p className="text-2xl font-bold text-gray-900 font-inter">{formattedMin}</p>
                </div>
                <div>
                  <span className="text-sm text-gray-500 font-inter">Hasta</span>
                  <p className="text-3xl font-bold text-gray-900 font-inter">{formattedMax}</p>
                </div>
                {mortgage.rateTo && (
                  <p className="text-sm text-gray-500 font-inter">Tasa: {mortgage.rateFrom}% - {mortgage.rateTo}% TEA ({mortgage.rateType})</p>
                )}
                <button className="w-full px-4 py-3 bg-theme-primary text-white font-inter text-base font-medium rounded-full hover:bg-opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer">
                  Solicitar crédito <ArrowRight size={18} />
                </button>
                <p className="text-xs text-gray-400 font-inter text-center">Sujeto a evaluación crediticia</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
