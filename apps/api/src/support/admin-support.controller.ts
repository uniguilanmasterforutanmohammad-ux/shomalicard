import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { AddTicketMessageDto } from './dto/add-ticket-message.dto';
import { TicketQueryDto } from './dto/ticket-query.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { SupportService } from './support.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/tickets')
export class AdminSupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  @ApiOperation({ summary: 'List support tickets with status counts' })
  list(@Query() query: TicketQueryDto) {
    return this.support.listForAdmin(query);
  }

  @Get('assignees')
  @ApiOperation({ summary: 'List admins available for ticket assignment' })
  assignees() {
    return this.support.listAssignees();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a ticket with full conversation (including internal notes)' })
  detail(@Param('id') id: string) {
    return this.support.getForAdmin(id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Reply to a ticket or add an internal note' })
  reply(
    @CurrentUser('id') adminId: string,
    @Param('id') id: string,
    @Body() dto: AddTicketMessageDto,
  ) {
    return this.support.replyAsAdmin(adminId, id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update ticket status, priority or assignee' })
  update(@Param('id') id: string, @Body() dto: UpdateTicketDto) {
    return this.support.updateTicket(id, dto);
  }
}
