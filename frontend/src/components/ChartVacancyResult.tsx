function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function chartBerthLabel(berth: unknown, index: number) {
  if (typeof berth === 'string' || typeof berth === 'number') return String(berth);
  if (!isRecord(berth)) return `Vacant berth ${index + 1}`;

  const details = [
    typeof berth.coach === 'string' ? `Coach ${berth.coach}` : null,
    typeof berth.berthNumber === 'string' || typeof berth.berthNumber === 'number' ? `Berth ${berth.berthNumber}` : null,
    typeof berth.berthNo === 'string' || typeof berth.berthNo === 'number' ? `Berth ${berth.berthNo}` : null,
    typeof berth.class === 'string' ? berth.class : null,
    typeof berth.berthType === 'string' ? berth.berthType : null,
  ].filter((detail): detail is string => detail !== null);
  return details.join(' · ') || `Vacant berth ${index + 1}`;
}

export function ChartVacancyResult({ data }: { data: unknown }) {
  if (!isRecord(data)) return <p className="tool-response-empty">No chart-vacancy details were returned.</p>;

  const chartStatus = isRecord(data.chartStatus) ? data.chartStatus : null;
  const boardingDetails = isRecord(data.boardingDetails) ? data.boardingDetails : null;
  const classSummary = isRecord(data.summaryByClass)
    ? Object.entries(data.summaryByClass).filter((entry): entry is [string, number] => typeof entry[1] === 'number')
    : [];
  const coaches = Array.isArray(data.coaches)
    ? data.coaches.flatMap((coach) => {
        if (!isRecord(coach)
          || typeof coach.coach !== 'string'
          || typeof coach.class !== 'string'
          || typeof coach.vacantBerths !== 'number') return [];
        return [{
          coach: coach.coach,
          class: coach.class,
          vacantBerths: coach.vacantBerths,
        }];
      })
    : [];
  const vacantBerths = Array.isArray(data.vacantBerths) ? data.vacantBerths : [];
  const isChartPrepared = typeof chartStatus?.isChartPrepared === 'boolean'
    ? chartStatus.isChartPrepared
    : null;
  const route = [data.from, data.to]
    .filter((station): station is string => typeof station === 'string' && station.length > 0)
    .join(' → ');

  return (
    <div className="chart-vacancy-result">
      <div className="chart-vacancy-overview">
        <div className="chart-vacancy-train">
          <strong>{typeof data.trainName === 'string' ? data.trainName : 'Train'}</strong>
          {typeof data.trainNumber === 'string' && <span>#{data.trainNumber}</span>}
        </div>
        {typeof data.totalVacantBerths === 'number' && (
          <div className="chart-vacancy-total">
            <strong>{data.totalVacantBerths}</strong>
            <span>vacant berths</span>
          </div>
        )}
      </div>

      <div className="chart-vacancy-meta">
        {typeof data.boardingStation === 'string' && <span>Boarding: {data.boardingStation}</span>}
        {typeof data.originStation === 'string' && <span>Origin: {data.originStation}</span>}
        {route && <span>Route: {route}</span>}
        {typeof data.date === 'string' && <span>Journey date: {data.date}</span>}
        {typeof boardingDetails?.userBoardingDate === 'string' && (
          <span>Boarding date: {boardingDetails.userBoardingDate}</span>
        )}
        {typeof boardingDetails?.dayOffset === 'number' && boardingDetails.dayOffset !== 0 && (
          <span>Day offset: {boardingDetails.dayOffset}</span>
        )}
      </div>

      {isChartPrepared !== null && (
        <div className={`chart-prepared-badge ${isChartPrepared ? 'prepared' : 'not-prepared'}`}>
          <span className="chart-status-dot" />
          {isChartPrepared ? 'Chart prepared' : 'Chart not prepared'}
          {typeof chartStatus?.phase === 'string' && <span> · {chartStatus.phase.replace(/_/g, ' ')}</span>}
        </div>
      )}

      {classSummary.length > 0 && (
        <section className="chart-vacancy-section">
          <h4>Vacancies by class</h4>
          <div className="class-vacancy-list">
            {classSummary.map(([travelClass, count]) => (
              <div className="class-vacancy-chip" key={travelClass}>
                <span>{travelClass}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </section>
      )}

      {(typeof chartStatus?.firstChartTime === 'string'
        || typeof chartStatus?.currentChartTime === 'string'
        || typeof chartStatus?.remoteStation === 'string'
        || typeof chartStatus?.nextRemoteStation === 'string') && (
        <section className="chart-vacancy-section chart-timing">
          <h4>Chart details</h4>
          {typeof chartStatus.firstChartTime === 'string' && <span>First chart: {chartStatus.firstChartTime}</span>}
          {typeof chartStatus.currentChartTime === 'string' && <span>Latest chart: {chartStatus.currentChartTime}</span>}
          {typeof chartStatus.remoteStation === 'string' && <span>Remote station: {chartStatus.remoteStation}</span>}
          {typeof chartStatus.nextRemoteStation === 'string' && <span>Next remote station: {chartStatus.nextRemoteStation}</span>}
        </section>
      )}

      {coaches.length > 0 && (
        <section className="chart-vacancy-section">
          <h4>Vacancies by coach</h4>
          <div className="coach-table-wrap">
            <table className="coach-vacancy-table">
              <thead>
                <tr>
                  <th>Coach</th>
                  <th>Class</th>
                  <th>Vacant berths</th>
                </tr>
              </thead>
              <tbody>
                {coaches.map((coach, index) => (
                  <tr key={`${coach.coach}-${coach.class}-${index}`}>
                    <td>{coach.coach}</td>
                    <td>{coach.class}</td>
                    <td className={coach.vacantBerths > 0 ? 'has-vacancies' : 'no-vacancies'}>
                      {coach.vacantBerths}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {vacantBerths.length > 0 && (
        <section className="chart-vacancy-section">
          <h4>Vacant berths</h4>
          <div className="vacant-berth-list">
            {vacantBerths.map((berth, index) => (
              <span className="vacant-berth-chip" key={`berth-${index}`}>
                {chartBerthLabel(berth, index)}
              </span>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
