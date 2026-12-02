import React, { FormEvent, useEffect, useRef, useState } from 'react';
import { Bot, Loader2, Send, Volume2, VolumeX, X } from 'lucide-react';
import { AssistantChatMessage, sendAssistantMessage, streamAssistantSpeech } from '../api.ts';
import { Language } from '../types.ts';
import animatedAvatarUrl from '../gif/animated.mp4';

interface PortalAssistantProps {
  language: Language;
  isAuthOpen: boolean;
}

interface ChatMessage extends AssistantChatMessage {
  speechLocale?: 'fil-PH' | 'en-US';
}

const isFilipinoText = (text: string) =>
  /\b(ako|ikaw|ang|ng|mga|sa|ko|po|ba|hindi|oo|salamat|paano|ano|saan|kailangan|kamusta|kumusta|paki|puwede|pwede|wala|ito|naman)\b/i.test(text);

const cleanSpeechText = (text: string) =>
  text
    .replace(/^\s*\**\s*\(?\s*(?:note|paalala)\s*:\s*/i, '')
    .replace(/\*+/g, '')
    .replace(/[()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const ResidentMascot: React.FC<{ className?: string }> = ({ className }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d', { willReadFrequently: true });
    if (!video || !canvas || !context) {
      setVideoFailed(true);
      return;
    }

    let frameId = 0;
    let lastVideoTime = -1;
    const renderFrame = () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && video.currentTime !== lastVideoTime) {
        const cropWidth = Math.min(video.videoWidth, video.videoHeight * 0.9);
        const cropX = (video.videoWidth - cropWidth) / 2;
        context.drawImage(video, cropX, 0, cropWidth, video.videoHeight, 0, 0, canvas.width, canvas.height);

        const frame = context.getImageData(0, 0, canvas.width, canvas.height);
        const pixels = frame.data;
        for (let pixel = 0; pixel < pixels.length; pixel += 4) {
          const red = pixels[pixel];
          const green = pixels[pixel + 1];
          const blue = pixels[pixel + 2];
          const greenDominance = green - Math.max(red, blue);

          if (green > 80 && green > red * 1.12 && green > blue * 1.18) {
            const opacity = Math.max(0, Math.min(1, (48 - greenDominance) / 28));
            pixels[pixel + 3] = Math.round(pixels[pixel + 3] * opacity);
          }
        }
        context.putImageData(frame, 0, 0);
        lastVideoTime = video.currentTime;
      }

      frameId = window.requestAnimationFrame(renderFrame);
    };

    video.play().catch(() => setVideoFailed(true));
    frameId = window.requestAnimationFrame(renderFrame);
    return () => window.cancelAnimationFrame(frameId);
  }, []);

  if (!videoFailed) {
    return (
      <>
        <video
          ref={videoRef}
          src={animatedAvatarUrl}
          className="pointer-events-none absolute h-px w-px opacity-0"
          autoPlay
          loop
          muted
          playsInline
          onError={() => setVideoFailed(true)}
          aria-hidden="true"
        />
        <canvas
          ref={canvasRef}
          width={224}
          height={252}
          className={`${className ?? ''} object-contain`}
          role="img"
          aria-label="Barangay resident helper"
        />
      </>
    );
  }

  return (
    <svg
      viewBox="0 0 72 88"
      className={className}
      role="img"
      aria-label="Barangay resident helper"
    >
      <ellipse cx="36" cy="82" rx="25" ry="4" fill="#0f3f80" opacity=".12" />
      <path d="M13 78c1-16 8-24 23-24s22 8 23 24H13Z" fill="#177245" />
      <path d="M29 52h14v14H29z" fill="#eab08e" />
      <ellipse cx="36" cy="34" rx="20" ry="23" fill="#f3c7a6" />
      <path d="M16 33c-2-17 8-27 21-27 14 0 22 9 20 25-4-1-8-4-11-8-7 6-16 9-30 10Z" fill="#38251f" />
      <path d="M17 33c2 5 5 6 8 5m29-5c-2 5-5 6-8 5" fill="none" stroke="#38251f" strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="29" cy="36" rx="1.7" ry="2.2" fill="#29201d" />
      <ellipse cx="43" cy="36" rx="1.7" ry="2.2" fill="#29201d" />
      <path d="M31 46c3 3 7 3 10 0" fill="none" stroke="#a94d4b" strokeWidth="2" strokeLinecap="round" />
      <path d="m27 57 9 9 9-9" fill="#fff" />
      <path d="M22 78c2-9 6-14 14-14s12 5 14 14" fill="#1f8a56" />
      <circle cx="51" cy="25" r="3" fill="#f5c84c" />
    </svg>
  );
};

export const PortalAssistant: React.FC<PortalAssistantProps> = ({ language, isAuthOpen }) => {
  const isFil = language === 'fil';
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const [audioLoading, setAudioLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioSourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const speechAbortRef = useRef<AbortController | null>(null);
  const speechRequestIdRef = useRef(0);

  useEffect(() => {
    return () => {
      speechRequestIdRef.current += 1;
      speechAbortRef.current?.abort();
      audioSourcesRef.current.forEach((source) => source.stop());
      void audioContextRef.current?.close();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  const clearActiveAudio = () => {
    audioSourcesRef.current.forEach((source) => {
      source.stop();
      source.disconnect();
    });
    audioSourcesRef.current.clear();
  };

  const stopSpeech = () => {
    speechRequestIdRef.current += 1;
    speechAbortRef.current?.abort();
    speechAbortRef.current = null;
    setAudioLoading(false);
    clearActiveAudio();
  };

  const prepareAudioPlayback = () => {
    if (typeof window.AudioContext === 'undefined') {
      setAudioNotice(isFil ? 'Hindi suportado ng browser na ito ang audio.' : 'Audio is not supported by this browser.');
      return null;
    }

    try {
      const context = audioContextRef.current ?? new window.AudioContext();
      audioContextRef.current = context;
      if (context.state !== 'running') {
        void context.resume().catch((err: unknown) => {
          setAudioNotice(err instanceof Error ? err.message : 'Could not start audio playback.');
        });
      }
      return context;
    } catch (err) {
      setAudioNotice(err instanceof Error
        ? err.message
        : (isFil ? 'Hindi suportado ng browser na ito ang audio.' : 'Audio is not supported by this browser.'));
      return null;
    }
  };

  const speakReply = async (text: string, filipino: boolean) => {
    const audioContext = prepareAudioPlayback();
    if (!audioContext) return;

    const requestId = ++speechRequestIdRef.current;
    speechAbortRef.current?.abort();
    const abortController = new AbortController();
    speechAbortRef.current = abortController;
    clearActiveAudio();
    setAudioNotice(null);
    setAudioLoading(true);

    try {
      await audioContext.resume();
      let nextStartTime = audioContext.currentTime + 0.05;
      let carryByte: number | null = null;
      await streamAssistantSpeech(
        cleanSpeechText(text),
        filipino ? 'fil-PH' : 'en-US',
        abortController.signal,
        (chunk) => {
          if (requestId !== speechRequestIdRef.current) return;
          let bytes = chunk;
          if (carryByte !== null) {
            const combined = new Uint8Array(chunk.length + 1);
            combined[0] = carryByte;
            combined.set(chunk, 1);
            bytes = combined;
            carryByte = null;
          }
          if (bytes.length % 2 !== 0) {
            carryByte = bytes[bytes.length - 1];
            bytes = bytes.subarray(0, bytes.length - 1);
          }
          if (!bytes.length) return;

          const sampleCount = bytes.length / 2;
          const audioBuffer = audioContext.createBuffer(1, sampleCount, 24000);
          const samples = audioBuffer.getChannelData(0);
          const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          for (let sample = 0; sample < sampleCount; sample += 1) {
            samples[sample] = view.getInt16(sample * 2, true) / 32768;
          }

          const source = audioContext.createBufferSource();
          source.buffer = audioBuffer;
          source.connect(audioContext.destination);
          source.onended = () => {
            audioSourcesRef.current.delete(source);
            source.disconnect();
          };
          audioSourcesRef.current.add(source);
          nextStartTime = Math.max(nextStartTime, audioContext.currentTime + 0.025);
          source.start(nextStartTime);
          nextStartTime += audioBuffer.duration;
        }
      );
    } catch (err) {
      if (requestId !== speechRequestIdRef.current || abortController.signal.aborted) return;
      clearActiveAudio();
      setAudioNotice(err instanceof Error
        ? err.message
        : (isFil ? 'Hindi nagawa ang audio. Subukan muli.' : 'Could not generate the audio. Please try again.'));
    } finally {
      if (speechAbortRef.current === abortController) speechAbortRef.current = null;
      if (requestId === speechRequestIdRef.current) setAudioLoading(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    if (speakReplies) prepareAudioPlayback();

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', text }];
    setMessages(nextMessages);
    setInput('');
    setSending(true);
    setError(null);
    setAudioNotice(null);

    try {
      const history = nextMessages.slice(-10).map(({ role, text: messageText }) => ({
        role,
        text: messageText,
      }));
      const reply = await sendAssistantMessage(history);
      const filipinoReply = isFil || isFilipinoText(reply);
      const locale = filipinoReply ? 'fil-PH' : 'en-US';
      setMessages((current) => [...current, { role: 'assistant', text: reply, speechLocale: locale }]);
      if (speakReplies) void speakReply(reply, filipinoReply);
    } catch (err) {
      setError(err instanceof Error
        ? err.message
        : (isFil ? 'Hindi naipadala ang mensahe. Subukan muli.' : 'Could not send your message. Please try again.'));
    } finally {
      setSending(false);
    }
  };

  const openAssistant = () => {
    setIsOpen(true);
  };

  return (
    <div className="fixed inset-x-3 bottom-3 z-[60] flex flex-col items-end gap-3 sm:inset-x-auto sm:right-6 sm:bottom-5">
      {isOpen ? (
        <section
          aria-label={isFil ? 'Kaong Assistant chat' : 'Kaong Assistant chat'}
          className="flex h-[min(34rem,calc(100dvh-2rem))] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:w-[22rem]"
        >
          <div className="flex items-center justify-between bg-emerald-900 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10">
                <Bot className="h-5 w-5" />
              </span>
              <div>
                <h2 className="text-sm font-bold">Kaong Assistant</h2>
                <p className="text-[10px] text-emerald-100">{isFil ? 'Handang tumulong sa iyo' : 'Here to help you'}</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setSpeakReplies((enabled) => !enabled);
                  if (speakReplies) stopSpeech();
                }}
                aria-pressed={speakReplies}
                aria-label={speakReplies
                  ? (isFil ? 'Patayin ang pagsasalita' : 'Turn off spoken replies')
                  : (isFil ? 'I-on ang pagsasalita' : 'Turn on spoken replies')}
                className="rounded-lg p-2 text-emerald-100 hover:bg-white/10 hover:text-white"
                title={speakReplies ? 'Audio on' : 'Audio off'}
              >
                {speakReplies ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  stopSpeech();
                }}
                className="rounded-lg p-2 text-emerald-100 hover:bg-white/10 hover:text-white"
                aria-label={isFil ? 'Isara ang chat' : 'Close chat'}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-slate-50 p-3">
            {messages.length === 0 && (
              <div className="flex items-start gap-2">
                <ResidentMascot className="h-12 w-10 shrink-0" />
                <p className="max-w-[90%] rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-700 shadow-sm">
                  {isFil
                    ? 'Kumusta! Maaari akong tumulong sa pag-login, pagpaparehistro, mga dokumento, at paggamit ng portal.'
                    : 'Hello! I can help with sign-in, registration, barangay documents, and using the portal.'}
                </p>
              </div>
            )}
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`flex items-end gap-2 ${message.role === 'user' ? 'justify-end' : ''}`}
              >
                {message.role === 'assistant' && (
                  <ResidentMascot
                    className="h-10 w-8 shrink-0"
                  />
                )}
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2.5 text-xs leading-relaxed ${
                    message.role === 'user'
                      ? 'rounded-br-sm bg-emerald-800 text-white'
                      : 'rounded-bl-sm border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {message.text}
                  {message.role === 'assistant' && (
                    <button
                      type="button"
                      onClick={() => void speakReply(
                        message.text,
                        message.speechLocale ? message.speechLocale === 'fil-PH' : isFil || isFilipinoText(message.text)
                      )}
                      className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-800 hover:underline"
                      aria-label={isFil ? 'Pakinggan ang sagot' : 'Listen to reply'}
                    >
                      <Volume2 className="h-3 w-3" />
                      {isFil ? 'Pakinggan' : 'Listen'}
                    </button>
                  )}
                </div>
              </div>
            ))}
            {sending && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                {isFil ? 'Nag-iisip...' : 'Thinking...'}
              </div>
            )}
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
            {audioLoading && (
              <p role="status" className="inline-flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2 text-xs text-slate-600">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-700" />
                {isFil ? 'Inihahanda ang audio...' : 'Preparing audio...'}
              </p>
            )}
            {audioNotice && <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{audioNotice}</p>}
            <div ref={messagesEndRef} />
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-slate-200 bg-white p-3">
            <input
              type="text"
              maxLength={2000}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={isFil ? 'Magtanong dito...' : 'Ask a question...'}
              aria-label={isFil ? 'Tanong sa assistant' : 'Ask the assistant'}
              className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label={isFil ? 'Ipadala' : 'Send'}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-800 text-white hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      ) : (
        <div className="flex items-end gap-2.5">
          <button
            type="button"
            onClick={openAssistant}
            className={`max-w-[15rem] rounded-2xl rounded-br-sm border border-emerald-100 bg-white px-4 py-3 text-left shadow-lg transition-transform hover:-translate-y-0.5 ${
              isAuthOpen ? 'hidden min-[1152px]:block' : ''
            }`}
            aria-label={isFil ? 'Makipag-usap sa Kaong Assistant' : 'Chat with Kaong Assistant'}
          >
            <span className="block text-xs font-bold text-slate-900">
              {isFil ? 'Kailangan ng tulong?' : 'Need a little help?'}
            </span>
            <span className="mt-1 block text-[11px] leading-relaxed text-slate-600">
              {isFil ? 'Magtanong sa Kaong Assistant' : 'Ask the Kaong Assistant'}
            </span>
          </button>
          <button
            type="button"
            onClick={openAssistant}
            className="flex h-[4.5rem] w-[4.5rem] shrink-0 items-end justify-center rounded-full bg-emerald-100 shadow-lg ring-2 ring-white transition-transform hover:scale-105"
            aria-label={isFil ? 'Buksan ang Kaong Assistant' : 'Open Kaong Assistant'}
          >
            <ResidentMascot className="h-[4.25rem] w-[3.5rem]" />
          </button>
        </div>
      )}
    </div>
  );
};
