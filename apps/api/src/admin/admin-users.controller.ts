import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserQueryDto } from './dto/user-query.dto';
import { UsersService } from './users.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles('ADMIN')
@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List platform accounts with search and filters' })
  list(@Query() query: UserQueryDto) {
    return this.users.list(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Full profile of one account with all related records' })
  detail(@Param('id') id: string) {
    return this.users.detail(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Activate/deactivate an account or change its role' })
  update(@CurrentUser('id') actorId: string, @Param('id') id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto, actorId);
  }
}
