function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function SeatAvailabilityResult({ data }: { data: unknown }) {
  if (!isRecord(data)) return <p className="tool-response-empty">No seat availability details were returned.</p>;

  const availability = Array.isArray(data.availability)
    ? data.availability.flatMap((entry) => {
        if (!isRecord(entry) || typeof entry.date !== 'string' || typeof entry.status !== 'string') return [];
        return [{
          date: entry.date,
          status: entry.status,
          type: typeof entry.type === 'string' ? entry.type.toUpperCase() : '',
          currentBooking: typeof entry.currentBooking === 'string' ? entry.currentBooking.toUpperCase() : '',
          reason: typeof entry.reason === 'string' ? entry.reason : '',
        }];
      })
    : [];
  const availableCount = availability.filter((entry) =>
    entry.type === 'AVAILABLE' || entry.status.toUpperCase().startsWith('AVAILABLE')).length;
  const waitlistCount = availability.filter((entry) =>
    entry.type === 'WAITLIST' || /WAITLIST|\bWL\b/i.test(entry.status)).length;
  const bookingConfig = isRecord(data.bookingConfig) ? data.bookingConfig : null;
  const berthTypes = Array.isArray(bookingConfig?.applicableBerthTypes)
    ? bookingConfig.applicableBerthTypes.filter((value): value is string => typeof value === 'string')
    : [];
  const route = [data.from, data.to]
    .filter((station): station is string => typeof station === 'string' && station.length > 0)
    .join(' → ');

  return (
    <div className="seat-availability-result">
      <div className="availability-overview">
        <div className="availability-train">
          <strong>{typeof data.trainName === 'string' ? data.trainName : 'Train'}</strong>
          {typeof data.trainNumber === 'string' && <span>#{data.trainNumber}</span>}
        </div>
        <div className="availability-counts">
          <div className="availability-count available">
            <strong>{availableCount}</strong>
            <span>available dates</span>
          </div>
          <div className="availability-count waitlist">
            <strong>{waitlistCount}</strong>
            <span>waitlisted dates</span>
          </div>
        </div>
      </div>

      <div className="chart-vacancy-meta">
        {route && <span>Route: {route}</span>}
        {typeof data.date === 'string' && <span>Starting date: {data.date}</span>}
        {typeof data.class === 'string' && <span>Class: {data.class}</span>}
        {typeof data.quota === 'string' && <span>Quota: {data.quota}</span>}
      </div>

      {availability.length > 0 ? (
        <section className="chart-vacancy-section">
          <h4>Availability by date</h4>
          <div className="availability-table-wrap">
            <table className="availability-date-table">
              <thead>
                <tr>
                  <th>Journey date</th>
                  <th>Availability</th>
                  <th>Current booking</th>
                </tr>
              </thead>
              <tbody>
                {availability.map((entry) => {
                  const availabilityType = entry.type === 'AVAILABLE'
                    || entry.status.toUpperCase().startsWith('AVAILABLE')
                    ? 'available'
                    : entry.type === 'WAITLIST' || /WAITLIST|\bWL\b/i.test(entry.status)
                      ? 'waitlist'
                      : 'other';
                  return (
                    <tr key={`${entry.date}-${entry.status}`}>
                      <td>{entry.date}</td>
                      <td>
                        <span className={`availability-status-badge ${availabilityType}`}>
                          {entry.status}
                        </span>
                        {entry.reason && <small className="availability-reason">{entry.reason}</small>}
                      </td>
                      <td>{entry.currentBooking === 'Y' ? 'Yes' : entry.currentBooking === 'N' ? 'No' : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <p className="tool-response-empty">No availability dates were returned.</p>
      )}

      {(typeof bookingConfig?.maxPassengers === 'number' || berthTypes.length > 0) && (
        <div className="booking-config">
          {typeof bookingConfig?.maxPassengers === 'number' && (
            <span>Maximum passengers: <strong>{bookingConfig.maxPassengers}</strong></span>
          )}
          {berthTypes.length > 0 && (
            <span>Applicable berth types: <strong>{berthTypes.join(', ')}</strong></span>
          )}
        </div>
      )}
    </div>
  );
}
