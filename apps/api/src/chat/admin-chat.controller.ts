import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Sse,
  type MessageEvent,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Observable } from 'rxjs';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ChatEventsService } from './chat-events.service';
import { ChatService } from './chat.service';
import { AdminChatQueryDto } from './dto/admin-chat-query.dto';
import { SendChatMessageDto } from './dto/send-chat-message.dto';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/chat')
export class AdminChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly events: ChatEventsService,
  ) {}

  @Get('conversations')
  @ApiOperation({ summary: 'List live chat conversations with unread counts' })
  list(@Query() query: AdminChatQueryDto) {
    return this.chat.listForAdmin(query.q);
  }

  @Get('status')
  @ApiOperation({ summary: 'Support presence and waiting count' })
  async status() {
    const list = await this.chat.listForAdmin();
    return { online: list.online, totalUnread: list.totalUnread, waiting: list.waiting };
  }

  @Sse('stream')
  @ApiOperation({ summary: 'Server-sent events for all live chat conversations' })
  stream(): Observable<MessageEvent> {
    return this.events.streamForAdmin();
  }

  @Get('conversations/:id')
  @ApiOperation({ summary: 'Get a live chat conversation with messages' })
  detail(@Param('id') id: string) {
    return this.chat.getForAdmin(id);
  }

  @Post('conversations/:id/messages')
  @ApiOperation({ summary: 'Reply in a live chat conversation' })
  send(
    @CurrentUser('id') adminId: string,
    @Param('id') id: string,
    @Body() dto: SendChatMessageDto,
  ) {
    return this.chat.sendFromAdmin(adminId, id, dto.body);
  }

  @Post('conversations/:id/read')
  @ApiOperation({ summary: 'Mark a conversation as read by support' })
  read(@Param('id') id: string) {
    return this.chat.markAdminRead(id);
  }

  @Post('conversations/:id/typing')
  @HttpCode(204)
  @ApiOperation({ summary: 'Broadcast that support is typing' })
  async typing(@Param('id') id: string): Promise<void> {
    await this.chat.setAdminTyping(id);
  }

  @Post('conversations/:id/close')
  @ApiOperation({ summary: 'Close / end a live chat conversation' })
  close(@CurrentUser('id') adminId: string, @Param('id') id: string) {
    return this.chat.closeByAdmin(adminId, id);
  }
}
