export interface ToolResponseField {
  key: string;
  label: string;
  value: string;
}

export const toolTitles: Record<string, string> = {
  get_train_status: 'Live train status',
  search_trains: 'Trains between stations',
  search_alternative_trains: 'Alternative train search',
  get_station_timetable: 'Station timetable',
  get_train_availability: 'Seat availability',
  get_train_fare: 'Fare lookup',
  get_cancelled_trains: 'Cancelled trains',
  get_chart_vacant_seats: 'Vacant seats after chart preparation',
  get_pnr_status: 'PNR status',
};

const displayKeys: Record<string, string[]> = {
  get_train_status: ['trainNumber', 'trainName', 'currentLocation', 'currentDelayStr', 'locationStatus', 'lastUpdated', 'updatedAt'],
  search_trains: ['trainNo', 'trainNumber', 'trainName', 'trainType', 'fromStation', 'toStation', 'fromStationName', 'toStationName', 'trainSrc', 'trainDstn', 'departure', 'arrival', 'fromStationDayOffset', 'toStationDayOffset', 'durationStr', 'durationMin', 'distance', 'halts', 'estimatedFare', 'runningDays', 'classes', 'date'],
  search_alternative_trains: ['trainNo', 'trainNumber', 'trainName', 'trainType', 'fromStation', 'toStation', 'fromStationName', 'toStationName', 'trainSrc', 'trainDstn', 'departure', 'arrival', 'fromStationDayOffset', 'toStationDayOffset', 'durationStr', 'durationMin', 'distance', 'halts', 'estimatedFare', 'runningDays', 'classes', 'date'],
  get_station_timetable: ['stationCode', 'stationName', 'date', 'trainNo', 'trainNumber', 'trainName', 'trainType', 'arrival', 'departure', 'scheduledArrival', 'scheduledDeparture', 'fromStation', 'toStation', 'fromStationName', 'toStationName', 'platform', 'halt', 'status', 'delay'],
  get_train_availability: ['trainNumber', 'trainName', 'from', 'to', 'date', 'class', 'quota', 'status', 'availability', 'availabilityStatus', 'available', 'availableSeats', 'availableBerths', 'totalAvailable', 'message', 'reason'],
  get_train_fare: ['trainNumber', 'trainName', 'from', 'to', 'class', 'className', 'quota', 'totalFare', 'fare', 'baseFare', 'reservationCharge', 'superfastCharge', 'gst', 'cateringCharge', 'dynamicFare', 'message'],
  get_cancelled_trains: ['trainNumber', 'trainNo', 'trainName', 'fromStation', 'toStation', 'date', 'cancelledDate', 'reason', 'status', 'message'],
  get_chart_vacant_seats: ['trainNumber', 'trainName', 'boardingStation', 'date', 'class', 'status', 'vacantSeats', 'availableSeats', 'berthNumber', 'coach', 'message'],
  get_pnr_status: ['pnr', 'pnrNumber', 'trainNumber', 'trainName', 'journeyDate', 'from', 'to', 'boardingStation', 'destination', 'bookingStatus', 'currentStatus', 'pnrStatus', 'chartStatus', 'passengerStatus', 'message'],
};

const highlightKeys: Record<string, string[]> = {
  get_train_status: ['currentDelayStr', 'currentLocation', 'trainName'],
  search_trains: ['trainName', 'trainNo', 'departure'],
  search_alternative_trains: ['trainName', 'trainNo', 'departure'],
  get_station_timetable: ['trainName', 'trainNo', 'trainNumber', 'departure'],
  get_train_availability: ['availabilityStatus', 'availableSeats', 'availability', 'status'],
  get_train_fare: ['totalFare', 'fare'],
  get_cancelled_trains: ['status', 'reason', 'trainName'],
  get_chart_vacant_seats: ['vacantSeats', 'availableSeats', 'status'],
  get_pnr_status: ['currentStatus', 'bookingStatus', 'pnrStatus'],
};

function displayLabel(key: string) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function displayValue(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value) && value.every((item) => typeof item !== 'object' || item === null)) {
    return value.map((item) => String(item)).join(', ');
  }
  return null;
}

export function collectToolFields(tool: string, data: unknown): ToolResponseField[] {
  const allowedKeys = new Set((displayKeys[tool] ?? []).map((key) => key.toLowerCase()));
  const fields: ToolResponseField[] = [];

  function collect(value: unknown, group = '', depth = 0) {
    if (depth > 5 || fields.length >= 24) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => {
        if (fields.length < 24) collect(item, `${group || 'Result'} ${index + 1}`, depth + 1);
      });
      return;
    }
    if (typeof value !== 'object' || value === null) {
      const text = displayValue(value);
      if (text) fields.push({ key: 'message', label: group || 'Response', value: text });
      return;
    }

    for (const [key, nestedValue] of Object.entries(value)) {
      if (fields.length >= 24) break;
      const normalizedKey = key.toLowerCase();
      if (key.startsWith('_') || ['success', 'requestid', 'cached', 'time'].includes(normalizedKey)) continue;
      const label = ['data', 'result', 'results'].includes(normalizedKey)
        ? group
        : [group, displayLabel(key)].filter(Boolean).join(' · ');
      const text = displayValue(nestedValue);
      if (text !== null && (allowedKeys.has(normalizedKey) || ['message', 'error'].includes(normalizedKey))) {
        fields.push({ key: normalizedKey, label: label || displayLabel(key), value: text });
      } else if (text === null) {
        collect(nestedValue, label, depth + 1);
      }
    }
  }

  collect(data);
  return fields;
}

export function getToolHighlights(tool: string, fields: ToolResponseField[]) {
  const preferredKeys = highlightKeys[tool] ?? [];
  return preferredKeys
    .map((key) => fields.find((field) => field.key === key.toLowerCase()))
    .filter((field, index, matches): field is ToolResponseField =>
      field !== undefined && matches.indexOf(field) === index);
}
