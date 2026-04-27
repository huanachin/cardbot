import { useState, useEffect } from "react";
import { ChevronRight, Star, CheckCircle, ArrowRight, CreditCard, Sparkles } from "lucide-react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useCards } from "../hooks/useCards";
import { CardCustomizationModal, type CustomizationPreset } from "../components/CardCustomizationModal";
import { editImageFromSource } from "../llm/editImageFromSource";

export default function CardDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("descripcion");
  const [reviews] = useState(() => Math.floor(Math.random() * 300) + 100);
  const [customizationOpen, setCustomizationOpen] = useState(false);
  const [isApplyingCustomization, setIsApplyingCustomization] = useState(false);
  const [customizationError, setCustomizationError] = useState<string | null>(null);
  const [customizedImageUrl, setCustomizedImageUrl] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  // Open modal when voice assistant navigates here with ?customize=true
  useEffect(() => {
    if (searchParams.get("customize") === "true") {
      setCustomizationOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  // Open modal when voice assistant dispatches event (already on the page)
  useEffect(() => {
    const handler = () => setCustomizationOpen(true);
    window.addEventListener("openCardCustomization", handler);
    return () => window.removeEventListener("openCardCustomization", handler);
  }, []);

  const { allCards, loading } = useCards();
  const { addToCart } = useCart();

  const card = allCards.find((c) => c.id === id);

  if (loading || (allCards.length === 0 && !card)) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-theme-primary/20 border-t-theme-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!card) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-medium mb-4">Tarjeta no encontrada</h2>
          <button
            onClick={() => navigate("/tarjetas")}
            className="px-4 py-2 bg-theme-primary text-white rounded-full hover:bg-opacity-90"
          >
            Volver a tarjetas
          </button>
        </div>
      </div>
    );
  }

  const handleCustomizationApply = async (preset: CustomizationPreset) => {
    setIsApplyingCustomization(true);
    setCustomizationError(null);
    try {
      const sourceUrl = customizedImageUrl ?? card.imageUrl;
      const result = await editImageFromSource({
        sourceImageUrlOrDataUrl: sourceUrl,
        instruction: preset.prompt,
      });
      setCustomizedImageUrl(result);
      setCustomizationOpen(false);
    } catch (err) {
      setCustomizationError(err instanceof Error ? err.message : "Error al personalizar la tarjeta.");
    } finally {
      setIsApplyingCustomization(false);
    }
  };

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

  const categoryLabel = card.cardCategory === "credito" ? "Crédito" : "Débito";

  const feeLabel =
    card.annualFee === 0
      ? "Sin costo"
      : new Intl.NumberFormat("es-PE", {
          style: "currency",
          currency: "PEN",
          maximumFractionDigits: 0,
        }).format(card.annualFee) + "/año";

  const rating = 4;

  const recommendedCards = allCards
    .filter((c) => c.id !== card.id)
    .slice(0, 3);

  const tabs = [
    { id: "descripcion", label: "Descripción" },
    { id: "beneficios", label: "Beneficios" },
    { id: "caracteristicas", label: "Características" },
    { id: "requisitos", label: "Requisitos" },
  ];

  const tabContent: Record<string, string> = {
    descripcion: card.description,
    beneficios: card.benefits.join(". ") + ".",
    caracteristicas: card.features.join(". ") + ".",
    requisitos:
      "Para solicitar esta tarjeta necesitas ser mayor de 18 años, contar con DNI vigente, tener una cuenta de ahorros activa y cumplir con los requisitos mínimos de la entidad financiera.",
  };

  return (
    <>
    <div className="w-full bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
          <Link to="/" className="text-gray-500 hover:text-gray-900 font-inter">
            Inicio
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
          <Link
            to="/tarjetas"
            className="text-gray-500 hover:text-gray-900 font-inter"
          >
            Tarjetas
          </Link>
          <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
          <span className="text-gray-900 font-inter">{card.name}</span>
        </div>

        <div className="flex flex-col gap-5 pt-6">
          <div className="flex flex-col gap-4 px-5">
            <span className="inline-flex items-center gap-2 px-3 py-0.5 text-white text-sm font-medium rounded-lg bg-theme-secondary w-fit">
              Tarjeta de {categoryLabel} · {card.type}
            </span>
            <h1 className="text-5xl font-normal leading-tight tracking-tight">
              {card.name}
            </h1>
            <p className="text-[21px] text-black/65 leading-relaxed">
              {card.network} · {card.recommendedFor} · Moneda: {card.currency}
            </p>
          </div>

          <div className="p-5">
            <div className="flex gap-0 border-2 border-black/20 rounded-[20px] overflow-hidden bg-white">
              <div className="relative w-[332px] h-[280px] flex-shrink-0 overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200">
                <img
                  src={customizedImageUrl ?? card.imageUrl}
                  alt={card.name}
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="absolute bottom-6 left-6">
                  <span
                    className={`inline-flex items-center gap-2 px-3 py-0.5 text-white text-sm font-medium rounded-lg ${typeColors[card.type] ?? "bg-gray-500"}`}
                  >
                    {card.type}
                  </span>
                </div>
                <button
                  onClick={() => setCustomizationOpen(true)}
                  className="absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/90 backdrop-blur-sm text-theme-primary text-xs font-medium rounded-full shadow-sm hover:bg-white transition-all cursor-pointer border border-theme-primary/20"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Personalizar
                </button>
                {customizedImageUrl && (
                  <button
                    onClick={() => setCustomizedImageUrl(null)}
                    className="absolute top-10 right-4 mt-7 text-xs text-gray-500 hover:text-gray-700 underline cursor-pointer"
                  >
                    Restaurar
                  </button>
                )}
              </div>

              <div className="flex-1 flex flex-col gap-6 p-4 bg-white">
                <div className="flex flex-col gap-4">
                  <p className="text-xs font-medium text-black/65 leading-relaxed">
                    Ideal para: {card.recommendedFor}
                  </p>
                  <h2 className="text-2xl font-medium text-theme-primary leading-tight">
                    {card.name}
                  </h2>
                  {card.selling_pitch && (
                    <p className="text-base leading-relaxed">
                      {card.selling_pitch}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          className={`w-5 h-5 ${
                            i < rating
                              ? "fill-theme-primary stroke-theme-primary"
                              : "fill-none stroke-black/20"
                          }`}
                        />
                      ))}
                    </div>
                    <span className="text-[15px] text-black/65">
                      {reviews} valoraciones
                    </span>
                  </div>

                  {card.benefits.map((benefit, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <CheckCircle className="max-w-4 min-w-4 text-theme-primary" />
                      <span className="text-base text-black/65">{benefit}</span>
                    </div>
                  ))}

                  {card.cashback && (
                    <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 bg-theme-gold/10 text-theme-gold text-sm font-medium rounded-full w-fit">
                      Cashback: {card.cashback}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-8 pt-4 mt-auto">
                  <div className="flex flex-col">
                    <span className="text-gray-500 text-sm font-inter">
                      Membresía anual
                    </span>
                    <span
                      className={`text-[32px] font-medium leading-tight ${card.annualFee === 0 ? "text-theme-green" : "text-gray-900"}`}
                    >
                      {feeLabel}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => {
                        addToCart(card);
                        navigate("/carrito");
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-theme-primary text-white text-base font-medium rounded-full hover:bg-opacity-90 transition-all whitespace-nowrap cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      Solicitar tarjeta
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 pt-5">
            <h3 className="text-2xl font-medium leading-relaxed tracking-tight px-1">
              Otras tarjetas recomendadas
            </h3>
            <div className="flex gap-5 flex-wrap">
              {recommendedCards.map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => navigate(`/tarjeta/${rec.id}`)}
                  className="flex flex-col w-[260px] border-2 border-black/20 rounded-[20px] overflow-hidden bg-white cursor-pointer hover:shadow-lg transition-shadow"
                >
                  <div className="relative h-[140px] overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200">
                    <img
                      src={rec.imageUrl}
                      alt={rec.name}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 flex flex-col gap-4 p-5 bg-white">
                    <div className="flex flex-col gap-2">
                      <p className="text-xs font-medium text-black/65 leading-relaxed">
                        {rec.network} · {rec.recommendedFor}
                      </p>
                      <h4 className="text-xl font-medium text-theme-primary leading-tight">
                        {rec.name}
                      </h4>
                      <p className="text-sm leading-relaxed text-gray-600">
                        {rec.type} · {rec.annualFee === 0 ? "Sin costo" : `S/ ${rec.annualFee}/año`}
                      </p>
                    </div>
                    <div className="flex justify-end">
                      <ArrowRight className="w-6 h-6 text-black" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-8 p-8 bg-[#FBFBFB] mt-5">
          <div className="flex flex-col gap-0">
            <div className="flex items-center border-b border-black/50">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-3 text-base relative ${
                    activeTab === tab.id ? "font-medium" : "font-normal"
                  }`}
                >
                  {tab.label}
                  {activeTab === tab.id && (
                    <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-black rounded-lg" />
                  )}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <h3 className="text-[32px] font-medium leading-relaxed tracking-tight">
              {card.name}
            </h3>
            <p className="text-[19px] text-black/65 leading-relaxed">
              {tabContent[activeTab]}
            </p>
          </div>
        </div>

        <div className="relative h-[380px] mt-5 rounded-2xl overflow-hidden bg-gradient-to-br from-theme-primary/5 to-theme-secondary/10">
          <img
            src={customizedImageUrl ?? card.imageUrl}
            alt={card.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
          <button
            onClick={() => setCustomizationOpen(true)}
            className="absolute bottom-6 right-6 inline-flex items-center gap-2 px-4 py-2 bg-white text-theme-primary text-sm font-medium rounded-full shadow-md hover:shadow-lg transition-all cursor-pointer border border-theme-primary/20"
          >
            <Sparkles className="w-4 h-4" />
            Personalizar con IA
          </button>
        </div>

        <div className="flex flex-col gap-8 p-8 bg-[#FBFBFB] mt-5 mb-8">
          <div className="flex flex-col gap-2.5 text-center">
            <h3 className="text-[32px] font-medium leading-relaxed tracking-tight">
              ¿Por qué elegir esta tarjeta?
            </h3>
            <p className="text-[19px] text-black/65 leading-relaxed">
              Beneficios pensados para tu estilo de vida
            </p>
          </div>

          <div className="flex justify-between gap-6">
            <div className="flex-1 flex flex-col items-center gap-6 p-10 bg-black/[0.01] rounded-3xl">
              <div className="flex justify-center items-center w-16 h-16 bg-theme-secondary/10 rounded-full">
                <CheckCircle className="w-8 h-8 text-theme-secondary" />
              </div>
              <h4 className="text-xl font-normal leading-relaxed tracking-tight text-center">
                Seguridad garantizada
              </h4>
              <p className="text-[17px] text-black/65 leading-relaxed text-center">
                Tecnología chip y contactless con protección contra fraudes en
                cada transacción
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center gap-6 p-10 bg-black/[0.01] rounded-3xl">
              <div className="flex justify-center items-center w-16 h-16 bg-theme-secondary/10 rounded-full">
                <CreditCard className="w-8 h-8 text-theme-secondary" />
              </div>
              <h4 className="text-xl font-normal leading-relaxed tracking-tight text-center">
                Activación inmediata
              </h4>
              <p className="text-[17px] text-black/65 leading-relaxed text-center">
                Activa y bloquea tu tarjeta desde la app en cualquier momento y
                lugar
              </p>
            </div>

            <div className="flex-1 flex flex-col items-center gap-6 p-10 bg-black/[0.01] rounded-3xl">
              <div className="flex justify-center items-center w-16 h-16 bg-theme-secondary/10 rounded-full">
                <svg
                  className="w-8 h-8 text-theme-secondary"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <h4 className="text-xl font-normal leading-relaxed tracking-tight text-center">
                Soporte 24/7
              </h4>
              <p className="text-[17px] text-black/65 leading-relaxed text-center">
                Atención personalizada las 24 horas del día, los 7 días de la
                semana
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>

    <CardCustomizationModal
      isOpen={customizationOpen}
      onClose={() => {
        if (!isApplyingCustomization) setCustomizationOpen(false);
      }}
      onApply={handleCustomizationApply}
      isApplying={isApplyingCustomization}
      applyError={customizationError}
    />
    </>
  );
}
