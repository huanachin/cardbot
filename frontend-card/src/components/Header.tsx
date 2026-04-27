import { ShoppingCart, Package, ChevronDown, UserRound } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useState, useRef, useEffect } from "react";
import { useTheme } from "../themes/useTheme";

export default function Header() {
  const { getItemCount } = useCart();
  const itemCount = getItemCount();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { header } = useTheme();
  const location = useLocation();

  const navItems = [
    { to: "/tarjetas", label: "Tarjetas", matchPrefixes: ["/tarjetas", "/tarjeta/"] },
    { to: "/creditos-hipotecarios", label: "Créditos hipotecarios", matchPrefixes: ["/creditos-hipotecarios", "/credito-hipotecario/"] },
    { to: "/proyectos", label: "Proyectos inmobiliarios", matchPrefixes: ["/proyectos", "/proyecto/"] },
  ];

  const isActive = (prefixes: string[]) =>
    prefixes.some((p) => location.pathname === p || location.pathname.startsWith(p));

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <header className="fixed top-0 left-0 right-0 z-50 px-6 py-4 bg-white shadow-sm">
      <div className="mx-auto flex items-center justify-between">
        <Link to="/" className="flex items-center">
          {header.logoByImg ? (
            <img
              src={header.logoByImg}
              alt="Ir al inicio"
              className="h-12 object-contain"
            />
          ) : (
            <svg
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="h-16 w-auto"
            >
              <path
                d="M23.9287 24.3604V29.0955C23.9287 29.0955 30.6329 29.0955 31.1524 29.0955C31.1524 29.6145 31.1524 46.8523 31.1524 46.8523H36.2659C36.2659 46.8523 36.2659 29.6306 36.2659 29.0955C36.769 29.0955 43.4895 29.0955 43.4895 29.0955V24.3604H23.9287Z"
                fill="#0072BC"
              />
              <path
                d="M45.0962 24.3604V29.0955C45.0962 29.0955 51.8167 29.0955 52.3199 29.0955C52.3199 29.6145 52.3199 46.8523 52.3199 46.8523H57.4333C57.4333 46.8523 57.4333 29.6306 57.4333 29.0955C57.9365 29.0955 64.657 29.0955 64.657 29.0955V24.3604H45.0962Z"
                fill="#0072BC"
              />
              <path
                d="M16.7202 41.4847C16.6064 41.274 9.77234 27.9766 8.94446 26.6793C7.98671 25.1712 6.80167 24.1172 4.56145 24.1172C2.46737 24.1172 0 25.0415 0 30.0523V46.8686H5.04846C5.04846 46.8686 5.04846 33.8632 5.04846 32.8415C5.04846 31.8362 4.9836 30.3442 4.96732 30.0523C4.95103 29.809 4.96732 29.5659 5.09718 29.501C5.24333 29.4199 5.38933 29.5496 5.48676 29.7442C5.58419 29.9387 11.9151 42.4416 13.2625 44.5497C14.2202 46.0577 15.4053 47.1119 17.6453 47.1119C19.7233 47.1119 22.2069 46.1876 22.2069 41.1767V24.3605H17.1746C17.1746 24.3605 17.1746 37.3659 17.1746 38.3875C17.1746 39.3929 17.2396 40.8847 17.2557 41.1929C17.272 41.4362 17.2557 41.6795 17.1259 41.7443C16.9636 41.8092 16.8174 41.6795 16.7202 41.4847Z"
                fill="#0072BC"
              />
              <text
                fill="#004B7B"
                style={{ whiteSpace: "pre" }}
                fontFamily="MuseoModerno"
                fontSize="33"
                fontWeight="600"
                letterSpacing="-1.15613px"
              >
                <tspan x="66.1392" y="47.6903">
                  {header.logoByName}
                </tspan>
              </text>
            </svg>
          )}
        </Link>

        <nav className="hidden md:flex items-center gap-2">
          {navItems.map((item) => {
            const active = isActive(item.matchPrefixes);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`relative px-3 py-2 font-inter font-medium transition-colors ${
                  active
                    ? "text-theme-primary"
                    : "text-gray-700 hover:text-theme-primary"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute left-3 right-3 -bottom-0.5 h-0.5 rounded-full bg-theme-primary" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-4">
          {header.displayShoppingCart && (
            <Link
              to="/carrito"
              className="w-16 h-16 rounded-full bg-theme-primary flex items-center justify-center hover:bg-opacity-90 transition-all relative"
              aria-label="Carrito de solicitudes"
            >
              <ShoppingCart className="w-6 h-6 text-white" />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 w-6 h-6 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
                  {itemCount}
                </span>
              )}
            </Link>
          )}

          {header.displayUser && (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                className="flex items-center gap-2 focus:outline-none group"
                aria-label="Menú de usuario"
              >
                <div className="w-16 h-16 rounded-full bg-theme-primary flex items-center justify-center hover:bg-opacity-90 transition-all">
                  <UserRound className="w-6 h-6 text-white" />
                </div>
                <ChevronDown
                  className={`w-5 h-5 text-theme-primary transition-transform ${
                    isDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>

              {isDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-xl border border-gray-200 overflow-hidden z-50">
                  <Link
                    to="/solicitudes"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors"
                  >
                    <Package className="w-5 h-5 text-theme-primary" />
                    <span className="text-gray-800 font-medium">
                      Mis Solicitudes
                    </span>
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
