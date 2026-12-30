import type { TrainData } from '../types';

export function TrainStatusTimeline({ trainData }: { trainData: TrainData }) {
  return (
    <section className="train-status">
      <h2>{trainData.trainName}</h2>
      <h3>Current location: {trainData.currentLocation}</h3>
      {trainData.currentDelayStr && <p>{trainData.currentDelayStr}</p>}
      <div className="train-route">
        {trainData.stops.map((stop, index) => (
          <div
            key={`${stop.stationName}-${index}`}
            className={`station ${stop.stationName === trainData.currentLocation ? 'current' : ''}`}
          >
            <div className="station-point">
              {stop.stationName === trainData.currentLocation && <span className="train-symbol">🚆</span>}
            </div>
            <div className="station-info">
              <strong>{stop.stationName}</strong>
              {stop.arrives && <span> | Arrives: {stop.arrives}</span>}
              {stop.departs && <span> | Departs: {stop.departs}</span>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
