import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { KnowledgeExploreFilters } from '../rag/rag.service';
import { KnowledgeService } from './knowledge.service';

@Controller('knowledge')
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get('documents')
  @Header('Cache-Control', 'no-store')
  listDocuments() {
    return this.knowledge.getLibrary();
  }

  @Post('search')
  search(@Body() body: { query?: string } & KnowledgeExploreFilters) {
    return this.knowledge.search(body?.query ?? '', {
      k: body?.k,
      document_number: body?.document_number,
      manufacturer: body?.manufacturer,
      model: body?.model,
      series: body?.series,
      scope: body?.scope,
    });
  }

  @Post('ask')
  ask(@Body() body: { query?: string } & KnowledgeExploreFilters) {
    return this.knowledge.ask(body?.query ?? '', {
      k: body?.k,
      document_number: body?.document_number,
      manufacturer: body?.manufacturer,
      model: body?.model,
      series: body?.series,
      scope: body?.scope,
    });
  }
}
