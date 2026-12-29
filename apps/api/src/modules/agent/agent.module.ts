import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CvsModule } from '../cvs/cvs.module';
import { McpModule } from '../mcp/mcp.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { AgentController } from './agent.controller';
import { AgentService } from './agent.service';
import { LlmService } from './llm.service';
import { AgentSession, AgentSessionSchema } from './schemas/agent-session.schema';

@Module({
  imports: [
    ProfilesModule,
    CvsModule,
    McpModule,
    MongooseModule.forFeature([{ name: AgentSession.name, schema: AgentSessionSchema }]),
  ],
  controllers: [AgentController],
  providers: [LlmService, AgentService],
  exports: [AgentService],
})
export class AgentModule {}
