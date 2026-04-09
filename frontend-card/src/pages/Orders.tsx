import { ClipboardList, CheckCircle, CreditCard, Package } from "lucide-react";
import { useCart } from "../context/CartContext";
import type { JSX } from "react";

interface OrderStatusStep {
  icon: JSX.Element;
  label: string;
  completed: boolean;
}

export default function Orders() {
  const { orders } = useCart();

  const getOrderStatusSteps = (status: string): OrderStatusStep[] => {
    return [
      {
        icon: <ClipboardList className="w-5 h-5" />,
        label: "Solicitud recibida",
        completed: true,
      },
      {
        icon: <Package className="w-5 h-5" />,
        label: "En procesamiento",
        completed:
          status === "processing" ||
          status === "approved" ||
          status === "delivered",
      },
      {
        icon: <CreditCard className="w-5 h-5" />,
        label: "Tarjeta aprobada",
        completed: status === "approved" || status === "delivered",
      },
      {
        icon: <CheckCircle className="w-5 h-5" />,
        label: "Entregada",
        completed: status === "delivered",
      },
    ];
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "processing":
        return "Tu solicitud está siendo procesada";
      case "approved":
        return "Tu tarjeta ha sido aprobada";
      case "delivered":
        return "Tu tarjeta ha sido entregada";
      default:
        return "Solicitud recibida";
    }
  };

  return (
    <div className="bg-white">
      <div className="mx-auto px-6">
        <div className="flex flex-col gap-12">
          <h1 className="text-4xl lg:text-[56px] font-normal leading-tight tracking-[-1.68px] text-[#121212]">
            Mis Solicitudes
          </h1>

          {orders.length === 0 ? (
            <div className="mt-12 text-center py-20">
              <p className="text-xl text-gray-500">
                No tienes solicitudes todavía
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-12">
              {orders.map((order) => (
                <div key={order.id} className="flex flex-col gap-3">
                  <h2 className="text-2xl font-normal leading-9 tracking-[-0.24px] text-[#121212]">
                    {order.items.map((item) => item.name).join(", ")}
                  </h2>

                  <div className="rounded-2xl shadow-lg p-6 bg-gradient-to-br from-[#2C3E50] to-[#34495E]">
                    <div className="flex flex-col lg:flex-row justify-between items-start gap-6 mb-6">
                      <div className="flex flex-col gap-1">
                        <p className="text-sm font-semibold leading-5 tracking-[-0.15px] text-[#99A1AF]">
                          Entrega estimada en 5 días hábiles
                        </p>
                        <p className="text-xl lg:text-[23px] font-medium leading-7 text-white">
                          {getStatusText(order.status)}
                        </p>
                        <p className="text-sm text-[#99A1AF] mt-1">
                          Solicitud #{order.id}
                        </p>
                      </div>

                      <div className="w-20 h-14 rounded-2xl shadow-md overflow-hidden bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center flex-shrink-0">
                        <img
                          src={order.items[0]?.imageUrl || ""}
                          alt={order.items[0]?.name || ""}
                          className="w-full h-full object-contain p-1"
                        />
                      </div>
                    </div>

                    <div className="relative">
                      <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-gray-600 -translate-y-1/2" />
                      <div className="relative flex justify-between items-center">
                        {getOrderStatusSteps(order.status).map(
                          (step, index) => (
                            <div
                              key={index}
                              className={`flex flex-col items-center gap-2 z-10 transition-all ${
                                step.completed
                                  ? "text-white"
                                  : "text-[#2C3E50]"
                              }`}
                            >
                              <div
                                className={`w-11 h-11 rounded-full shadow-md flex items-center justify-center transition-all ${
                                  step.completed
                                    ? index === 1
                                      ? "bg-[#16A085]"
                                      : "bg-[#3498DB]"
                                    : "bg-white"
                                }`}
                              >
                                {step.icon}
                              </div>
                            </div>
                          ),
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
