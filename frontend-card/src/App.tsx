import { useState } from "react";
import { Routes, Route } from "react-router-dom";

import Home from "./pages/Home";
import CardList from "./pages/CardList";
import CardDetail from "./pages/CardDetail";
import ProjectList from "./pages/ProjectList";
import ProjectDetail from "./pages/ProjectDetail";
import MortgageList from "./pages/MortgageList";
import MortgageDetail from "./pages/MortgageDetail";
import Cart from "./pages/Cart";
import Orders from "./pages/Orders";

import AzVoiceAssistant from "./components/AzVoiceAssistant";
import Header from "./components/Header";
import WelcomeScreen from "./components/WelcomeScreen";

import { useCards } from "./hooks/useCards";
import { useProjects } from "./hooks/useProjects";
import { useMortgages } from "./hooks/useMortgages";
import { CartProvider } from "./context/CartContext";
import { useUser } from "./context/UserContext";
import type { DebitCard, ProjectItem, MortgageItem } from "./utils/types";

function AppContent() {
  const cardsHook = useCards();
  const projectsHook = useProjects();
  const mortgagesHook = useMortgages();
  const [voiceCardResults, setVoiceCardResults] = useState<DebitCard[] | null>(null);
  const [voiceProjectResults, setVoiceProjectResults] = useState<ProjectItem[] | null>(null);
  const [voiceMortgageResults, setVoiceMortgageResults] = useState<MortgageItem[] | null>(null);
  const [isVoiceActive, setIsVoiceActive] = useState(false);
  const { userName } = useUser();

  if (!userName) return <WelcomeScreen />;

  return (
    <div className="min-h-screen max-h-screen bg-white">
      <Header />
      <div className="mx-auto" style={{ maxHeight: "inherit" }}>
        <div className="flex h-screen pt-28 px-6 pb-6 gap-6" style={{ maxHeight: "inherit" }}>
          <div className="flex-1 overflow-y-auto pt-2">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/tarjetas" element={
                <CardList {...cardsHook} voiceSearchResults={voiceCardResults} isVoiceActive={isVoiceActive} />
              } />
              <Route path="/tarjeta/:id" element={<CardDetail />} />
              <Route path="/proyectos" element={
                <ProjectList {...projectsHook} voiceSearchResults={voiceProjectResults} isVoiceActive={isVoiceActive} />
              } />
              <Route path="/proyecto/:id" element={<ProjectDetail />} />
              <Route path="/creditos-hipotecarios" element={
                <MortgageList {...mortgagesHook} voiceSearchResults={voiceMortgageResults} isVoiceActive={isVoiceActive} />
              } />
              <Route path="/credito-hipotecario/:id" element={<MortgageDetail />} />
              <Route path="/carrito" element={<Cart />} />
              <Route path="/solicitudes" element={<Orders />} />
            </Routes>
          </div>
          <div className="sticky top-28 w-full lg:w-[447px] flex-shrink-0">
            <AzVoiceAssistant
              setCardFilters={cardsHook.setFilters}
              cardFilters={cardsHook.filters}
              cardCatalog={cardsHook.allCards}
              setVoiceCardResults={setVoiceCardResults}
              setVoiceProjectResults={setVoiceProjectResults}
              setVoiceMortgageResults={setVoiceMortgageResults}
              setIsVoiceActive={setIsVoiceActive}
              userName={userName}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <CartProvider>
      <AppContent />
    </CartProvider>
  );
}

export default App;
