import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AgentModule } from './modules/agent/agent.module';
import { AuthModule } from './modules/auth/auth.module';
import { CvsModule } from './modules/cvs/cvs.module';
import { McpModule } from './modules/mcp/mcp.module';
import { PdfModule } from './modules/pdf/pdf.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { TemplatesModule } from './modules/templates/templates.module';

@Controller('health')
class HealthController {
  @Get()
  check() {
    return { status: 'ok', service: 'headless-cms-cv-v2-api', timestamp: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.get<string>('MONGODB_URI') || 'mongodb://127.0.0.1:27017/headless-cms-cv-v2',
      }),
    }),
    AuthModule,
    ProfilesModule,
    TemplatesModule,
    CvsModule,
    McpModule,
    AgentModule,
    PdfModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
