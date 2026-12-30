import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { CvsModule } from '../cvs/cvs.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { WebReaderModule } from '../web-reader/web-reader.module';
import { AgentController } from './agent.controller';
import { AgentService } from './agent.service';
import { AgentSession, AgentSessionSchema } from './schemas/agent-session.schema';
import { LangChainLlmService } from './services/langchain-llm.service';

@Module({
  imports: [
    ProfilesModule,
    CvsModule,
    WebReaderModule,
    MongooseModule.forFeature([{ name: AgentSession.name, schema: AgentSessionSchema }]),
  ],
  controllers: [AgentController],
  providers: [LangChainLlmService, AgentService],
  exports: [AgentService],
})
export class AgentModule {}
