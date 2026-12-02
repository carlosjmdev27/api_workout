import type { Request, Response } from 'express';
import type { ExportQuery } from '@gym/shared';
import { userIdOf } from '../middlewares/auth.middleware.js';
import type { ExportService } from '../services/export.service.js';

/** GET /api/profile/export: sends the backup as a file download (not the JSON envelope). */
export class ExportController {
  private readonly service: ExportService;

  constructor(service: ExportService) {
    this.service = service;
  }

  /** req.query was replaced by the parsed ExportQuery (validateQuery). */
  download = async (req: Request<Record<string, string>, unknown, unknown, ExportQuery>, res: Response): Promise<void> => {
    const file = await this.service.export(userIdOf(req), req.query);
    res.set({
      'Content-Type': file.contentType,
      'Content-Disposition': `attachment; filename="${file.filename}"`,
      'Cache-Control': 'no-store', // Personal data: never kept by a proxy or the browser cache.
    });
    res.status(200).send(file.body);
  };
}
