
import React from 'react';

interface VisualizerProps {
  db: number; // dB value roughly -60 to 0
  active: boolean;
  role?: 'user' | 'agent'; // user = white, agent = teal
}

const Visualizer: React.FC<VisualizerProps> = ({ db, active, role = 'agent' }) => {
  // Convert dB to a 0-1 scale for animation height
  // Assumes usable range is approx -50dB to 0dB
  const normalized = Math.max(0, (db + 50) / 50);
  
  // We'll create 5 bars. We want them to wave slightly differently to look organic.
  // We use the normalized volume as a base multiplier.
  const bars = [0.6, 1.0, 0.8, 1.0, 0.6]; // Relative height scales for the wave shape
  
  // Color determination
  const barColor = role === 'agent' 
    ? 'bg-teal-400 shadow-[0_0_10px_rgba(45,212,191,0.5)]' 
    : 'bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)]';

  return (
    <div className="flex items-center justify-center gap-1.5 h-12">
      {bars.map((scale, i) => {
        // Calculate dynamic height based on volume + static scale
        // Min height 4px (approx 10%) so they don't disappear completely
        let heightPercent = active ? Math.max(10, normalized * scale * 100) : 10;
        
        // Add some randomness/noise if active so it feels alive
        if (active && normalized > 0.1) {
            heightPercent *= 0.8 + Math.random() * 0.4;
        }

        return (
          <div
            key={i}
            className={`w-1.5 rounded-full transition-all duration-75 ease-out ${barColor}`}
            style={{ 
              height: `${Math.min(100, heightPercent)}%`,
              opacity: active ? 1 : 0.5
            }}
          />
        );
      })}
    </div>
  );
};

export default Visualizer;
