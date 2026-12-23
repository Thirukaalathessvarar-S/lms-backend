import { DataSource } from 'typeorm';

process.loadEnvFile('.env.local');

// Used only by the TypeORM command line. Migrations need the direct connection.
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL_UNPOOLED,
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/database/migration/*.js'],
  synchronize: false,
});
