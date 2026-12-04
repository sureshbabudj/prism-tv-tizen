import {
  normalizeAndGroupChannels,
  type NormalizationInput,
  type NormalizationOptions,
  type NormalizationResult,
} from '../api/channelNormalizer';

export interface WorkerRequestMessage {
  id: number;
  payload: NormalizationInput;
  options?: NormalizationOptions;
}

export interface WorkerResponseMessage {
  id: number;
  result?: NormalizationResult;
  error?: string;
}

self.onmessage = (event: MessageEvent<WorkerRequestMessage>) => {
  const { id, payload, options } = event.data;
  try {
    const result = normalizeAndGroupChannels(payload, options);
    const response: WorkerResponseMessage = { id, result };
    self.postMessage(response);
  } catch (err) {
    const response: WorkerResponseMessage = {
      id,
      error: err instanceof Error ? err.message : 'Worker normalization failed',
    };
    self.postMessage(response);
  }
};
