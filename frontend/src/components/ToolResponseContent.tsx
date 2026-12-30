import { ChartVacancyResult } from './ChartVacancyResult';
import { SeatAvailabilityResult } from './SeatAvailabilityResult';
import { collectToolFields, getToolHighlights } from './toolResponseFields';

export function ToolResponseContent({ tool, data }: { tool: string; data: unknown }) {
  if (tool === 'get_chart_vacant_seats') return <ChartVacancyResult data={data} />;
  if (tool === 'get_train_availability') return <SeatAvailabilityResult data={data} />;

  const fields = collectToolFields(tool, data);
  const highlights = getToolHighlights(tool, fields);
  const highlightFields = new Set(highlights);
  const details = fields.filter((field) => !highlightFields.has(field));

  return (
    <>
      {highlights.length > 0 && (
        <div className="tool-response-highlights">
          {highlights.map((field, index) => (
            <div className="tool-response-highlight" key={`${field.key}-${index}`}>
              <span>{field.label}</span>
              <strong>{field.key === 'totalfare' || field.key === 'fare' ? `₹${field.value}` : field.value}</strong>
            </div>
          ))}
        </div>
      )}
      {details.length > 0 ? (
        <dl className="tool-response-fields">
          {details.map((field, index) => (
            <div key={`${field.key}-${index}`}>
              <dt>{field.label}</dt>
              <dd>{field.value}</dd>
            </div>
          ))}
        </dl>
      ) : highlights.length === 0 ? (
        <p className="tool-response-empty">See the assistant response above for the lookup summary.</p>
      ) : null}
    </>
  );
}
