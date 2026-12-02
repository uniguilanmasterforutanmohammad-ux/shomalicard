import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { InvoiceQueryDto } from './dto/invoice-query.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('invoices')
@ApiBearerAuth()
@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List the current user invoices' })
  list(@CurrentUser('id') userId: string, @Query() query: InvoiceQueryDto) {
    return this.invoices.listForUser(userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one of the current user invoices' })
  get(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.invoices.getForUser(userId, id);
  }
}
