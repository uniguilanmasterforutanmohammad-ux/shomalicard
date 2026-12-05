import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export const TRACKABLE_METRICS = [
  'CARD_VIEW',
  'BIOLINK_VIEW',
  'PROFILE_VIEW',
  'CONTACT_CLICK',
] as const;
export type TrackableMetric = (typeof TRACKABLE_METRICS)[number];

export class RecordViewDto {
  @ApiProperty({ enum: TRACKABLE_METRICS })
  @IsIn(TRACKABLE_METRICS)
  metric!: TrackableMetric;
}
