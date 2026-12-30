import type { AgentToolResponse } from './api';

export interface Stop {
  stationName: string;
  arrives: string | null;
  departs: string | null;
  status: string;
}

export interface TrainData {
  trainName: string;
  currentLocation: string;
  currentDelayStr?: string;
  stops: Stop[];
}

export interface AlternativeTrain {
  trainNo: string;
  trainName: string;
  trainType?: string;
  fromStation?: string;
  toStation?: string;
  trainSrc?: string;
  trainDstn?: string;
  departure?: string;
  arrival?: string;
  durationStr?: string;
  durationMin?: number;
  fromStationName?: string;
  toStationName?: string;
  runningDays?: string[];
  classes?: string[];
  distance?: string | number;
  halts?: number;
  fromStationDayOffset?: number;
  toStationDayOffset?: number;
  estimatedFare?: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

export function isAgentToolResponse(value: unknown): value is AgentToolResponse {
  return typeof value === 'object'
    && value !== null
    && 'tool' in value
    && typeof value.tool === 'string'
    && 'data' in value;
}
