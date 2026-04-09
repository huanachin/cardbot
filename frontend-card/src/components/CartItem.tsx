import { Trash2, Minus, Plus } from "lucide-react";

interface CartItemProps {
  id: string;
  name: string;
  description: string;
  price: string;
  imageUrl: string;
  quantity: number;
  onQuantityChange: (id: string, quantity: number) => void;
  onRemove: (id: string) => void;
}

export default function CartItem({
  id,
  name,
  description,
  price,
  imageUrl,
  quantity,
  onQuantityChange,
  onRemove,
}: CartItemProps) {
  return (
    <div className="flex items-start gap-8 p-6 border border-gray-200 rounded-3xl bg-gray-50/50">
      <div className="w-48 h-32 rounded-2xl overflow-hidden flex-shrink-0 bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center">
        <img
          src={imageUrl || "https://placehold.co/192x128?text=Tarjeta"}
          alt={name}
          className="w-full h-full object-contain p-3"
        />
      </div>

      <div className="flex-1 flex flex-col gap-6">
        <div className="flex items-start justify-between">
          <div className="flex flex-col gap-4">
            <div className="inline-flex items-center px-3 py-1 bg-theme-secondary/10 text-theme-secondary text-[11px] font-medium rounded-full w-fit">
              Tarjeta de Débito
            </div>

            <h3 className="text-2xl font-inter text-gray-900 tracking-[-0.24px]">
              {name}
            </h3>

            <p className="text-[17px] font-inter text-gray-500">{description}</p>
          </div>

          <button
            onClick={() => onRemove(id)}
            className="w-9 h-9 flex items-center justify-center hover:bg-gray-100 rounded-full transition-all cursor-pointer"
            aria-label="Eliminar"
          >
            <Trash2 className="w-4 h-4 text-gray-500" />
          </button>
        </div>

        <div className="text-[32px] font-inter text-gray-900 tracking-[-0.64px]">
          {price}
        </div>

        <div className="flex items-center gap-4">
          <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => onQuantityChange(id, Math.max(1, quantity - 1))}
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition-all cursor-pointer"
              aria-label="Disminuir cantidad"
            >
              <Minus className="w-4 h-4 text-gray-900" />
            </button>
            <div className="w-8 flex items-center justify-center text-sm font-inter text-gray-900">
              {quantity}
            </div>
            <button
              onClick={() => onQuantityChange(id, quantity + 1)}
              className="w-8 h-8 flex items-center justify-center hover:bg-gray-50 transition-all cursor-pointer"
              aria-label="Aumentar cantidad"
            >
              <Plus className="w-4 h-4 text-gray-900" />
            </button>
          </div>

          <button
            onClick={() => onRemove(id)}
            className="flex items-center gap-2 px-3 py-1.5 text-[#E7000B] text-sm font-medium font-inter hover:bg-red-50 rounded-lg transition-all cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            Eliminar
          </button>
        </div>
      </div>
    </div>
  );
}
