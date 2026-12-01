import { applyDecorators } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { compare, hash } from 'bcryptjs';

// bcrypt faqat birinchi 72 baytni hisobga oladi
export const IsPassword = () => applyDecorators(IsString(), MinLength(8), MaxLength(72));
export const hashPassword = (plain: string) => hash(plain, 12);
export const verifyPassword = (plain: string, hashed: string) => compare(plain, hashed);
