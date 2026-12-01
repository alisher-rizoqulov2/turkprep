import { BadRequestException } from '@nestjs/common';
import { ArrayMaxSize, IsArray } from 'class-validator';

export class AnswersBody {
  @IsArray() @ArrayMaxSize(400) answers: unknown[];
}

export function parseAnswers(raw: unknown[], expected: number): (number | null)[] {
  const valid = raw.length === expected
    && raw.every((v) => v === null || (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 5));
  if (!valid) throw new BadRequestException("Javoblar formati noto'g'ri");
  return raw as (number | null)[];
}
