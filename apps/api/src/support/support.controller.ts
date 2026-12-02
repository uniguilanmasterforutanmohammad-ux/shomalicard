import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AddTicketMessageDto } from './dto/add-ticket-message.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { SupportService } from './support.service';

@ApiTags('support')
@ApiBearerAuth()
@Controller('support/tickets')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  @ApiOperation({ summary: 'List my support tickets' })
  list(@CurrentUser('id') userId: string) {
    return this.support.listMine(userId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a support ticket' })
  create(@CurrentUser('id') userId: string, @Body() dto: CreateTicketDto) {
    return this.support.create(userId, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one of my tickets with its conversation' })
  detail(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.support.getMine(userId, id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Reply to my ticket' })
  reply(
    @CurrentUser('id') userId: string,
    @Param('id') id: string,
    @Body() dto: AddTicketMessageDto,
  ) {
    return this.support.replyMine(userId, id, dto);
  }

  @Post(':id/close')
  @ApiOperation({ summary: 'Close my ticket' })
  close(@CurrentUser('id') userId: string, @Param('id') id: string) {
    return this.support.closeMine(userId, id);
  }
}
