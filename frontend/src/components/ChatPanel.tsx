import { type FormEvent, useEffect, useRef, useState } from 'react';
import type { ChatMessage } from '../types';

type SpeechRecognitionResultLike = ArrayLike<{ transcript: string }>;

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionWindow extends Window {
  SpeechRecognition?: new () => BrowserSpeechRecognition;
  webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
}

interface ChatPanelProps {
  messages: ChatMessage[];
  loading: boolean;
  onSubmit: (question: string) => void;
}

export function ChatPanel({ messages, loading, onSubmit }: ChatPanelProps) {
  const [question, setQuestion] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const chatMessagesRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const voiceBaseRef = useRef('');

  useEffect(() => {
    const chatMessages = chatMessagesRef.current;
    if (chatMessages) {
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }, [messages, loading]);

  function toggleVoiceInput() {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const speechWindow = window as SpeechRecognitionWindow;
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceError('Voice input is not supported in this browser.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    voiceBaseRef.current = question.trim();
    recognition.onstart = () => {
      setListening(true);
      setVoiceError(null);
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results, (result) => result[0]?.transcript ?? '')
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();
      const base = voiceBaseRef.current;
      setQuestion([base, transcript].filter(Boolean).join(' '));
    };
    recognition.onerror = (event) => {
      setListening(false);
      setVoiceError(event.error === 'not-allowed' || event.error === 'service-not-allowed'
        ? 'Allow microphone access in your browser to use voice input.'
        : event.error === 'no-speech'
          ? 'No speech detected. Try speaking again.'
          : `Voice input failed: ${event.error}`);
    };
    recognition.onend = () => {
      setListening(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setListening(true);
      setVoiceError(null);
    } catch (error) {
      setListening(false);
      setVoiceError(error instanceof Error ? error.message : 'Could not start voice input.');
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedQuestion = question.trim();
    if (!trimmedQuestion || loading) return;
    recognitionRef.current?.stop();
    setQuestion('');
    onSubmit(trimmedQuestion);
  }

  return (
    <aside className="chat-panel" aria-label="Chat">
      <div className="chat-heading">Chat</div>
      <div className="chat-messages" ref={chatMessagesRef}>
        {messages.map((message, index) => (
          <div key={index} className={`chat-message ${message.role}`}>
            {message.text}
          </div>
        ))}
        {loading && <div className="chat-message assistant">Thinking…</div>}
      </div>
      <form className="chat-form" onSubmit={handleSubmit}>
        <div className="question-input-wrap">
          <textarea
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="Ask about train status, stations, or journeys..."
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
          />
          <button
            type="button"
            className={`mic-button${listening ? ' is-listening' : ''}`}
            aria-label={listening ? 'Stop voice input' : 'Start voice input'}
            aria-pressed={listening}
            disabled={loading}
            onClick={toggleVoiceInput}
            title={listening ? 'Stop voice input' : 'Start voice input'}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="12" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3m-4 0h8" />
            </svg>
          </button>
        </div>
        <button type="submit" disabled={loading || !question.trim()}>
          {loading ? 'Sending…' : 'Send'}
        </button>
        {(listening || voiceError) && (
          <div className={`voice-feedback${listening ? ' is-listening' : ''}`} role="status">
            {listening ? 'Listening… Speak to fill the question field.' : voiceError}
          </div>
        )}
      </form>
    </aside>
  );
}
