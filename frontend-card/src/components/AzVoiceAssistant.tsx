import React, { useState, useRef, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AudioStreamer,
  AudioStatistics,
  ConnectionStatus,
} from "../utils/audioStreamer";
import Visualizer from "./Visualizer";
import { Mic, MicOff, X, Hand, Bot, Settings, AlertCircle, ArrowRight } from "lucide-react";
import type { CardFilters, DebitCard, ProjectItem, MortgageItem } from "@/utils/types";
import { useCart } from "@/context/CartContext";
import { useTheme } from "../themes/useTheme";

interface AzVoiceAssistantProps {
  setCardFilters: React.Dispatch<React.SetStateAction<CardFilters>>;
  cardFilters: CardFilters;
  cardCatalog: DebitCard[];
  setVoiceCardResults: React.Dispatch<React.SetStateAction<DebitCard[] | null>>;
  setVoiceProjectResults: React.Dispatch<React.SetStateAction<ProjectItem[] | null>>;
  setVoiceMortgageResults: React.Dispatch<React.SetStateAction<MortgageItem[] | null>>;
  setIsVoiceActive: React.Dispatch<React.SetStateAction<boolean>>;
  userName?: string;
}

const AzVoiceAssistant: React.FC<AzVoiceAssistantProps> = ({
  cardFilters,
  cardCatalog,
  setVoiceCardResults,
  setVoiceProjectResults,
  setVoiceMortgageResults,
  setIsVoiceActive,
  userName,
}) => {
  const { cartItems, addToCart, removeFromCart } = useCart();
  const location = useLocation();
  const navigate = useNavigate();
  const locationRef = useRef(location);
  const { chat } = useTheme();

  useEffect(() => { locationRef.current = location; }, [location]);

  // Clear voice results only when user manually navigates away from results pages
  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    const prev = prevPathRef.current;
    prevPathRef.current = location.pathname;
    if (prev === "/tarjetas" && location.pathname !== "/tarjetas") {
      setVoiceCardResults(null);
    }
    if (prev === "/proyectos" && location.pathname !== "/proyectos") {
      setVoiceProjectResults(null);
    }
    if (prev === "/creditos-hipotecarios" && location.pathname !== "/creditos-hipotecarios") {
      setVoiceMortgageResults(null);
    }
  }, [location.pathname, setVoiceCardResults, setVoiceProjectResults, setVoiceMortgageResults]);

  const [wsUrl, setWsUrl] = useState(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${protocol}//${window.location.host}/api/ws`;
  });
  const [showConfig, setShowConfig] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>(ConnectionStatus.Idle);
  const [stats, setStats] = useState<AudioStatistics | null>(null);
  const [userMuted, setUserMuted] = useState(false);
  const [transcription, setTranscription] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const streamerRef = useRef<AudioStreamer | null>(null);
  const isStreamingRef = useRef(false);
  // Track pending function calls so we don't clear the audio buffer
  // when the follow-up response.created arrives after tool execution.
  const pendingFunctionCallRef = useRef(false);
  // Debounce timer for speech_started — avoids instant mute on echo blips.
  const speechFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Soft fade with debounce: delays the fade by 150ms so brief echo blips
  // (which trigger speech_started then speech_stopped quickly) don't
  // silence the assistant at all.
  const fadeOutAssistant = useCallback(() => {
    if (speechFadeTimerRef.current) return; // already scheduled
    speechFadeTimerRef.current = setTimeout(() => {
      streamerRef.current?.fadeIncoming(true);
      speechFadeTimerRef.current = null;
    }, 150);
  }, []);

  const cancelSpeechFade = useCallback(() => {
    if (speechFadeTimerRef.current) {
      clearTimeout(speechFadeTimerRef.current);
      speechFadeTimerRef.current = null;
    }
  }, []);

  const handleInterrupt = useCallback(() => {
    streamerRef.current?.cancelResponse(); // mutes + clears + sends cancel to backend
    setUserMuted(false);
    streamerRef.current?.muteOutgoing(false);
  }, []);

  const handleStart = async () => {
    setErrorMsg(null);
    if (streamerRef.current) await streamerRef.current.stop();
    setIsVoiceActive(true);
    setVoiceCardResults(null);
    setVoiceProjectResults(null);
    setVoiceMortgageResults(null);
    isStreamingRef.current = false;

    const wsUrlWithName = userName
      ? `${wsUrl}?name=${encodeURIComponent(userName)}`
      : wsUrl;

    const streamer = new AudioStreamer({
      websocketUrl: wsUrlWithName,
      targetSampleRate: 24000,
      bufferSize: 4096,
      onStatusChange: (s) => {
        setStatus(s);
        const streaming = s === ConnectionStatus.Streaming || s === ConnectionStatus.Connected;
        isStreamingRef.current = streaming;
        if (streaming) {
          setTimeout(() => {
            streamerRef.current?.sendEvent({
              current_page: locationRef.current.pathname,
              user_name: userName ?? "Cliente",
              cart: cartItems.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity })),
              catalog: cardCatalog.map((c) => ({ id: c.id, name: c.name, type: c.type, network: c.network, annualFee: c.annualFee })),
            });
          }, 800);
        }
      },
      onStats: (s) => setStats(s),
      onEvent: (data) => {
        if (!data?.$type) return;

        switch (data.$type) {
          case "response.audio_transcript.done":
            setTranscription(data.transcript);
            break;

          // ── Barge-in: user started speaking (may be echo) ──
          case "input_audio_buffer.speech_started":
            fadeOutAssistant(); // soft fade — no buffer clear, no data drop
            break;

          // ── Speech ended: cancel pending fade and restore audio ──
          case "input_audio_buffer.speech_stopped":
            cancelSpeechFade();
            streamerRef.current?.fadeIncoming(false);
            break;

          // ── New response: restore audio. Only clear buffer if this is NOT
          //    a follow-up response after a function call (where old audio
          //    from the announcement may still be playing back). ──
          case "response.created":
            cancelSpeechFade();
            if (!pendingFunctionCallRef.current) {
              streamerRef.current?.clearBuffer();
            }
            pendingFunctionCallRef.current = false;
            streamerRef.current?.fadeIncoming(false);
            break;

          // ── Tool arguments parsed: handle UI navigation tools ──
          case "response.function_call_arguments.done": {
            // Signal that the next response.created is a follow-up from this
            // function call — do NOT clear the playback buffer so the current
            // audio announcement finishes playing.
            pendingFunctionCallRef.current = true;

            let args: Record<string, string>;
            try { args = JSON.parse(data.arguments); } catch { break; }

            switch (data.name) {
              case "web_navigate_card":
                if (locationRef.current.pathname !== `/tarjeta/${args.cardId}`)
                  navigate(`/tarjeta/${args.cardId}`);
                break;
              case "web_navigate_project":
                if (locationRef.current.pathname !== `/proyecto/${args.projectId}`)
                  navigate(`/proyecto/${args.projectId}`);
                break;
              case "web_navigate_mortgage":
                if (locationRef.current.pathname !== `/credito-hipotecario/${args.mortgageId}`)
                  navigate(`/credito-hipotecario/${args.mortgageId}`);
                break;
              case "web_add_to_cart": {
                const card = cardCatalog.find((c) => c.id === args.id);
                if (card) addToCart(card);
                break;
              }
              case "web_remove_from_cart":
                removeFromCart(args.cardId);
                break;
              case "web_navigate_cart":
                navigate("/carrito");
                break;
              case "web_customize_card":
                if (locationRef.current.pathname === `/tarjeta/${args.cardId}`)
                  window.dispatchEvent(new CustomEvent("openCardCustomization"));
                else
                  navigate(`/tarjeta/${args.cardId}?customize=true`);
                break;
            }
            break;
          }

          // ── Tool execution finished: display results ──
          case "response.function_call_arguments.finished": {
            if (data.functionName === "get_cards") {
              const cards = Array.isArray(data.result) ? (data.result as DebitCard[]) : null;
              if (cards && cards.length > 0) {
                if (locationRef.current.pathname !== "/tarjetas") navigate("/tarjetas");
                setVoiceCardResults(cards);
              }
            }
            if (data.functionName === "get_projects") {
              const projects = Array.isArray(data.result) ? (data.result as ProjectItem[]) : null;
              if (projects && projects.length > 0) {
                if (locationRef.current.pathname !== "/proyectos") navigate("/proyectos");
                setVoiceProjectResults(projects);
              }
            }
            if (data.functionName === "get_mortgages") {
              const mortgages = Array.isArray(data.result) ? (data.result as MortgageItem[]) : null;
              if (mortgages && mortgages.length > 0) {
                if (locationRef.current.pathname !== "/creditos-hipotecarios") navigate("/creditos-hipotecarios");
                setVoiceMortgageResults(mortgages);
              }
            }
            break;
          }
        }
      },
      onError: (err) => {
        console.error(err);
        setErrorMsg(err.message);
        setStatus(ConnectionStatus.Error);
        setIsVoiceActive(false);
        isStreamingRef.current = false;
      },
    });

    streamerRef.current = streamer;
    await streamer.start();
  };

  const handleStop = async () => {
    if (streamerRef.current) {
      await streamerRef.current.stop();
      streamerRef.current = null;
    }
    setStatus(ConnectionStatus.Idle);
    setIsVoiceActive(false);
    isStreamingRef.current = false;
    setVoiceCardResults(null);
    setVoiceProjectResults(null);
    setVoiceMortgageResults(null);
  };

  const toggleUser = () => {
    const next = !userMuted;
    setUserMuted(next);
    streamerRef.current?.muteOutgoing(next);
  };

  // ── Context sync (debounced) ──
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  useEffect(() => {
    if (!isStreamingRef.current) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      streamerRef.current?.sendEvent({
        current_page: location.pathname,
        user_name: userName ?? "Cliente",
        cart: cartItems.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity })),
        catalog_filters: cardFilters,
      });
      debounceRef.current = null;
    }, 1000);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [location.pathname, cartItems, cardFilters, userName]);

  useEffect(() => { return () => { cancelSpeechFade(); streamerRef.current?.stop(); }; }, [cancelSpeechFade]);

  const isStreaming = status === ConnectionStatus.Streaming || status === ConnectionStatus.Connected;

  // ── Audio levels for visualizer ──
  const inDb = stats?.inboundLevelDbFS ?? -120;
  const outDb = stats?.outboundLevelDbFS ?? -120;
  const THRESHOLD = -45;
  let activeRole: "user" | "agent" = "agent";
  let activityLevel = -120;
  if (outDb > THRESHOLD) { activeRole = "user"; activityLevel = outDb; }
  else if (inDb > THRESHOLD) { activeRole = "agent"; activityLevel = inDb; }
  else { activityLevel = Math.max(inDb, outDb); }

  // ═══════════════════════════════════════════
  // IDLE SCREEN
  // ═══════════════════════════════════════════
  if (!isStreaming && status !== ConnectionStatus.Connecting) {
    return (
      <div className="relative w-full h-full rounded-2xl overflow-hidden">
        <div className="absolute inset-0">
          {chat?.backgroundImg && <img src={chat.backgroundImg} alt="" className="w-full h-full object-cover" />}
          <div className="absolute inset-0" style={{ background: "linear-gradient(125deg, #0a0e1a 0%, #0072bc 40%, #00c0cc 70%, #0a1020 100%)", opacity: 0.96 }} />
        </div>
        <div className="relative h-full flex flex-col justify-between p-8">
          <div className="flex-1" />
          <div className="space-y-6 absolute top-2/5">
            <div className="w-16 h-16 rounded-full bg-theme-secondary flex items-center justify-center">
              <Bot size={32} className="text-white" />
            </div>
            <h2 className="font-museo text-3xl lg:text-[32px] font-medium text-white leading-[42px] tracking-[-1.12px] max-w-[339px]">
              {userName ? `Hola, ${userName.split(" ")[0]}` : "tu asesora financiera, contigo"}
            </h2>
            {userName && <p className="text-white/60 font-inter text-base">Estoy aquí para ayudarte a elegir tu tarjeta ideal</p>}
          </div>

          {errorMsg && (
            <div className="bg-red-500/30 border border-red-500/50 text-red-200 p-4 rounded-xl text-sm flex gap-3 items-start">
              <AlertCircle size={18} className="shrink-0 mt-0.5" />
              <div className="flex-1 break-all"><p className="font-bold mb-1">Error de conexión</p>{errorMsg}</div>
            </div>
          )}

          <div className="flex justify-center pt-4 pb-4">
            <button onClick={() => setShowConfig(!showConfig)} className="text-gray-300 hover:text-gray-400 flex items-center gap-1 text-xs uppercase tracking-widest font-bold cursor-pointer">
              <Settings size={12} /> Configuración
            </button>
          </div>
          {(showConfig || errorMsg) && (
            <div className="animate-in fade-in slide-in-from-top-2">
              <label className="block text-xs text-gray-400 mb-1 ml-1">WebSocket URL</label>
              <input type="text" value={wsUrl} onChange={(e) => setWsUrl(e.target.value)} className="bg-gray-800 border border-gray-700 text-gray-300 text-sm rounded-lg focus:ring-teal-500 focus:border-teal-500 block w-full p-3 font-mono" placeholder="ws://localhost:5001/ws" />
            </div>
          )}
          <div className="mt-auto pt-12 space-y-4">
            <button onClick={handleStart} className="inline-flex items-center justify-center gap-1 px-6 py-2 bg-white text-theme-dark font-inter text-lg font-semibold rounded-full hover:bg-opacity-90 transition-all w-fit h-12 cursor-pointer">
              Consultar con Camila <ArrowRight className="w-6 h-6 text-theme-dark" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════
  // ACTIVE CALL SCREEN
  // ═══════════════════════════════════════════
  return (
    <div className="relative w-full h-full rounded-2xl overflow-hidden p-8 flex flex-col justify-between">
      <div className="absolute inset-0 -z-1">
        <div className="absolute inset-0" style={{ background: "linear-gradient(125deg, #0a0e1a 0%, #0072bc 40%, #00c0cc 70%, #0a1020 100%)" }} />
      </div>

      <div>
        <div className="flex justify-between items-start">
          <div className="space-y-6">
            <div className="w-16 h-16 rounded-full bg-theme-secondary flex items-center justify-center">
              <Bot size={32} className="text-white" />
            </div>
            <h2 className="font-museo text-3xl font-medium text-white leading-[42px] tracking-[-1.12px] max-w-[339px]">
              {userName ? `Hola, ${userName.split(" ")[0]}` : "tu asesora financiera, contigo"}
            </h2>
          </div>
          {status === "connecting" && <span className="text-xs font-mono text-yellow-400 animate-pulse uppercase tracking-wider">Conectando...</span>}
        </div>

        <div className="mt-10 h-16 flex items-center justify-center">
          <Visualizer db={activityLevel} active={true} role={activeRole} />
        </div>

        <div className="mt-10 max-h-90 overflow-y-auto text-center text-lg md:text-xl leading-relaxed text-gray-400 max-w-lg font-medium">
          {transcription ? <p key={transcription} className="animate-fadeIn">{transcription}</p> : <p>...</p>}
        </div>
      </div>

      {/* ── Bottom controls ── */}
      <div className="flex justify-between items-center gap-6 z-10">
        <button
          onClick={handleInterrupt}
          className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center text-white hover:bg-amber-500/30 hover:text-amber-200 transition-colors cursor-pointer"
          title="Detener respuesta"
        >
          <Hand size={20} />
        </button>

        <button
          onClick={toggleUser}
          className={`w-16 h-16 rounded-full flex items-center justify-center transition-all transform hover:scale-105 shadow-xl cursor-pointer ${
            userMuted
              ? "bg-red-500 text-white shadow-red-900/20"
              : activeRole === "user"
                ? "bg-white text-gray-900 shadow-white/40 ring-4 ring-white/20"
                : "bg-gray-100 text-gray-900 shadow-white/10"
          }`}
        >
          {userMuted ? <MicOff size={28} /> : <Mic size={28} />}
        </button>

        <button
          onClick={handleStop}
          className="w-12 h-12 rounded-full bg-white/10 backdrop-blur-sm flex items-center justify-center text-white hover:bg-red-500/20 hover:text-red-200 transition-colors cursor-pointer"
          title="Terminar conversación"
        >
          <X size={20} />
        </button>
      </div>
    </div>
  );
};

export default AzVoiceAssistant;
