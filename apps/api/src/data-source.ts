import 'reflect-metadata';
import 'dotenv/config';
import { DataSource } from 'typeorm';
import { typeormOptions } from './typeorm.options';

export default new DataSource(typeormOptions(process.env.DATABASE_URL!));
