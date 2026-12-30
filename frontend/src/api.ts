// src/api.ts
const BASE_URL = 'http://localhost:3001/api/train/';
const AGENT_URL = 'http://localhost:3001/api/agent/train-status';
const TRAIN_SEARCH_URL = 'http://localhost:3001/api/trains/search';

export interface AgentToolResponse {
  tool: string;
  data: unknown;
}

async function getResponseError(response: Response, fallback: string) {
  const body = await response.text();
  if (!body) return fallback;

  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === 'object' && parsed !== null && 'error' in parsed && typeof parsed.error === 'string') {
      return parsed.error;
    }
    if (typeof parsed === 'object' && parsed !== null && 'message' in parsed && typeof parsed.message === 'string') {
      return parsed.message;
    }
  } catch {
    return body;
  }

  return body;
}

export async function fetchTrainStatus(trainNumber: string) {
  const response = await fetch(`${BASE_URL}${trainNumber}`);

  if (!response.ok) {
    throw new Error(await getResponseError(response, 'Failed to fetch train status'));
  }

  return response.json();
}

export async function askTrainAgent(
  trainNumber: string,
  question: string,
  history: Array<{ role: 'user' | 'assistant'; text: string }> = [],
) {
  const response = await fetch(AGENT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ trainNumber, question, history }),
  });

  if (!response.ok) {
    throw new Error(await getResponseError(response, 'Failed to run train status agent'));
  }

  return response.json();
}

export async function searchTrains(from: string, to: string, date: string) {
  const params = new URLSearchParams({ from, to, date });
  const response = await fetch(`${TRAIN_SEARCH_URL}?${params}`);

  if (!response.ok) {
    throw new Error(await getResponseError(response, 'Failed to search trains'));
  }

  return response.json();
}