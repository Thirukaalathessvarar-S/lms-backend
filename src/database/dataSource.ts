import { DataSource } from 'typeorm';
import { ENV_FILE } from '../common/constants/envFile.js';

process.loadEnvFile(ENV_FILE);

// Used only by the TypeORM command line. Migrations need the direct connection.
export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL_UNPOOLED,
  entities: ['dist/**/*.entity.js'],
  migrations: ['dist/database/migration/*.js'],
  synchronize: false,
});
