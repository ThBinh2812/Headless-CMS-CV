import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { BUILT_IN_TEMPLATES, COMPONENT_REGISTRY } from '@cv-cms/shared';

@ApiTags('Templates & Registry')
@Controller('templates')
export class TemplatesController {
  @Get()
  listTemplates() {
    return BUILT_IN_TEMPLATES.map((t) => ({
      slug: t.slug,
      name: t.name,
      category: t.category,
      description: t.description,
      previewAccent: t.previewAccent,
    }));
  }

  @Get('registry/components')
  getComponentRegistry() {
    return COMPONENT_REGISTRY;
  }

  @Get(':slug')
  getTemplate(@Param('slug') slug: string) {
    const found = BUILT_IN_TEMPLATES.find((t) => t.slug === slug);
    if (!found) throw new NotFoundException(`Template "${slug}" không tồn tại`);
    return found;
  }
}
