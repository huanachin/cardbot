import { Link } from "react-router-dom";
import { CreditCard, Building2 } from "lucide-react";

export default function Landing() {
  return (
    <div className="relative w-full flex-1 h-full rounded-2xl overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-theme-primary via-theme-secondary to-theme-home rounded-2xl" />
      <div className="absolute inset-0 opacity-10">
        <div className="absolute top-8 right-8 w-64 h-40 bg-white rounded-2xl rotate-12 opacity-50" />
        <div className="absolute top-16 right-24 w-64 h-40 bg-white/50 rounded-2xl rotate-6 opacity-30" />
        <div className="absolute bottom-16 left-8 w-48 h-32 bg-white rounded-2xl -rotate-6 opacity-40" />
      </div>

      <div className="relative h-full flex flex-col justify-center px-8 lg:px-12">
        <h1 className="font-museo text-4xl lg:text-[64px] font-semibold text-white leading-tight lg:leading-[60px] tracking-[-1.12px] mb-6 max-w-[600px]">
          Tus finanzas,
          <br />
          en la palma
          <br />
          de tu mano
        </h1>

        <p className="font-inter text-lg lg:text-2xl font-semibold text-white mb-8 max-w-[600px]">
          Tarjetas diseñadas para cada estilo de vida y proyectos inmobiliarios
          con financiamiento directo.
        </p>

        <div className="flex flex-wrap gap-4">
          <Link
            to="/tarjetas"
            className="inline-flex items-center justify-center gap-2 px-6 py-2 bg-white text-theme-home font-inter text-lg font-semibold rounded-full hover:bg-opacity-90 transition-all w-fit h-12"
          >
            <CreditCard size={20} /> Explorar tarjetas
          </Link>
          <Link
            to="/proyectos"
            className="inline-flex items-center justify-center gap-2 px-6 py-2 bg-transparent border-2 border-white text-white font-inter text-lg font-semibold rounded-full hover:bg-white/10 transition-all w-fit h-12"
          >
            <Building2 size={20} /> Ver proyectos
          </Link>
        </div>
      </div>
    </div>
  );
}
