import { useState } from "react";
import { ChevronRight, MapPin, BedDouble, Maximize2, Building2, Calendar, CheckCircle, Star, ArrowRight, Navigation } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useProjects } from "../hooks/useProjects";

export default function ProjectDetail() {
  const { id } = useParams();
  const { allProjects, loading } = useProjects();
  const project = allProjects.find((p) => p.id === id);
  const [activeImage, setActiveImage] = useState(0);

  if (loading) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-theme-primary/20 border-t-theme-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="w-full min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-medium mb-4">Proyecto no encontrado</h2>
          <Link to="/proyectos" className="text-theme-primary hover:underline">Ver todos los proyectos</Link>
        </div>
      </div>
    );
  }

  const fmt = (n: number) =>
    new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 }).format(n);

  const formattedPriceFrom = fmt(project.priceFrom);
  const formattedPriceTo = project.priceTo ? fmt(project.priceTo) : null;

  const statusColors: Record<string, string> = {
    "En planta": "bg-blue-100 text-blue-700",
    "En construcción": "bg-amber-100 text-amber-700",
    "Entrega inmediata": "bg-emerald-100 text-emerald-700",
  };

  const fallbackImage = "https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?w=800&h=400&fit=crop";
  const gallery = [project.imageUrl, ...(project.gallery ?? [])];
  const heroImage = gallery[activeImage] ?? project.imageUrl;

  // OpenStreetMap embed URL — no API key needed
  const mapUrl = project.location
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${project.location.lng - 0.005},${project.location.lat - 0.003},${project.location.lng + 0.005},${project.location.lat + 0.003}&layer=mapnik&marker=${project.location.lat},${project.location.lng}`
    : null;

  const directionsUrl = project.location
    ? `https://www.google.com/maps/dir/?api=1&destination=${project.location.lat},${project.location.lng}`
    : null;

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-[1440px] mx-auto px-6">
        <div className="flex flex-col gap-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-sm pb-4 border-b border-gray-100">
            <Link to="/" className="text-gray-500 hover:text-gray-900 font-inter">Inicio</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <Link to="/proyectos" className="text-gray-500 hover:text-gray-900 font-inter">Proyectos inmobiliarios</Link>
            <ChevronRight className="w-3.5 h-3.5 text-gray-500" />
            <span className="text-gray-900 font-inter">{project.name}</span>
          </div>

          {/* Hero + thumbnails */}
          <div className="flex flex-col gap-3">
            <div className="relative h-[320px] lg:h-[460px] rounded-2xl overflow-hidden bg-gray-100">
              <img
                src={heroImage}
                alt={project.name}
                className="w-full h-full object-cover"
                onError={(e) => { (e.target as HTMLImageElement).src = fallbackImage; }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
              <div className="absolute bottom-6 left-6 right-6">
                <span className={`px-3 py-1 text-sm font-semibold rounded-lg ${statusColors[project.status] ?? "bg-gray-100 text-gray-700"}`}>
                  {project.status}
                </span>
                <h1 className="text-3xl lg:text-4xl font-inter font-bold text-white mt-3">{project.name}</h1>
                <div className="flex flex-wrap items-center gap-2 mt-2 text-white/90">
                  <MapPin size={16} />
                  <span className="font-inter">{project.district}, {project.city}</span>
                  <span className="mx-2">|</span>
                  <Building2 size={16} />
                  <span className="font-inter">{project.developer}</span>
                </div>
              </div>
            </div>

            {gallery.length > 1 && (
              <div className="flex gap-2 overflow-x-auto pb-1">
                {gallery.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`relative flex-shrink-0 w-24 h-16 rounded-lg overflow-hidden border-2 transition-all ${
                      activeImage === i ? "border-theme-primary ring-2 ring-theme-primary/30" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={img}
                      alt={`${project.name} ${i + 1}`}
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = fallbackImage; }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Main content */}
            <div className="lg:col-span-2 flex flex-col gap-10">
              <p className="text-lg text-gray-700 font-inter leading-relaxed">{project.description}</p>

              {/* Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <BedDouble className="w-6 h-6 text-theme-primary mx-auto mb-2" />
                  <p className="text-sm text-gray-500 font-inter">Dormitorios</p>
                  <p className="text-lg font-semibold font-inter">{project.bedrooms.join(", ")}</p>
                </div>
                <div className="bg-gray-50 rounded-xl p-4 text-center">
                  <Maximize2 className="w-6 h-6 text-theme-primary mx-auto mb-2" />
                  <p className="text-sm text-gray-500 font-inter">Área</p>
                  <p className="text-lg font-semibold font-inter">{project.areaFrom}{project.areaTo ? `-${project.areaTo}` : "+"} m²</p>
                </div>
                {project.floors && (
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <Building2 className="w-6 h-6 text-theme-primary mx-auto mb-2" />
                    <p className="text-sm text-gray-500 font-inter">Pisos</p>
                    <p className="text-lg font-semibold font-inter">{project.floors}</p>
                  </div>
                )}
                {project.deliveryDate && (
                  <div className="bg-gray-50 rounded-xl p-4 text-center">
                    <Calendar className="w-6 h-6 text-theme-primary mx-auto mb-2" />
                    <p className="text-sm text-gray-500 font-inter">Entrega</p>
                    <p className="text-lg font-semibold font-inter">{project.deliveryDate}</p>
                  </div>
                )}
              </div>

              {/* Location + Map */}
              {project.location && (
                <div>
                  <h2 className="text-2xl font-semibold font-inter mb-4">Ubicación</h2>
                  <div className="flex items-start gap-2 mb-4">
                    <MapPin className="w-5 h-5 text-theme-primary flex-shrink-0 mt-0.5" />
                    <p className="text-gray-700 font-inter">{project.location.address}</p>
                  </div>

                  <div className="rounded-2xl overflow-hidden border border-gray-200 bg-gray-100">
                    {mapUrl && (
                      <iframe
                        title={`Mapa ${project.name}`}
                        src={mapUrl}
                        className="w-full h-[360px] border-0"
                        loading="lazy"
                      />
                    )}
                  </div>

                  {directionsUrl && (
                    <a
                      href={directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-4 inline-flex items-center gap-2 text-theme-primary font-inter font-medium hover:underline"
                    >
                      <Navigation size={16} /> Cómo llegar
                    </a>
                  )}

                  {project.location.nearbyPlaces && project.location.nearbyPlaces.length > 0 && (
                    <div className="mt-6">
                      <h3 className="text-lg font-semibold font-inter mb-3">Cerca de aquí</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        {project.location.nearbyPlaces.map((place, i) => (
                          <div key={i} className="flex items-center gap-2 text-gray-700 font-inter">
                            <MapPin className="w-4 h-4 text-gray-400 flex-shrink-0" />
                            <span className="text-sm">{place}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Features */}
              <div>
                <h2 className="text-xl font-semibold font-inter mb-4">Características</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {project.features.map((f, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <CheckCircle className="w-5 h-5 text-theme-primary flex-shrink-0" />
                      <span className="text-gray-700 font-inter">{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Amenities */}
              {project.amenities.length > 0 && (
                <div>
                  <h2 className="text-xl font-semibold font-inter mb-4">Amenidades</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {project.amenities.map((a, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Star className="w-5 h-5 text-amber-500 flex-shrink-0" />
                        <span className="text-gray-700 font-inter">{a}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar — pricing */}
            <div className="lg:col-span-1">
              <div className="sticky top-28 bg-gray-50 rounded-2xl p-6 flex flex-col gap-4">
                <h3 className="text-lg font-semibold font-inter">Precio</h3>
                <div>
                  <span className="text-sm text-gray-500 font-inter">Desde</span>
                  <p className="text-3xl font-bold text-gray-900 font-inter">{formattedPriceFrom}</p>
                  {formattedPriceTo && (
                    <p className="text-sm text-gray-500 font-inter mt-1">Hasta {formattedPriceTo}</p>
                  )}
                </div>
                <button className="w-full px-4 py-3 bg-theme-primary text-white font-inter text-base font-medium rounded-full hover:bg-opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer">
                  Solicitar información <ArrowRight size={18} />
                </button>
                <p className="text-xs text-gray-400 font-inter text-center">Financiamiento disponible</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
