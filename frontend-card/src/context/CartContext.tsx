/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, ReactNode } from "react";
import type { DebitCard } from "../utils/types";

export interface CartItem {
  id: string;
  name: string;
  description: string;
  price: string;
  priceValue: number;
  imageUrl: string;
  quantity: number;
  product: DebitCard;
}

export interface Order {
  id: string;
  date: string;
  status: "processing" | "approved" | "delivered";
  items: CartItem[];
  total: number;
}

interface CartContextType {
  cartItems: CartItem[];
  orders: Order[];
  addToCart: (product: DebitCard) => void;
  removeFromCart: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  clearCart: () => void;
  getItemCount: () => number;
  placeOrder: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);

  const addToCart = (product: DebitCard) => {
    setCartItems((items) => {
      const existingItem = items.find((item) => item.id === product.id);

      if (existingItem) {
        return items.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item,
        );
      }

      const feeLabel =
        product.annualFee === 0
          ? "Sin costo"
          : `S/ ${product.annualFee}/año`;

      const newItem: CartItem = {
        id: product.id,
        name: product.name,
        description: `${product.type} · ${product.network} · ${feeLabel}`,
        price:
          product.annualFee === 0
            ? "Sin costo"
            : new Intl.NumberFormat("es-PE", {
                style: "currency",
                currency: "PEN",
                maximumFractionDigits: 0,
              }).format(product.annualFee),
        priceValue: product.annualFee,
        imageUrl: product.imageUrl,
        quantity: 1,
        product,
      };

      return [...items, newItem];
    });
  };

  const removeFromCart = (id: string) => {
    setCartItems((items) => items.filter((item) => item.id !== id));
  };

  const updateQuantity = (id: string, quantity: number) => {
    setCartItems((items) =>
      items.map((item) => (item.id === id ? { ...item, quantity } : item)),
    );
  };

  const clearCart = () => {
    setCartItems([]);
  };

  const getItemCount = () => {
    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  };

  const placeOrder = () => {
    if (cartItems.length === 0) return;

    const total = cartItems.reduce(
      (sum, item) => sum + item.priceValue * item.quantity,
      0,
    );

    const newOrder: Order = {
      id: `SOL-${Date.now()}`,
      date: new Date().toISOString(),
      status: "processing",
      items: [...cartItems],
      total,
    };

    setOrders((prevOrders) => [newOrder, ...prevOrders]);
    setCartItems([]);
  };

  return (
    <CartContext.Provider
      value={{
        cartItems,
        orders,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        getItemCount,
        placeOrder,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error("useCart must be used within a CartProvider");
  }
  return context;
}
