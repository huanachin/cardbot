/* eslint-disable @typescript-eslint/no-explicit-any */

/*
  AudioStreamer.ts — Optimized single-file TypeScript module for low-latency voice streaming.
*/

export type LogType = 'info' | 'success' | 'error' | 'data';

export enum ConnectionStatus {
  Idle = 'idle',
  Connecting = 'connecting',
  Connected = 'connected',
  Streaming = 'streaming',
  Closing = 'closing',
  Closed = 'closed',
  Error = 'error',
}

export interface AudioStatistics {
  bytesSent: number;
  bytesReceived: number;
  packetsSent: number;
  packetsReceived: number;
  outboundLevelDbFS: number;
  inboundLevelDbFS: number;
  bufferLevelMs: number; // Current depth of player jitter buffer
  uptimeSec: number;
}

export interface AudioStreamerConfig {
  websocketUrl: string;
  connectionTimeout?: number; // ms, default 5000
  targetSampleRate?: number;  // default 24000
  bufferSize?: number;        // default 4096
  onStatusChange?: (status: ConnectionStatus) => void;
  onLog?: (message: string, type: LogType) => void;
  onStats?: (stats: AudioStatistics) => void;
  onEvent?: (eventData: any) => void;
  onError?: (error: Error) => void;
}

export class AudioStreamer {
  private cfg: Required<Pick<AudioStreamerConfig, 'websocketUrl' | 'connectionTimeout' | 'targetSampleRate' | 'bufferSize'>>;

  // Callbacks
  private onStatusChange?: AudioStreamerConfig['onStatusChange'];
  private onLog?: AudioStreamerConfig['onLog'];
  private onStats?: AudioStreamerConfig['onStats'];
  private onEvent?: AudioStreamerConfig['onEvent'];
  private onError?: AudioStreamerConfig['onError'];

  // WebSocket
  private ws?: WebSocket;
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private wsOpenPromise?: Promise<void>;

  // Audio
  private ac?: AudioContext;
  private mediaStream?: MediaStream;
  private micNode?: AudioWorkletNode;
  private playerNode?: AudioWorkletNode;
  private playerGain?: GainNode;
  private micUrl?: string;
  private playerUrl?: string;

  // State
  private startedAt = 0;
  private _outMuted = false;
  private _inMuted = false;
  private hasReceivedFirstChunk = false;

  // Stats tracking
  private bytesSent = 0;
  private bytesRecv = 0;
  private pktsSent = 0;
  private pktsRecv = 0;
  private outDb = -120;
  private inDb = -120;
  private bufferMs = 0;
  private statsTimer?: number;

  constructor(config: AudioStreamerConfig) {
    this.cfg = {
      websocketUrl: config.websocketUrl,
      connectionTimeout: config.connectionTimeout ?? 50000,
      targetSampleRate: config.targetSampleRate ?? 24000,
      bufferSize: config.bufferSize ?? 4096,
    };
    this.onStatusChange = config.onStatusChange;
    this.onLog = config.onLog;
    this.onStats = config.onStats;
    this.onEvent = config.onEvent;
    this.onError = config.onError;
  }

  // ———————————— Public API ————————————

  async start(): Promise<void> {
    if (this.ws || this.ac) await this.stop();

    // CRITICAL: Initialize AudioContext immediately to capture user gesture.
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      this.ac = new AudioContextClass({ latencyHint: 'interactive' });
      if (this.ac.state === 'suspended') {
        await this.ac.resume();
        this._log('AudioContext resumed', 'info');
      }
    } catch (e: any) {
      this._err(new Error(`AudioContext Init Failed: ${e.message}`));
      return;
    }

    this.startedAt = performance.now();
    this.hasReceivedFirstChunk = false;
    this._status(ConnectionStatus.Connecting);

    try {
      await this.connectWebSocket();
      this._status(ConnectionStatus.Connected);

      // Setup the graph now that we have the connection
      await this.setupAudio();
      this._status(ConnectionStatus.Streaming);

      // Reset stats
      this.bytesSent = 0; this.bytesRecv = 0;
      this.pktsSent = 0; this.pktsRecv = 0;

      this.statsTimer = window.setInterval(() => this.emitStats(), 100);
    } catch (e: any) {
      this._err(e);
      await this.stop();
    }
  }

  async stop(): Promise<void> {
    this._status(ConnectionStatus.Closing);
    if (this.statsTimer) clearInterval(this.statsTimer);

    this.teardownAudio();

    if (this.ws) {
      this.ws.onclose = null; // prevent redundant events
      this.ws.onerror = null;
      this.ws.close();
      this.ws = undefined;
    }
    this._status(ConnectionStatus.Closed);
  }

  muteOutgoing(mute: boolean) {
    this._outMuted = mute;
    this.micNode?.port.postMessage({ type: 'mute', mute });
    this._log(`Microphone ${mute ? 'muted' : 'unmuted'}`, 'info');
  }

  muteIncoming(mute: boolean) {
    this._inMuted = mute;
    if (mute) {
      // Muting: clear buffer first so no stale audio plays on unmute
      this.playerNode?.port.postMessage({ type: 'clear' });
    }
    this.playerNode?.port.postMessage({ type: 'mute', mute });
    if (this.playerGain) {
      this.playerGain.gain.value = mute ? 0 : 1.0;
    }
  }

  /** Fade gain without clearing buffer or dropping incoming audio.
   *  Used for speech_started (may be echo) — reversible without data loss. */
  fadeIncoming(silent: boolean) {
    if (this.playerGain) {
      this.playerGain.gain.value = silent ? 0 : 1.0;
    }
  }

  clearBuffer() {
    this.playerNode?.port.postMessage({ type: 'clear' });
  }

  cancelResponse() {
    // 1. Stop playback and clear buffer immediately
    this._inMuted = true;
    this.playerNode?.port.postMessage({ type: 'clear' });
    this.playerNode?.port.postMessage({ type: 'mute', mute: true });
    if (this.playerGain) this.playerGain.gain.value = 0;
    // 2. Tell backend to cancel Azure response
    this.sendEvent({ type: 'cancel_response' });
  }

  // ———————————— Internals ————————————

  private async connectWebSocket(): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Connection timeout')), this.cfg.connectionTimeout);

      try {
        this.ws = new WebSocket(this.cfg.websocketUrl);
        this.ws.binaryType = 'arraybuffer';

        this.ws.onopen = () => {
          clearTimeout(timer);
          this._log('WebSocket connected', 'success');
          resolve();
        };

        this.ws.onerror = () => {
          clearTimeout(timer);
          reject(new Error('WebSocket error'));
        };

        this.ws.onclose = (e) => {
          this._log(`WebSocket closed remote (Code: ${e.code})`, 'info');
          this.stop();
        };

        this.ws.onmessage = (ev) => this.handleMessage(ev);
      } catch (e) {
        reject(e);
      }
    });
  }

  private handleMessage(ev: MessageEvent) {
    const data = ev.data;

    // 1. Binary Audio Data — drop entirely when muted (don't buffer stale audio)
    if (data instanceof ArrayBuffer) {
      this.pktsRecv++;
      this.bytesRecv += data.byteLength;
      if (this._inMuted) return; // discard, don't push to buffer
      this.playerNode?.port.postMessage({ type: 'push', buffer: data }, [data]);
      return;
    }

    // 2. JSON Control Messages
    if (typeof data === 'string') {
      try {
        const obj = JSON.parse(data);
        this.onEvent?.(obj);
      } catch { /* ignore */ }
    }
  }

  private async setupAudio(): Promise<void> {
    if (!this.ac) return; // Should be created in start()

    // Create Blob URLs for worklets
    this.micUrl = this.createMicWorkletURL();
    this.playerUrl = this.createPlayerWorkletURL();

    await Promise.all([
      this.ac.audioWorklet.addModule(this.micUrl),
      this.ac.audioWorklet.addModule(this.playerUrl),
    ]);

    // 1. Setup Microphone
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        }
      });

      const source = this.ac.createMediaStreamSource(this.mediaStream);
      this.micNode = new AudioWorkletNode(this.ac, 'mic-processor', {
        processorOptions: {
          targetSampleRate: this.cfg.targetSampleRate,
          bufferSize: this.cfg.bufferSize,
        },
      });

      this.micNode.port.onmessage = (e) => {
        const msg = e.data;
        if (msg.type === 'chunk') {
          if (!this.hasReceivedFirstChunk) {
            this.hasReceivedFirstChunk = true;
            this._log('Mic: First audio chunk generated', 'info');
          }
          if (!this._outMuted) {
            this.sendData(msg.buffer);
          }
        } else if (msg.type === 'level') {
          this.outDb = msg.db;
        } else if (msg.type === 'log') {
          this._log(`MicWorklet: ${msg.msg}`, 'error');
        }
      };
      source.connect(this.micNode);

      // Keep mic alive
      const silentGain = this.ac.createGain();
      silentGain.gain.value = 0;
      this.micNode.connect(silentGain);
      silentGain.connect(this.ac.destination);
    } catch (err: any) {
      this._log(`Microphone setup failed: ${err.message}`, 'error');
    }

    // 2. Setup Player
    this.playerNode = new AudioWorkletNode(this.ac, 'player-processor', {
      numberOfInputs: 0,
      outputChannelCount: [1],
      processorOptions: {
        targetSampleRate: this.cfg.targetSampleRate,
      }
    });

    // Catch crashes
    this.playerNode.onprocessorerror = (err) => {
      this._log(`PlayerWorklet crashed!`, 'error');
      console.error(err);
    };

    this.playerGain = this.ac.createGain();
    this.playerGain.gain.value = 1.0;

    this.playerNode.port.onmessage = (e) => {
      if (e.data.type === 'level') this.inDb = e.data.db;
      if (e.data.type === 'stats') this.bufferMs = e.data.bufferMs;
      if (e.data.type === 'log') this._log(`Player: ${e.data.msg}`, 'info');
    };

    this.playerNode.connect(this.playerGain);
    this.playerGain.connect(this.ac.destination);
  }

  private teardownAudio() {
    try {
      this.micNode?.disconnect();
      this.playerNode?.disconnect();
      this.playerGain?.disconnect();
      this.mediaStream?.getTracks().forEach(t => t.stop());
      // Don't close AC, just suspend or let it be, as re-opening might need gesture again
      // But for clean stop/start, we close it.
      this.ac?.close();

      if (this.micUrl) URL.revokeObjectURL(this.micUrl);
      if (this.playerUrl) URL.revokeObjectURL(this.playerUrl);
    } catch (e) { console.warn('Cleanup warning', e); }

    this.micNode = undefined;
    this.playerNode = undefined;
    this.playerGain = undefined;
    this.mediaStream = undefined;
    this.ac = undefined;
    this.micUrl = undefined;
    this.playerUrl = undefined;
  }

  private sendData(data: ArrayBuffer) {
    if (this.ws && this.ws.readyState === 1) {
      try {
        if (data.byteLength > 0) {
          this.ws.send(data);
          this.pktsSent++;
          this.bytesSent += data.byteLength;
          if (this.pktsSent <= 5) {
            this._log(`Sent outgoing packet #${this.pktsSent} (${data.byteLength} bytes)`, 'data');
          }
        }
      } catch (e: any) {
        this._log(`Send failed: ${e.message}`, 'error');
      }
    }
  }

  private emitStats() {
    const uptimeSec = (performance.now() - this.startedAt) / 1000;
    const stats: AudioStatistics = {
      bytesSent: this.bytesSent,
      bytesReceived: this.bytesRecv,
      packetsSent: this.pktsSent,
      packetsReceived: this.pktsRecv,
      outboundLevelDbFS: this.outDb,
      inboundLevelDbFS: this.inDb,
      bufferLevelMs: this.bufferMs,
      uptimeSec,
    };
    this.onStats?.(stats);
  }

  private _status(s: ConnectionStatus) { this.onStatusChange?.(s); }
  private _log(m: string, t: LogType) { this.onLog?.(m, t); }
  private _err(e: Error) { this.onError?.(e); this._log(e.message, 'error'); }

  public sendEvent(data: any): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        const payload = JSON.stringify(data);
        this.ws.send(payload);
        this._log(`Sent event: ${JSON.stringify(data)}`, 'data');
      } catch (e: any) {
        this._log(`Failed to send event: ${e.message}`, 'error');
      }
    } else {
      this._log('Cannot send event, WebSocket not ready', 'error');
    }
  }

  // ———————————— Optimized Worklets ————————————

  private createMicWorkletURL(): string {
    const code = `
      class MicProcessor extends AudioWorkletProcessor {
        constructor(options) {
          super();
          const opts = options.processorOptions || {};
          this.targetRate = opts.targetSampleRate || 24000;
          this.chunkSize = opts.bufferSize || 2048;
          this.buffer = new Float32Array(this.chunkSize); 
          this.writeIdx = 0;
          this.phase = 0;
          this.muted = false;
          this.port.onmessage = (e) => {
            if (e.data.type === 'mute') this.muted = e.data.mute;
          };
        }

        process(inputs) {
          try {
            const input = inputs[0];
            if (!input || !input.length || !input[0]) return true;
            const inCh = input[0];
            const currentRate = sampleRate || 48000;
            const ratio = currentRate / this.targetRate; 
            if (!ratio || ratio <= 0) return true;

            while (this.phase < inCh.length) {
              const start = Math.floor(this.phase);
              const end = Math.floor(this.phase + ratio);
              const safeEnd = Math.min(end, inCh.length);
              let sum = 0;
              let count = 0;
              for(let i = start; i < safeEnd; i++) { sum += inCh[i]; count++; }
              const val = count > 0 ? sum / count : (inCh[start] || 0);
              
              if (this.writeIdx < this.chunkSize) {
                  this.buffer[this.writeIdx] = !this.muted ? val : 0;
                  this.writeIdx++;
              }
              if (this.writeIdx >= this.chunkSize) {
                this.flush();
                this.writeIdx = 0;
              }
              this.phase += ratio;
            }
            this.phase -= inCh.length;
            if (currentTime % 0.05 < 0.005) this.calculateLevel(inCh);
          } catch(e) {
            this.port.postMessage({ type: 'log', msg: e.toString() });
          }
          return true;
        }

        flush() {
          const int16 = new Int16Array(this.chunkSize);
          for (let i = 0; i < this.chunkSize; i++) {
             let s = Math.max(-1, Math.min(1, this.buffer[i]));
             int16[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
          }
          this.port.postMessage({ type: 'chunk', buffer: int16.buffer }, [int16.buffer]);
        }

        calculateLevel(pcm) {
           let sum = 0;
           for(let i=0; i<pcm.length; i+=5) sum += pcm[i]*pcm[i];
           const rms = Math.sqrt(sum / (pcm.length/5));
           const db = rms > 0 ? 20 * Math.log10(rms) : -120;
           this.port.postMessage({ type: 'level', db });
        }
      }
      registerProcessor('mic-processor', MicProcessor);
    `;
    return URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
  }

  private createPlayerWorkletURL(): string {
    const code = `
      class PlayerProcessor extends AudioWorkletProcessor {
        constructor(options) {
          super();
          const opts = options.processorOptions || {};
          this.sourceRate = opts.targetSampleRate || 24000;
          
          // Physical Capacity: 60 seconds (Deep Buffer)
          // We allocate a large buffer to handle bursts (e.g. 12s sent in 1s)
          // without having to drop future audio. 
          // 60s * 24000 * 4 bytes = ~5.7 MB RAM, which is safe.
          const bufferSize = opts.bufferSize || (this.sourceRate * 60); 
          this.buffer = new Float32Array(bufferSize);
          this.readIdx = 0;
          this.writeIdx = 0;
          this.available = 0;
          this.capacity = bufferSize;
          
          this.muted = false;
          this.phase = 0; 
          
          // --- Jitter Buffer ---
          // Minimum data required before starting playback.
          // 200ms absorbs network jitter and burst delays from the relay loop.
          this.minBuffer = Math.floor(this.sourceRate * 0.2);
          this.buffering = true;
          
          this.port.onmessage = (e) => {
            if (e.data.type === 'push') {
              this.push(e.data.buffer);
            } else if (e.data.type === 'mute') {
              this.muted = e.data.mute;
            } else if (e.data.type === 'clear') {
              this.readIdx = this.writeIdx;
              this.available = 0;
              this.buffering = true;
              this.port.postMessage({ type: 'log', msg: 'Buffer cleared manually.' });
            }
          };
        }

        push(arrayBuffer) {
          const dv = new DataView(arrayBuffer);
          const len = Math.floor(dv.byteLength / 2); 
          
          // 1. Physical Overflow Protection
          // If the buffer is absolutely full (60s), we must make room.
          // We drop the OLDEST data (at readIdx) to accept the NEWEST data.
          if (this.available + len > this.capacity) {
             const dropAmount = (this.available + len) - this.capacity;
             this.readIdx = (this.readIdx + dropAmount) % this.capacity;
             this.available -= dropAmount;
             // Only log significant drops
             if (dropAmount > this.sourceRate) {
                const s = (dropAmount / this.sourceRate).toFixed(1);
                this.port.postMessage({ type: 'log', msg: 'Buffer loop (60s). Dropped oldest ' + s + 's.' });
             }
          }

          // 2. Write to Ring Buffer
          for (let i = 0; i < len; i++) {
            const s = dv.getInt16(i * 2, true); 
            const f = s < 0 ? s / 0x8000 : s / 0x7FFF;
            this.buffer[this.writeIdx] = f;
            this.writeIdx = (this.writeIdx + 1) % this.capacity;
          }
          this.available += len;
          
          // 3. Resume if we have enough data
          if (this.buffering && this.available > this.minBuffer) {
             this.buffering = false;
             const ms = Math.floor((this.minBuffer / this.sourceRate) * 1000);
             this.port.postMessage({ type: 'log', msg: 'Buffering complete (' + ms + 'ms), playing.' });
          }
        }

        process(inputs, outputs) {
          const output = outputs[0];
          const ch = output[0];
          if (!ch) return true;
          
          const currentRate = sampleRate || 48000;
          const ratio = this.sourceRate / currentRate; 
          
          // Underrun detection
          if (this.available < 1) { 
            if (!this.buffering) {
               this.buffering = true;
               this.port.postMessage({ type: 'log', msg: 'Underrun! Rebuffering.' });
            }
            ch.fill(0);
            return true;
          }
          
          if (this.buffering) {
            ch.fill(0);
            return true;
          }

          if (this.muted) {
            ch.fill(0);
            return true;
          }

          // Resampling & Read
          for (let i = 0; i < ch.length; i++) {
            if (this.available < 1) {
              if (!this.muted) ch[i] = 0;
              continue;
            }

            const idxA = this.readIdx;
            const valA = this.buffer[idxA];
            
            // Linear Interpolation for Resampling
            let val = valA;
            if (this.available > 1) {
                const idxB = (this.readIdx + 1) % this.capacity;
                const valB = this.buffer[idxB]; 
                val = valA + (valB - valA) * this.phase;
            }

            if (!this.muted) {
               ch[i] = val;
            }

            this.phase += ratio;
            while (this.phase >= 1.0) {
              this.phase -= 1.0;
              this.readIdx = (this.readIdx + 1) % this.capacity;
              this.available--;
              if (this.available === 0) break; 
            }
            if (this.available === 0 && this.phase >= 1.0) break;
          }
          
          if (currentTime % 0.2 < 0.01) {
             const ms = (this.available / this.sourceRate) * 1000;
             // Calculate Level (Sparse sampling)
             let sum = 0;
             let cnt = 0;
             for(let i=0; i<ch.length; i+=10) { sum+=ch[i]*ch[i]; cnt++; }
             const rms = Math.sqrt(sum / (cnt||1));
             const db = rms > 0 ? 20 * Math.log10(rms) : -120;
             
             this.port.postMessage({ type: 'stats', bufferMs: ms });
             this.port.postMessage({ type: 'level', db });
          }
          return true;
        }
      }
      registerProcessor('player-processor', PlayerProcessor);
    `;
    return URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
  }
}
