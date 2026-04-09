import { Tag, Shield, CreditCard, CheckCircle } from "lucide-react";

interface CartSummaryProps {
  subtotal: string;
  total: string;
  onCheckout: () => void;
}

export default function CartSummary({
  subtotal,
  total,
  onCheckout,
}: CartSummaryProps) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-8 p-5 border border-gray-100 rounded-[20px] bg-[#ECF7FC]">
        <h2 className="text-2xl font-inter text-gray-900 tracking-[-0.24px]">
          Resumen de solicitud
        </h2>

        <div className="flex flex-col gap-6 pb-6 border-b border-gray-100">
          <div className="flex items-center justify-between">
            <span className="text-[17px] font-inter text-gray-500">
              Subtotal membresía
            </span>
            <span className="text-[19px] font-inter text-gray-900">
              {subtotal}
            </span>
          </div>

          <button className="flex items-center gap-2 text-theme-primary text-[15px] font-inter hover:underline">
            <Tag className="w-4 h-4" />
            ¿Tienes un código promocional?
          </button>

          <div className="flex items-center justify-between">
            <span className="text-[17px] font-inter text-gray-500">
              Emisión de tarjeta
            </span>
            <span className="inline-flex items-center px-3 py-1 bg-theme-secondary/10 text-theme-secondary text-[11px] font-medium rounded-full">
              Gratuita
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-[19px] font-inter text-gray-900">Total</span>
          <span className="text-[40px] font-inter text-gray-900 tracking-[-1.2px] leading-[60px]">
            {total}
          </span>
        </div>

        <button
          onClick={onCheckout}
          className="w-full py-3 bg-theme-primary text-white text-[19px] font-medium font-inter rounded-full hover:bg-opacity-90 transition-all cursor-pointer"
        >
          Solicitar tarjeta
        </button>
      </div>

      <div className="flex flex-col gap-3 p-5 border border-gray-200 rounded-[20px] bg-white">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-theme-secondary flex-shrink-0" />
          <span className="text-[15px] font-inter text-gray-500">
            Solicitud 100% segura
          </span>
        </div>

        <div className="flex items-center gap-3">
          <CreditCard className="w-5 h-5 text-theme-secondary flex-shrink-0" />
          <span className="text-[15px] font-inter text-gray-500">
            Entrega en 5 días hábiles
          </span>
        </div>

        <div className="flex items-center gap-3">
          <CheckCircle className="w-5 h-5 text-theme-secondary flex-shrink-0" />
          <span className="text-[15px] font-inter text-gray-500">
            Activación inmediata desde la app
          </span>
        </div>
      </div>
    </div>
  );
}
