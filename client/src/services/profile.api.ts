import type { PersonalProfileUpdate, PhysicalProfileUpdate, User, WeightLog, WeightLogInput, WeightLogUpdate } from '@gym/shared';
import type { ExportCsvDataset, ExportFormat } from '@gym/shared';
import { request, requestFile, type DownloadedFile } from './http-client';

/** Weight-log writes answer the entry (or null on delete) + the user with the refreshed current weight. */
export interface WeightLogResult {
  log: WeightLog | null;
  user: User;
}

export const profileApi = {
  updatePersonal: (input: PersonalProfileUpdate): Promise<User> => request('PUT', '/profile/personal', input),
  updatePhysical: (input: PhysicalProfileUpdate): Promise<User> => request('PUT', '/profile/physical', input),
  weightLogs: (): Promise<WeightLog[]> => request('GET', '/profile/weight-logs'),
  addWeightLog: (input: WeightLogInput): Promise<WeightLogResult> => request('POST', '/profile/weight-logs', input),
  /** 409 WEIGHT_LOG_DATE_EXISTS if the new day already has a weigh-in. */
  updateWeightLog: (logId: string, input: WeightLogUpdate): Promise<WeightLogResult> =>
    request('PUT', `/profile/weight-logs/${encodeURIComponent(logId)}`, input),
  /** Backup download: full JSON, or CSV of the logged sets / weigh-ins. */
  exportData: (format: ExportFormat, data: ExportCsvDataset = 'sets'): Promise<DownloadedFile> =>
    requestFile(`/profile/export?format=${format}&data=${data}`, `auraworkout.${format}`),
  deleteWeightLog: (logId: string): Promise<WeightLogResult> => request('DELETE', `/profile/weight-logs/${encodeURIComponent(logId)}`),
};
