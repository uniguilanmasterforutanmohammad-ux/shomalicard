import { Body, Controller, Delete, HttpCode, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { ConfirmMediaDto, PresignMediaDto } from './dto/media.dto';
import { MediaService } from './media.service';

@ApiTags('businesses')
@ApiBearerAuth()
@Controller('businesses/:businessId/media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Post('presign')
  @ApiOperation({ summary: 'Create a presigned URL for a business image upload' })
  presign(
    @CurrentUser('id') userId: string,
    @Param('businessId') businessId: string,
    @Body() dto: PresignMediaDto,
  ) {
    return this.media.presign(userId, businessId, dto);
  }

  @Post()
  @ApiOperation({ summary: 'Register an uploaded business image' })
  confirm(
    @CurrentUser('id') userId: string,
    @Param('businessId') businessId: string,
    @Body() dto: ConfirmMediaDto,
  ) {
    return this.media.confirm(userId, businessId, dto);
  }

  @Delete(':mediaId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a business image' })
  async remove(
    @CurrentUser('id') userId: string,
    @Param('businessId') businessId: string,
    @Param('mediaId') mediaId: string,
  ): Promise<void> {
    await this.media.remove(userId, businessId, mediaId);
  }
}
