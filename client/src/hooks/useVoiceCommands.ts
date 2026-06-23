/**
 * useVoiceCommands — listens for voice control commands while TTS is active.
 * Recognized commands: "stop", "pause", "repeat", "slower", "faster", "speed up", "slow down"
 */
import { useEffect, useRef } from 'react';
import { toast } from 'sonner';

export interface VoiceCommandHandlers {
  onStop?: () => void;
  onRepeat?: () => void;
  onSlower?: () => void;
  onFaster?: () => void;
}

const COMMAND_PHRASES: Record<string, keyof VoiceCommandHandlers> = {
  stop: 'onStop',
  pause: 'onStop',
  'stop reading': 'onStop',
  'stop talking': 'onStop',
  repeat: 'onRepeat',
  'say that again': 'onRepeat',
  'repeat that': 'onRepeat',
  slower: 'onSlower',
  'slow down': 'onSlower',
  'speak slower': 'onSlower',
  faster: 'onFaster',
  'speed up': 'onFaster',
  'speak faster': 'onFaster',
};

export function useVoiceCommands(
  enabled: boolean,
  handlers: VoiceCommandHandlers,
) {
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const restartRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handlersRef = useRef(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled) {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      if (restartRef.current) clearTimeout(restartRef.current);
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-US';

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join('')
        .toLowerCase()
        .trim();

      for (const [phrase, handlerKey] of Object.entries(COMMAND_PHRASES)) {
        if (transcript.includes(phrase)) {
          const handler = handlersRef.current[handlerKey];
          if (handler) {
            handler();
            const labels: Record<keyof VoiceCommandHandlers, string> = {
              onStop: '⏹ Stopped',
              onRepeat: '🔁 Repeating',
              onSlower: '🐢 Slowing down',
              onFaster: '⚡ Speeding up',
            };
            toast.info(labels[handlerKey] ?? 'Command recognized');
          }
          break;
        }
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      if (event.error === 'no-speech' || event.error === 'aborted') return;
    };

    recognition.onend = () => {
      if (enabled) {
        restartRef.current = setTimeout(() => {
          try { recognition.start(); } catch { /* ignore */ }
        }, 500);
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
    } catch { /* ignore */ }

    return () => {
      if (restartRef.current) clearTimeout(restartRef.current);
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, [enabled]);
}
