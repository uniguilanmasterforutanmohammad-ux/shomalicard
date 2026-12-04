import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { createReadStream } from 'node:fs';
import { Roles } from '../common/decorators/roles.decorator';
import { BackupService } from './backup.service';
import { BackupSettingsDto, CreateBackupDto, RestoreBackupDto } from './dto/backup.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/backup')
export class BackupController {
  constructor(private readonly backup: BackupService) {}

  @Get('status')
  @ApiOperation({ summary: 'Backup storage, schedule and last-run status' })
  status() {
    return this.backup.status();
  }

  @Get('settings')
  @ApiOperation({ summary: 'Read automatic backup settings' })
  settings() {
    return this.backup.getSettings();
  }

  @Put('settings')
  @ApiOperation({ summary: 'Update automatic backup settings' })
  updateSettings(@Body() dto: BackupSettingsDto) {
    return this.backup.updateSettings(dto);
  }

  @Get()
  @ApiOperation({ summary: 'List available backups (local and drive)' })
  list() {
    return this.backup.list();
  }

  @Post()
  @ApiOperation({ summary: 'Create a full-site backup now' })
  create(@Body() dto: CreateBackupDto) {
    return this.backup.create(dto);
  }

  @Get(':id/download')
  @ApiOperation({ summary: 'Download a backup archive' })
  async download(
    @Param('id') id: string,
    @Query('source') source: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const path = await this.backup.resolveArchive(id, source === 'drive' ? 'drive' : 'local');
    response.set({
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${id}"`,
    });
    return new StreamableFile(createReadStream(path));
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a backup archive' })
  async remove(@Param('id') id: string, @Query('source') source: string | undefined) {
    await this.backup.remove(id, source === 'drive' ? 'drive' : 'local');
    return { deleted: id };
  }

  @Post(':id/restore')
  @ApiOperation({ summary: 'Restore the database and object storage from a backup' })
  restore(@Param('id') id: string, @Body() dto: RestoreBackupDto) {
    return this.backup.restore(id, dto.source ?? 'local', dto.confirmation);
  }
}
