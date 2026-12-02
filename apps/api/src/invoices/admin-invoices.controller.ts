import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { InvoiceQueryDto } from './dto/invoice-query.dto';
import { InvoicesService } from './invoices.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/invoices')
export class AdminInvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  @ApiOperation({ summary: 'List every invoice with filters' })
  list(@Query() query: InvoiceQueryDto) {
    return this.invoices.listAll(query);
  }

  @Post('backfill')
  @ApiOperation({ summary: 'Issue invoices for paid payments that have none' })
  backfill() {
    return this.invoices.backfill();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get any invoice by id' })
  get(@Param('id') id: string) {
    return this.invoices.getAny(id);
  }
}
