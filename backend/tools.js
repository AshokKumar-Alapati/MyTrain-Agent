export const railwayTools = [
  {
    name: 'get_train_status',
    description: 'Get the current live status for an IRCTC train number.',
    input_schema: {
      type: 'object',
      properties: {
        trainNumber: { type: 'string', description: 'IRCTC train number mentioned in the question' },
      },
      required: ['trainNumber'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_trains',
    description: 'List trains operating between an origin and destination. Use for general requests and requests filtered by weekday/weekend/running day. Use the current system date if no date is stated.',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Short IRCTC origin station code, resolved from the station name in the question' },
        to: { type: 'string', description: 'Short IRCTC destination station code, resolved from the station name in the question' },
        date: { type: 'string', description: 'Journey date in YYYY-MM-DD; use the current system date if omitted' },
      },
      required: ['from', 'to', 'date'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_alternative_trains',
    description: 'Search alternative trains between stations. Use only when the question indicates the passenger may miss or cannot catch the particular train.',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Short IRCTC origin station code, resolved from the station name in the question' },
        to: { type: 'string', description: 'Short IRCTC destination station code, resolved from the station name in the question' },
        date: { type: 'string', description: 'Journey date in YYYY-MM-DD, from the question or current system date for relative requests' },
      },
      required: ['from', 'to', 'date'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_station_timetable',
    description: 'Get the trains scheduled at a station on a date. Use the current system date if no date is stated.',
    input_schema: {
      type: 'object',
      properties: {
        stationCode: { type: 'string', description: 'Short IRCTC station code resolved from the station name' },
        date: { type: 'string', description: 'Date in YYYY-MM-DD format; use the current system date if omitted' },
      },
      required: ['stationCode', 'date'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_train_availability',
    description: 'Check seat availability for a train between two stations on a journey date.',
    input_schema: {
      type: 'object',
      properties: {
        trainNumber: { type: 'string', description: 'IRCTC train number' },
        from: { type: 'string', description: 'Origin station code' },
        to: { type: 'string', description: 'Destination station code' },
        date: { type: 'string', description: 'Journey date in DD-MM-YYYY format' },
        travelClass: { type: 'string', description: 'Requested travel class, such as 3A or SL' },
        quota: { type: 'string', description: 'Requested quota, such as GN or TQ' },
      },
      required: ['trainNumber', 'from', 'to', 'date', 'travelClass', 'quota'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_train_fare',
    description: 'Look up fare for a train between two stations.',
    input_schema: {
      type: 'object',
      properties: {
        trainNumber: { type: 'string', description: 'IRCTC train number' },
        from: { type: 'string', description: 'Origin station code' },
        to: { type: 'string', description: 'Destination station code' },
        travelClass: { type: 'string', description: 'Travel class, such as 3A or SL; use all if unspecified' },
        quota: { type: 'string', description: 'Quota, such as GN or TQ; use GN if unspecified' },
      },
      required: ['trainNumber', 'from', 'to'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_cancelled_trains',
    description: 'Get the list of cancelled trains.',
    input_schema: {
      type: 'object',
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: 'get_chart_vacant_seats',
    description: 'Get vacant seats after chart preparation for a train.',
    input_schema: {
      type: 'object',
      properties: {
        trainNumber: { type: 'string', description: 'IRCTC train number' },
        boardingStation: { type: 'string', description: 'Boarding station code' },
        date: { type: 'string', description: 'Journey date in YYYY-MM-DD format' },
        travelClass: { type: 'string', description: 'Travel class, such as 3A; use ALL if unspecified' },
      },
      required: ['trainNumber', 'boardingStation', 'date'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_pnr_status',
    description: 'Get the reservation status for a 10-digit PNR.',
    input_schema: {
      type: 'object',
      properties: {
        pnr: { type: 'string', description: '10-digit passenger PNR number' },
      },
      required: ['pnr'],
      additionalProperties: false,
    },
  },
];

export async function executeRailwayTool(toolUse, context) {
  const input = toolUse.input || {};
  const {
    requestedDate,
    systemDate,
    timeWindow,
    requestedDayFilter,
    fetchTrainStatus,
    searchTrains,
    fetchStationTimetable,
    fetchRailData,
    filterByRelativeTime,
    filterByDay,
    istParts,
  } = context;

  if (toolUse.name === 'get_train_status') {
    const trainNumber = String(input.trainNumber || '').trim();
    if (!/^\d{4,6}$/.test(trainNumber)) {
      return { data: 'A 4 to 6 digit train number was not found in the question.' };
    }
    const response = await fetchTrainStatus(trainNumber);
    const trainData = response.data || response;
    return { data: trainData, trainData };
  }

  if (toolUse.name === 'search_trains' || toolUse.name === 'search_alternative_trains') {
    const from = String(input.from || '').trim();
    const to = String(input.to || '').trim();
    const date = requestedDate || String(input.date || '').trim() || systemDate;
    if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { data: 'Valid from, to, and date values were not found in the question.' };
    }
    let alternatives = await searchTrains(from, to, date);
    alternatives = filterByRelativeTime(alternatives, timeWindow);
    alternatives = filterByDay(alternatives, requestedDayFilter);
    const now = istParts();
    const currentTime = `${String(now.hour).padStart(2, '0')}:${String(now.minute).padStart(2, '0')} IST`;
    const timeContext = timeWindow
      ? timeWindow.direction === 'past'
        ? `Filtered to scheduled departures in the ${timeWindow.label}, ending at ${currentTime}.`
        : `Filtered to scheduled departures in the ${timeWindow.label}, starting at ${currentTime}.`
      : '';
    const dayContext = requestedDayFilter
      ? `Filtered to ${Array.isArray(requestedDayFilter) ? requestedDayFilter.join(', ') : requestedDayFilter}.`
      : '';
    return {
      data: { timeContext, dayContext, date, ...alternatives },
      alternatives,
      trainSearchTitle: toolUse.name === 'search_trains' ? 'Trains between stations' : 'Alternative trains',
    };
  }

  if (toolUse.name === 'get_station_timetable') {
    const stationCode = String(input.stationCode || '').trim().toUpperCase();
    const date = requestedDate || String(input.date || '').trim() || systemDate;
    if (!/^[A-Z0-9]{2,6}$/.test(stationCode) || !/^20\d{2}-\d{2}-\d{2}$/.test(date)) {
      return { data: 'A valid station code and date (YYYY-MM-DD) are required for a station timetable.' };
    }
    const timetable = await fetchStationTimetable(stationCode, date);
    return { data: { stationCode, date, ...timetable } };
  }

  if (toolUse.name === 'get_train_availability') {
    const trainNumber = String(input.trainNumber || '').trim();
    const from = String(input.from || '').trim().toUpperCase();
    const to = String(input.to || '').trim().toUpperCase();
    const rawDate = String(input.date || '').trim();
    const isoDate = rawDate.match(/^(20\d{2})-(\d{2})-(\d{2})$/);
    const fallbackDate = requestedDate || systemDate;
    const date = isoDate
      ? `${isoDate[3]}-${isoDate[2]}-${isoDate[1]}`
      : rawDate || `${fallbackDate.slice(8, 10)}-${fallbackDate.slice(5, 7)}-${fallbackDate.slice(0, 4)}`;
    const travelClass = String(input.travelClass || '').trim().toUpperCase();
    const quota = String(input.quota || '').trim().toUpperCase();
    if (!/^\d{4,6}$/.test(trainNumber) || !/^[A-Z0-9]{2,6}$/.test(from) || !/^[A-Z0-9]{2,6}$/.test(to) || !/^\d{2}-\d{2}-20\d{2}$/.test(date) || !travelClass || !quota) {
      return { data: 'Valid train number, origin/destination station codes, journey date, class, and quota are required for availability.' };
    }
    const availability = await fetchRailData(`trains/${encodeURIComponent(trainNumber)}/availability`, {
      from,
      to,
      date,
      class: travelClass,
      quota,
    });
    return { data: availability };
  }

  if (toolUse.name === 'get_train_fare') {
    const trainNumber = String(input.trainNumber || '').trim();
    const from = String(input.from || '').trim().toUpperCase();
    const to = String(input.to || '').trim().toUpperCase();
    const travelClass = String(input.travelClass || 'all').trim();
    const quota = String(input.quota || 'GN').trim().toUpperCase();
    if (!/^\d{4,6}$/.test(trainNumber) || !/^[A-Z0-9]{2,6}$/.test(from) || !/^[A-Z0-9]{2,6}$/.test(to)) {
      return { data: 'A valid train number and origin/destination station codes are required for fare lookup.' };
    }
    const fare = await fetchRailData(`trains/${encodeURIComponent(trainNumber)}/fare`, {
      from,
      to,
      class: travelClass,
      quota,
    });
    return { data: fare };
  }

  if (toolUse.name === 'get_cancelled_trains') {
    return { data: await fetchRailData('trains/cancelled') };
  }

  if (toolUse.name === 'get_chart_vacant_seats') {
    const trainNumber = String(input.trainNumber || '').trim();
    const boardingStation = String(input.boardingStation || '').trim().toUpperCase();
    const date = String(input.date || requestedDate || systemDate).trim();
    const travelClass = String(input.travelClass || 'ALL').trim().toUpperCase();
    if (!/^\d{4,6}$/.test(trainNumber) || !/^[A-Z0-9]{2,6}$/.test(boardingStation) || !/^20\d{2}-\d{2}-\d{2}$/.test(date)) {
      return { data: 'A valid train number, boarding station code, and journey date are required for chart vacancy lookup.' };
    }
    const vacantSeats = await fetchRailData(`trains/${encodeURIComponent(trainNumber)}/chart-vacant`, {
      boardingStation,
      date,
      class: travelClass,
    });
    return { data: vacantSeats };
  }

  if (toolUse.name === 'get_pnr_status') {
    const pnr = String(input.pnr || '').trim();
    if (!/^\d{10}$/.test(pnr)) {
      return { data: 'A valid 10-digit PNR is required.' };
    }
    return { data: await fetchRailData(`pnr/${encodeURIComponent(pnr)}`) };
  }

  return { data: `Unsupported railway tool: ${toolUse.name}` };
}
