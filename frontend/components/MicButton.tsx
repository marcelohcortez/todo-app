"use client";

import { useEffect, useRef, useState } from "react";
import { Mic } from "lucide-react";
import { Capacitor, type PluginListenerHandle } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

// The Web Speech API is not in every TypeScript DOM lib, so the parts we use are typed here.
interface SpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechEvent {
  results: ArrayLike<SpeechResult>;
}
interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: SpeechEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access was blocked. Allow it in your browser settings.",
  "service-not-allowed": "Speech recognition is not allowed in this browser.",
  network: "Speech recognition needs a network connection.",
};

const NATIVE_ERROR_MICROPHONE = "Microphone access was blocked. Allow it in the app's settings.";

// Only one microphone listens at a time. This stops whichever is listening now.
let stopActive: (() => void) | null = null;

interface Props {
  // Which field this fills, when a form has more than one microphone ("title").
  target?: string;
  // Called when recognition starts, so the caller can keep any text already typed.
  onStart: () => void;
  // The full transcript so far for this recording.
  onResult: (transcript: string) => void;
  onError: (message: string) => void;
}

// Microphone button that turns speech into text. Hidden where speech recognition is unavailable.
// Desktop and mobile browsers use the Web Speech API. The Android app uses the native speech
// recognizer through the Capacitor plugin, because the Android WebView has no Web Speech API.
export default function MicButton({ target, onStart, onResult, onError }: Props) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const nativeListeners = useRef<PluginListenerHandle[]>([]);

  useEffect(() => {
    let cancelled = false;
    if (Capacitor.isNativePlatform()) {
      SpeechRecognition.available()
        .then((r) => !cancelled && setSupported(r.available))
        .catch(() => !cancelled && setSupported(false));
    } else {
      setSupported(getRecognitionCtor() !== null);
    }
    return () => {
      cancelled = true;
      recRef.current?.abort();
      if (Capacitor.isNativePlatform()) {
        SpeechRecognition.stop().catch(() => {});
        nativeListeners.current.forEach((l) => l.remove());
        nativeListeners.current = [];
      }
    };
  }, []);

  function startBrowser() {
    const Ctor = getRecognitionCtor();
    if (!Ctor) return;

    onError("");
    const rec = new Ctor();
    rec.lang = navigator.language || "en-US";
    rec.continuous = false;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let transcript = "";
      for (let i = 0; i < e.results.length; i++) transcript += e.results[i][0].transcript;
      onResult(transcript.trim());
    };
    rec.onerror = (e) => {
      if (e.error !== "no-speech" && e.error !== "aborted") {
        onError(ERRORS[e.error] ?? "Voice input failed. Try again.");
      }
    };
    rec.onend = () => {
      recRef.current = null;
      setListening(false);
    };

    stopActive?.();
    stopActive = () => rec.abort();

    onStart();
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function startNative() {
    onError("");
    const permission = await SpeechRecognition.requestPermissions();
    if (permission.speechRecognition !== "granted") {
      onError(NATIVE_ERROR_MICROPHONE);
      return;
    }

    // The Android recognizer is shared, so the other field must stop hearing it before this one starts.
    stopActive?.();

    // Partial results arrive as events while listening; each event holds the whole utterance so far.
    const partial = await SpeechRecognition.addListener("partialResults", (data) => {
      onResult((data.matches?.[0] ?? "").trim());
    });
    const stopped = await SpeechRecognition.addListener("listeningState", (data) => {
      if (data.status === "stopped") {
        nativeListeners.current.forEach((l) => l.remove());
        nativeListeners.current = [];
        setListening(false);
      }
    });
    nativeListeners.current = [partial, stopped];
    stopActive = () => {
      nativeListeners.current.forEach((l) => l.remove());
      nativeListeners.current = [];
      setListening(false);
      SpeechRecognition.stop().catch(() => {});
    };

    onStart();
    setListening(true);
    try {
      await SpeechRecognition.start({
        language: navigator.language || "en-US",
        maxResults: 1,
        partialResults: true,
        popup: false,
      });
    } catch {
      nativeListeners.current.forEach((l) => l.remove());
      nativeListeners.current = [];
      setListening(false);
      onError("Voice input failed. Try again.");
    }
  }

  function toggle() {
    if (listening) {
      if (Capacitor.isNativePlatform()) {
        SpeechRecognition.stop().catch(() => {});
      } else {
        recRef.current?.stop();
      }
      return;
    }
    if (Capacitor.isNativePlatform()) {
      void startNative();
    } else {
      startBrowser();
    }
  }

  if (!supported) return null;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={`${listening ? "Stop" : "Start"} voice input${target ? ` for ${target}` : ""}`}
      aria-pressed={listening}
      className={
        "inline-flex min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] shrink-0 items-center justify-center rounded-xl transition-colors " +
        (listening
          ? "animate-pulse bg-[#DC2626]/10 dark:bg-[#F87171]/15 text-[#DC2626] dark:text-[#FCA5A5]"
          : "text-[#646B7D] dark:text-[#788096] hover:text-[#11131A] dark:hover:text-[#F4F5F8] hover:bg-black/[0.04] dark:hover:bg-white/[0.04]")
      }
    >
      <Mic className="w-4 h-4" />
    </button>
  );
}
