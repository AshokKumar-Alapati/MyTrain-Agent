import type { AlternativeTrain } from '../types';

function formatStationName(name?: string, code?: string) {
  if (!name) return code || '—';
  return code && name.toUpperCase() !== code.toUpperCase() ? `${name} (${code})` : name;
}

function formatTrainTime(time?: string, dayOffset?: number) {
  if (!time) return '—';
  return dayOffset ? `${time} (+${dayOffset} day${dayOffset === 1 ? '' : 's'})` : time;
}

export function TrainSearchResults({ title, trains }: { title: string; trains: AlternativeTrain[] }) {
  if (trains.length === 0) return null;

  return (
    <section className="train-search">
      <h2>{title}</h2>
      <div className="train-results">
        {trains.map((train) => (
          <article className="train-card" key={train.trainNo}>
            <h3>{train.trainNo} — {train.trainName}</h3>
            {train.trainType && <p>Type: {train.trainType.replace(/_/g, ' ')}</p>}
            <p>{formatStationName(train.fromStationName, train.fromStation)} → {formatStationName(train.toStationName, train.toStation)}</p>
            <p>Departure: {formatTrainTime(train.departure, train.fromStationDayOffset)} | Arrival: {formatTrainTime(train.arrival, train.toStationDayOffset)} | Duration: {train.durationStr || '—'}</p>
            {(train.distance != null || train.halts != null) && (
              <p>Distance: {train.distance != null ? `${train.distance} km` : '—'} | Halts: {train.halts ?? '—'}</p>
            )}
            {(train.trainSrc || train.trainDstn) && (
              <p>Service route: {train.trainSrc || '—'} → {train.trainDstn || '—'}</p>
            )}
            {(train.runningDays?.length ?? 0) > 0 && <p>Runs: {train.runningDays?.join(', ')}</p>}
            {(train.classes?.length ?? 0) > 0 && <p>Classes: {train.classes?.join(', ')}</p>}
            {train.estimatedFare != null && <p>Estimated fare: ₹{train.estimatedFare}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}
