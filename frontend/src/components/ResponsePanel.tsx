import type { AgentToolResponse } from '../api';
import type { AlternativeTrain, TrainData } from '../types';
import { ToolResponseContent } from './ToolResponseContent';
import { TrainSearchResults } from './TrainSearchResults';
import { TrainStatusTimeline } from './TrainStatusTimeline';
import { toolTitles } from './toolResponseFields';

interface ResponsePanelProps {
  error: string | null;
  answer: string;
  trainData: TrainData | null;
  trains: AlternativeTrain[];
  trainSearchTitle: string;
  toolResponses: AgentToolResponse[];
}

export function ResponsePanel({
  error,
  answer,
  trainData,
  trains,
  trainSearchTitle,
  toolResponses,
}: ResponsePanelProps) {
  return (
    <section className="response-panel" aria-label="Train response">
      <div className="response-heading">
        <span>Response</span>
      </div>
      <div className="response-content">
        {error && <div className="error">{error}</div>}
        {!answer && !trainData && trains.length === 0 && toolResponses.length === 0 && !error && (
          <div className="empty-response">
            <h2>Your train results will appear here</h2>
            <p>Start a conversation from the chat panel.</p>
          </div>
        )}

        {answer && (
          <section className="agent-answer">
            <h2>Assistant response</h2>
            <p>{answer}</p>
          </section>
        )}

        {toolResponses.length > 0 && (
          <section className="tool-responses" aria-label="Individual tool responses">
            <h2>Data from each lookup</h2>
            <div className="tool-response-list">
              {toolResponses.map((toolResponse, index) => (
                <article
                  className="tool-response-card"
                  data-tool={toolResponse.tool}
                  key={`${toolResponse.tool}-${index}`}
                >
                  <h3>{toolTitles[toolResponse.tool] ?? toolResponse.tool.replace(/_/g, ' ')}</h3>
                  <ToolResponseContent tool={toolResponse.tool} data={toolResponse.data} />
                </article>
              ))}
            </div>
          </section>
        )}

        <TrainSearchResults title={trainSearchTitle} trains={trains} />
        {trainData && <TrainStatusTimeline trainData={trainData} />}
      </div>
    </section>
  );
}
