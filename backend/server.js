import express from 'express';
import fetch from 'node-fetch';
import cors from 'cors';
import { readFileSync } from 'node:fs';
import { executeRailwayTool, railwayTools } from './tools.js';

try {
  const envFile = readFileSync(new URL('../.env', import.meta.url), 'utf8');
  for (const line of envFile.split(/\r?\n/)) {
    const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
    }
  }
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const app = express();

app.use(cors());
app.use(express.json());

const IRCTC_API_KEY = process.env.IRCTC_API_KEY;
const API_BASE_URL = 'https://api.irctc.dev/api/v1/';

class RailProviderError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'RailProviderError';
    this.status = status;
  }
}

function providerResponseMessage(body, statusText) {
  if (!body) return statusText;
  try {
    const parsed = JSON.parse(body);
    if (typeof parsed === 'string') return parsed;
    if (parsed && typeof parsed === 'object') {
      for (const key of ['message', 'error', 'detail', 'description']) {
        if (typeof parsed[key] === 'string') return parsed[key];
        if (parsed[key] && typeof parsed[key] === 'object' && typeof parsed[key].message === 'string') {
          return parsed[key].message;
        }
      }
    }
  } catch {
    return body;
  }
  return body;
}

async function fetchRailData(endpoint, params = {}) {
  if (!IRCTC_API_KEY) {
    throw new Error('IRCTC_API_KEY is not configured');
  }
  const url = new URL(endpoint, API_BASE_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  }
  const response = await fetch(url, {
    headers: { 'x-api-key': IRCTC_API_KEY },
    redirect: 'manual',
  });
  if (!response.ok) {
    const body = await response.text();
    throw new RailProviderError(response.status, providerResponseMessage(body, response.statusText));
  }
  return response.json();
}

async function fetchTrainStatus(trainNumber) {
  return fetchRailData(`live/${encodeURIComponent(trainNumber)}`);
}

async function searchTrains(from, to, date) {
  return fetchRailData('trains/search', {
    from: from.toUpperCase(),
    to: to.toUpperCase(),
    date,
  });
}

async function fetchStationTimetable(code, date) {
  return fetchRailData(
    `trains/stations/${encodeURIComponent(code.toUpperCase())}/timetable/${encodeURIComponent(date)}`,
  );
}

function istParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const value = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return {
    date: `${value.year}-${value.month}-${value.day}`,
    hour: Number(value.hour),
    minute: Number(value.minute),
  };
}

function relativeTimeWindow(question) {
  const duration = '(\\d+(?:\\.\\d+)?)\\s*(h(?:rs?|ours?|ourses?)?|m(?:ins?|inutes?))';
  const past = question.match(new RegExp(
    `\\b(?:(?:(?:in|during|within)\\s+)?(?:the\\s+)?(?:last|past|previous)|within)\\s+${duration}\\b`,
    'i',
  )) || question.match(new RegExp(`\\b${duration}\\s+ago\\b`, 'i'));
  const future = question.match(new RegExp(
    `\\b(?:(?:in\\s+(?:the\\s+)?(?:next\\s+)?)|next\\s+)?${duration}\\b`,
    'i',
  ));
  const relative = past || future;
  if (!relative) return null;
  const amount = Number(relative[1]);
  const unit = relative[2].toLowerCase();
  const minutes = unit.startsWith('h') ? amount * 60 : amount;
  const now = istParts();
  const currentMinute = now.hour * 60 + now.minute;
  const isPast = Boolean(past);
  return {
    start: isPast ? currentMinute - minutes : currentMinute,
    end: isPast ? currentMinute : currentMinute + minutes,
    direction: isPast ? 'past' : 'future',
    label: `${isPast ? 'last' : 'next'} ${relative[1]} ${unit}`,
  };
}

function absoluteTimeWindow(question) {
  const clock = (value, meridiem) => {
    let hour = Number(value);
    if (meridiem) {
      const suffix = meridiem.toLowerCase();
      if (suffix.startsWith('pm') && hour !== 12) hour += 12;
      if (suffix.startsWith('am') && hour === 12) hour = 0;
    }
    return hour * 60;
  };
  const clockPattern = '(\\d{1,2})(?:[:](\\d{2}))?\\s*(am|pm)?';
  const between = question.match(new RegExp(`\\bbetween\\s+${clockPattern}\\s*(?:and|to)\\s+${clockPattern}\\b`, 'i'));
  if (between) {
    return { start: clock(between[1], between[3]) + Number(between[2] || 0), end: clock(between[4], between[6]) + Number(between[5] || 0), label: 'requested time range' };
  }
  const after = question.match(new RegExp(`\\b(?:after|from)\\s+${clockPattern}\\b`, 'i'));
  if (after) return { start: clock(after[1], after[3]) + Number(after[2] || 0), end: 1440, label: 'requested time range' };
  const before = question.match(new RegExp(`\\bbefore\\s+${clockPattern}\\b`, 'i'));
  if (before) return { start: 0, end: clock(before[1], before[3]) + Number(before[2] || 0), label: 'requested time range' };
  if (/\bmorning\b/i.test(question)) return { start: 300, end: 720, label: 'morning' };
  if (/\bafternoon\b/i.test(question)) return { start: 720, end: 1020, label: 'afternoon' };
  if (/\bevening\b/i.test(question)) return { start: 1020, end: 1260, label: 'evening' };
  if (/\bnight\b/i.test(question)) return { start: 1260, end: 1440, label: 'night' };
  return null;
}

function timeMinutes(value) {
  const match = String(value || '').match(/^(\d{1,2}):(\d{2})$/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

function filterByRelativeTime(searchResponse, window) {
  if (!window || !searchResponse?.data) return searchResponse;
  const data = searchResponse.data.filter((train) => {
    const departure = timeMinutes(train.departure);
    if (departure == null) return false;
    if (window.direction === 'past' && window.start < 0) {
      return departure >= 1440 + window.start || departure <= window.end;
    }
    if (window.direction === 'past') {
      return departure >= window.start && departure <= window.end;
    }
    if (window.end >= 1440) {
      return departure >= window.start || departure <= window.end - 1440;
    }
    return departure >= window.start && departure <= window.end;
  });
  return { ...searchResponse, data };
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function questionDate(question) {
  const explicit = question.match(/\b(20\d{2}-\d{2}-\d{2}|(?:\d{1,2}[/-]){2}20\d{2})\b/);
  if (explicit) {
    const value = explicit[1];
    if (/^\d{4}-/.test(value)) return value;
    const parts = value.split(/[/-]/);
    if (parts.length === 3) return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
  }
  const today = istParts().date;
  if (/\byesterday\b/i.test(question)) return addDays(today, -1);
  if (/\btomorrow\b/i.test(question)) return addDays(today, 1);
  if (/\btoday\b/i.test(question)) return today;
  return null;
}

function dayFilter(question) {
  if (/\bonly\s+(?:week\s*days|business\s*days)\b|\bweekday(s)?\b/i.test(question)) return 'weekdays';
  if (/\bonly\s+weekends\b|\bweekend(s)?\b/i.test(question)) return 'weekends';
  const namedDays = [
    [/\b(?:sun|sunday)s?\b/i, 'Sun'],
    [/\b(?:mon|monday)s?\b/i, 'Mon'],
    [/\b(?:tue|tues|tuesday)s?\b/i, 'Tue'],
    [/\bwed(?:nesday)?s?\b/i, 'Wed'],
    [/\bthu(?:r|rs)?(?:day)?s?\b/i, 'Thu'],
    [/\bfri(?:day)?s?\b/i, 'Fri'],
    [/\bsat(?:urday)?s?\b/i, 'Sat'],
  ];
  const requestedDays = namedDays.filter(([pattern]) => pattern.test(question)).map(([, day]) => day);
  return requestedDays.length > 0 ? requestedDays : null;
}

function filterByDay(searchResponse, filter) {
  if (!filter || !searchResponse?.data) return searchResponse;
  const weekdays = new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const selectedDays = filter === 'weekdays'
    ? weekdays
    : filter === 'weekends'
      ? new Set(['Sat', 'Sun'])
      : new Set(filter);
  const data = searchResponse.data.filter((train) => {
    const days = train.runningDays || [];
    return days.some((day) => selectedDays.has(day));
  });
  return { ...searchResponse, data };
}

app.get('/api/train/:trainNumber', async (req, res) => {
  try {
    res.json(await fetchTrainStatus(req.params.trainNumber));
  } catch (error) {
    console.error(error);
    if (error instanceof RailProviderError) {
      return res.status(502).json({ error: error.message, upstreamStatus: error.status });
    }
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch train status' });
  }
});

app.get('/api/trains/search', async (req, res) => {
  const from = String(req.query.from || '').trim().toUpperCase();
  const to = String(req.query.to || '').trim().toUpperCase();
  const date = String(req.query.date || '').trim();

  if (!from || !to || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'from, to, and date (YYYY-MM-DD) are required' });
  }

  try {
    res.json(await searchTrains(from, to, date));
  } catch (error) {
    console.error(error);
    if (error instanceof RailProviderError) {
      return res.status(502).json({ error: error.message, upstreamStatus: error.status });
    }
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to search trains' });
  }
});

app.get('/api/stations/:code/timetable/:date', async (req, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const date = String(req.params.date || '').trim();

  if (!/^[A-Z0-9]{2,6}$/.test(code) || !/^20\d{2}-\d{2}-\d{2}$/.test(date)) {
    return res.status(400).json({ error: 'A valid station code and date (YYYY-MM-DD) are required' });
  }

  try {
    res.json(await fetchStationTimetable(code, date));
  } catch (error) {
    console.error(error);
    if (error instanceof RailProviderError) {
      return res.status(502).json({ error: error.message, upstreamStatus: error.status });
    }
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to fetch station timetable' });
  }
});

app.post('/api/agent/train-status', async (req, res) => {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const question = String(req.body.question || 'Summarize the live train status.');
  const history = Array.isArray(req.body.history)
    ? req.body.history
        .filter((message) => message && (message.role === 'user' || message.role === 'assistant') && typeof message.text === 'string')
        .slice(-6)
        .map((message) => `${message.role === 'user' ? 'User' : 'Assistant'}: ${message.text.slice(-900)}`)
        .join('\n')
        .slice(-4000)
    : '';
  const systemDateTime = new Date().toISOString();
  const systemDate = istParts().date;
  const timeWindow = relativeTimeWindow(question) || absoluteTimeWindow(question);
  const requestedDate = questionDate(question);
  const requestedDayFilter = dayFilter(question);
  const asksForAlternatives = /\b(?:alternatives?|miss(?:ed|ing)?|cannot catch|can't catch|unable to catch)\b/i.test(question);
  const forceTrainRouteSearch = Boolean(requestedDayFilter || timeWindow)
    && !asksForAlternatives
    && (/\bbetween\b/i.test(question) || /\bfrom\b[\s\S]*\b(?:to|towards)\b/i.test(question));
  const systemPrompt = `You are MyTrain-Agent, a general-purpose assistant for Indian train and station information. You are not limited to alternative-train searches.

Answer questions using the available railway tools and their returned data. Select the tool that matches the user's intent:
- Live running position or delay for a train: get_train_status.
- Trains operating between two stations, including weekday/weekend/running-day filters: search_trains.
- Alternative trains only when the user asks for alternatives or says they may miss/cannot catch a specific train: search_alternative_trains.
- Arrivals/departures scheduled at one station on a date: get_station_timetable.
- Seat availability: get_train_availability.
- Fare: get_train_fare.
- Cancellations: get_cancelled_trains.
- Vacant seats after chart preparation: get_chart_vacant_seats.
- Booking or current status for a provided PNR: get_pnr_status.

Do not claim a supported request is outside your capabilities or route a general train search to the alternatives tool. For running-day requests, use search_trains and filter its results by runningDays. Resolve station names to IRCTC station codes when clear; ask a concise clarification if a required station, train, class, quota, date, or PNR is ambiguous or missing and cannot safely default.

Current UTC date/time: ${systemDateTime}. Current India Standard Time date: ${systemDate}. Use the current IST date when no date is stated for a timetable, route, availability, or chart-vacancy request. Convert relative dates to the format required by the selected tool. A past interval such as "in the last hour", "during the past 1 hour", or "1 hour ago" means departures in the interval ending now, never the next hour; a future interval such as "in the next hour" means departures starting now. Filter using the current India Standard Time. Route and station timetable results are scheduled timetable data, not proof that a train actually departed; label recent past results as scheduled departures and do not claim actual departure without live confirmation. After tool results arrive, synthesize all returned results into one clear answer and do not repeat calls for data already returned. Use conversation context to resolve follow-up references, while giving precedence to the current question. Do not invent train or station data; clearly explain when the available tools do not provide the requested detail.`;
  const initialUserContent = `${history ? `Conversation context:\n${history}\n\n` : ''}Current question:\n${question}`;

  if (!anthropicKey) {
    return res.status(503).json({ error: 'ANTHROPIC_API_KEY is not configured' });
  }
  const headers = {
    'content-type': 'application/json',
    'x-api-key': anthropicKey,
    'anthropic-version': '2023-06-01',
  };
  const requestTools = forceTrainRouteSearch
    ? railwayTools.filter((tool) => tool.name === 'search_trains')
    : railwayTools;

  try {
    const firstResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6',
        max_tokens: 1200,
        system: systemPrompt,
        output_config: { effort: 'low' },
        tools: requestTools,
        messages: [{
          role: 'user',
          content: initialUserContent,
        }],
      }),
    });
    if (!firstResponse.ok) {
      throw new Error(`AI service returned ${firstResponse.status}: ${await firstResponse.text()}`);
    }

    const firstMessage = await firstResponse.json();
    const toolUses = firstMessage.content?.filter((block) => block.type === 'tool_use') || [];
    if (toolUses.length === 0) {
      const text = firstMessage.content?.filter((block) => block.type === 'text').map((block) => block.text).join('\n');
      if (!text) {
        console.error('AI service response without text or tool calls:', JSON.stringify(firstMessage));
        return res.status(502).json({ error: 'AI service did not return a response' });
      }
      return res.json({ answer: text, trainData: null, toolResponses: [] });
    }

    let trainData = null;
    let alternatives = null;
    let trainSearchTitle = 'Alternative trains';
    const toolResults = [];
    const toolResponses = [];
    for (const toolUse of toolUses) {
      const result = await executeRailwayTool(toolUse, {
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
      });
      const data = result.data;
      if ('trainData' in result) trainData = result.trainData;
      if ('alternatives' in result) {
        alternatives = result.alternatives;
        trainSearchTitle = result.trainSearchTitle;
      }
      toolResponses.push({ tool: toolUse.name, data });
      toolResults.push({
        type: 'tool_result',
        tool_use_id: toolUse.id,
        content: typeof data === 'string' ? data : JSON.stringify(data),
      });
    }

    const finalResponse = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-6',
        max_tokens: 2048,
        system: systemPrompt,
        output_config: { effort: 'low' },
        messages: [
          {
            role: 'user',
            content: initialUserContent,
          },
          {
            role: 'assistant',
            content: firstMessage.content.filter((block) => block.type !== 'thinking' && block.type !== 'redacted_thinking'),
          },
          { role: 'user', content: toolResults },
        ],
      }),
    });
    if (!finalResponse.ok) {
      throw new Error(`AI service returned ${finalResponse.status}: ${await finalResponse.text()}`);
    }

    const finalMessage = await finalResponse.json();
    const answer = Array.isArray(finalMessage.content)
      ? finalMessage.content
          .filter((block) => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text)
          .join('\n')
          .trim()
      : '';
    if (!answer) {
      console.error('AI service final response without text blocks:', JSON.stringify(finalMessage));
      return res.status(502).json({ error: 'AI service did not return a final text response' });
    }
    res.json({ answer, trainData, alternatives: alternatives?.data || null, trainSearchTitle, toolResponses });
  } catch (error) {
    console.error(error);
    const errorMessage = error instanceof Error ? error.message : 'Agent request failed';
    if (error instanceof RailProviderError) {
      return res.status(502).json({ error: errorMessage, upstreamStatus: error.status });
    }
    return res.status(500).json({ error: errorMessage });
  }
});

app.listen(3001, () => {
  console.log('Proxy server running on http://localhost:3001');
});