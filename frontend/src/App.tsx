import { useState } from 'react';
import { askTrainAgent, type AgentToolResponse } from './api';
import { ChatPanel } from './components/ChatPanel';
import { ResponsePanel } from './components/ResponsePanel';
import { isAgentToolResponse, type AlternativeTrain, type ChatMessage, type TrainData } from './types';
import './App.css';

function App() {
  const [trainData, setTrainData] = useState<TrainData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [trains, setTrains] = useState<AlternativeTrain[]>([]);
  const [trainSearchTitle, setTrainSearchTitle] = useState('Alternative trains');
  const [toolResponses, setToolResponses] = useState<AgentToolResponse[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'assistant',
      text: 'Ask me about a train, stations, journey date, or a time window.',
    },
  ]);

  async function runAgent(question: string) {
    const requestHistory = messages
      .filter((message, index) => !(index === 0 && message.role === 'assistant'));
    setMessages((current) => [...current, { role: 'user', text: question }]);
    setLoading(true);
    setError(null);
    setAnswer('');
    setTrains([]);
    setToolResponses([]);

    try {
      const result = await askTrainAgent('', question, requestHistory);
      setAnswer(result.answer || '');
      setTrainData(result.trainData);
      setTrains(result.alternatives || []);
      setTrainSearchTitle(result.trainSearchTitle || 'Alternative trains');
      setToolResponses(Array.isArray(result.toolResponses)
        ? result.toolResponses.filter(isAgentToolResponse)
        : []);
      setMessages((current) => [
        ...current,
        { role: 'assistant', text: result.answer || 'Response updated on the left.' },
      ]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to run train status agent';
      setError(message);
      setMessages((current) => [...current, { role: 'assistant', text: message }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-shell">
      <header className="app-header">
        <h1>I am your train agent</h1>
      </header>

      <div className="workspace">
        <ResponsePanel
          error={error}
          answer={answer}
          trainData={trainData}
          trains={trains}
          trainSearchTitle={trainSearchTitle}
          toolResponses={toolResponses}
        />
        <ChatPanel messages={messages} loading={loading} onSubmit={runAgent} />
      </div>
    </main>
  );
}

export default App;
