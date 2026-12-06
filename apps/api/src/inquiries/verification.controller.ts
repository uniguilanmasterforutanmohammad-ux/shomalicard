import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import {
  CheckoutVerificationDto,
  StartVerificationDto,
  SubmitVerificationStepDto,
} from './dto/verification.dto';
import { VerificationService } from './verification.service';

@ApiTags('verifications')
@Controller('verifications')
export class VerificationController {
  constructor(private readonly verifications: VerificationService) {}

  @Public()
  @Get('catalog')
  @ApiOperation({ summary: 'Public verification catalog and tick configurations' })
  catalog() {
    return this.verifications.catalog();
  }

  @ApiBearerAuth()
  @Get()
  @ApiOperation({ summary: 'List my verification requests' })
  list(@CurrentUser('id') userId: string) {
    return this.verifications.listMine(userId);
  }

  @ApiBearerAuth()
  @Get('results')
  @ApiOperation({ summary: 'List my stored inquiry results' })
  results(@CurrentUser('id') userId: string) {
    return this.verifications.listResults(userId);
  }

  @ApiBearerAuth()
  @Get('profile')
  @ApiOperation({ summary: 'Profile summary derived from my successful inquiries' })
  profile(@CurrentUser('id') userId: string) {
    return this.verifications.profile(userId);
  }

  @ApiBearerAuth()
  @Post('start')
  @ApiOperation({ summary: 'Start a verification request' })
  start(@CurrentUser('id') userId: string, @Body() dto: StartVerificationDto) {
    return this.verifications.start(userId, dto.type);
  }

  @ApiBearerAuth()
  @Get(':id')
  @ApiOperation({ summary: 'Get one of my verification requests' })
  detail(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.verifications.getMine(userId, id);
  }

  @ApiBearerAuth()
  @Post(':id/steps/:stepId')
  @ApiOperation({ summary: 'Store collected information for one step' })
  submitStep(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Param('stepId') stepId: string,
    @Body() dto: SubmitVerificationStepDto,
  ) {
    return this.verifications.submitStep(userId, id, stepId, dto.input);
  }

  @ApiBearerAuth()
  @Post(':id/input')
  @ApiOperation({ summary: 'Store the merged, deduplicated verification form' })
  submitInput(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: SubmitVerificationStepDto,
  ) {
    return this.verifications.submitInput(userId, id, dto.input);
  }

  @ApiBearerAuth()
  @Post(':id/checkout')
  @ApiOperation({ summary: 'Create the verification invoice/payment' })
  checkout(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: CheckoutVerificationDto,
  ) {
    return this.verifications.checkout(userId, id, dto?.useWallet);
  }

  @ApiBearerAuth()
  @Post(':id/retry')
  @ApiOperation({ summary: 'Retry a failed verification (free for technical errors)' })
  retry(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: CheckoutVerificationDto,
  ) {
    return this.verifications.retry(userId, id, dto?.useWallet);
  }
}
