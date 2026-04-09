import { useNavigate } from "react-router-dom";
import CartItem from "../components/CartItem";
import CartSummary from "../components/CartSummary";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const { cartItems, updateQuantity, removeFromCart, placeOrder } = useCart();
  const navigate = useNavigate();

  const handleQuantityChange = (id: string, quantity: number) => {
    updateQuantity(id, quantity);
  };

  const handleRemove = (id: string) => {
    removeFromCart(id);
  };

  const handleCheckout = () => {
    placeOrder();
    navigate("/solicitudes");
  };

  const subtotal = cartItems.reduce(
    (sum, item) => sum + item.priceValue * item.quantity,
    0,
  );
  const total = subtotal;

  const itemCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const subtotalLabel =
    total === 0
      ? "Sin costo"
      : new Intl.NumberFormat("es-PE", {
          style: "currency",
          currency: "PEN",
          maximumFractionDigits: 0,
        }).format(total);

  return (
    <div className="bg-white">
      <div className="mx-auto px-6">
        <div className="flex flex-col gap-3">
          <h1 className="text-5xl lg:text-[56px] font-inter leading-tight tracking-[-1.68px] text-gray-900">
            Tu solicitud
          </h1>

          <p className="text-sm italic font-inter text-gray-900">
            {itemCount} {itemCount === 1 ? "tarjeta" : "tarjetas"}
          </p>
        </div>

        {cartItems.length === 0 ? (
          <div className="mt-12 text-center py-20">
            <p className="text-xl font-inter text-gray-500">
              No tienes tarjetas en tu solicitud
            </p>
          </div>
        ) : (
          <div className="mt-12 flex flex-col lg:flex-row gap-6 items-start">
            <div className="flex-1 w-full">
              <div className="flex flex-col gap-1">
                {cartItems.map((item) => (
                  <CartItem
                    key={item.id}
                    {...item}
                    onQuantityChange={handleQuantityChange}
                    onRemove={handleRemove}
                  />
                ))}
              </div>
            </div>

            <div className="w-full lg:w-[309px] flex-shrink-0">
              <div className="sticky top-24">
                <CartSummary
                  subtotal={subtotalLabel}
                  total={subtotalLabel}
                  onCheckout={handleCheckout}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
