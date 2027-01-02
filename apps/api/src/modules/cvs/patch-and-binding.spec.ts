import {
  applyPatchOperations,
  BLOCK_PRESETS,
  buildLayoutOutline,
  BUILT_IN_TEMPLATES,
  canDropIntoContainer,
  CanvasNodeSchema,
  collectNodeTranslatableScope,
  collectScopedNodeDetails,
  computeTranslatableFingerprint,
  CvDocumentState,
  detectCvLanguage,
  detectFabricatedCvFields,
  getNodeDragPolicy,
  instantiateBlockPreset,
  isNodeTranslatable,
  removeFabricatedItemByPath,
  resolveBindingValue,
  sanitizeDataStoreForPublic,
  translateStandardHeading,
  validateLayoutSanity,
} from '@cv-cms/shared';

describe('Shared CMS Engine — Flat Node Patches, Drag Policy & Token-Efficient Outline', () => {
  const sampleDoc: CvDocumentState = {
    title: 'Test CV',
    slug: 'test-cv',
    ...JSON.parse(JSON.stringify(BUILT_IN_TEMPLATES[0].document)),
  };

  it('masks sensitive fields when maskSensitive is true and preserves raw value when false', () => {
    const rawEmail = resolveBindingValue('{{basics.email}}', sampleDoc.dataStore, {
      maskSensitive: false,
    });
    const maskedEmail = resolveBindingValue('{{basics.email}}', sampleDoc.dataStore, {
      maskSensitive: true,
    });
    const maskedPhone = resolveBindingValue('{{basics.phone}}', sampleDoc.dataStore, {
      maskSensitive: true,
    });

    expect(rawEmail).toBe('minhanh.dev@gmail.com');
    expect(maskedEmail).toBe('mi***@gmail.com');
    expect(maskedPhone).toBe('[Hidden on Public View]');

    const sanitized = sanitizeDataStoreForPublic(sampleDoc.dataStore);
    expect(sanitized.basics.email.value).toBe('mi***@gmail.com');
    expect(sanitized.basics.phone.value).toBe('[Hidden on Public View]');
  });

  it('applies atomic add/move/update/delete patch operations cleanly on normalized tree', () => {
    const updated = applyPatchOperations(sampleDoc, [
      {
        op: 'add_node',
        node: {
          id: 'badge_new',
          pageId: 'page_1',
          parentId: null,
          name: 'Custom Note',
          type: 'Text',
          layoutMode: 'absolute',
          frame: {
            x: 100,
            y: 100,
            width: 200,
            height: 'auto',
            rotation: 0,
            zIndex: 20,
            locked: false,
            visible: true,
          },
          props: { fontSize: 12 },
          content: 'Hello {{basics.fullName}}',
          childrenIds: [],
        },
      },
      {
        op: 'move_resize_node',
        nodeId: 'badge_new',
        frame: { x: 150, y: 220, width: 280 },
      },
      {
        op: 'update_theme',
        tokens: { colors: { accent: '#10B981' } },
      },
    ]);

    expect(updated.nodes['badge_new']).toBeDefined();
    expect(updated.nodes['badge_new'].frame.x).toBe(150);
    expect(updated.nodes['badge_new'].frame.width).toBe(280);
    expect(updated.theme.tokens.colors.accent).toBe('#10B981');

    const afterDelete = applyPatchOperations(updated, [{ op: 'delete_node', nodeId: 'badge_new' }]);
    expect(afterDelete.nodes['badge_new']).toBeUndefined();
    expect(afterDelete.pages[0].rootNodeIds).not.toContain('badge_new');
  });

  it('enforces data-safe drag policy: allows sibling flow drag, locks repeater internals', () => {
    const colPolicy = getNodeDragPolicy(sampleDoc.nodes, 'col_main');
    expect(colPolicy.mode).toBe('freeform');
    expect(colPolicy.draggable).toBe(true);

    const secPolicy = getNodeDragPolicy(sampleDoc.nodes, 'sec_experience');
    expect(secPolicy.mode).toBe('flow_item');
    if (secPolicy.mode === 'flow_item') {
      expect(secPolicy.scope).toBe('section');
    }

    // Sibling blocks inside a Section (e.g. text/heading) CAN be dragged vertically & horizontally
    const headingPolicy = getNodeDragPolicy(sampleDoc.nodes, 'main_exp_title');
    expect(headingPolicy.mode).toBe('flow_item');
    if (headingPolicy.mode === 'flow_item') {
      expect(headingPolicy.scope).toBe('child');
    }

    // Repeater itself stays locked to its own Section parent
    const repeaterPolicy = getNodeDragPolicy(sampleDoc.nodes, 'main_exp_repeater');
    expect(repeaterPolicy.mode).toBe('flow_item');
    if (repeaterPolicy.mode === 'flow_item') {
      expect(repeaterPolicy.lockToParent).toBe(true);
    }
    expect(canDropIntoContainer(sampleDoc.nodes, 'main_exp_repeater', 'sec_experience')).toBe(true);
    expect(canDropIntoContainer(sampleDoc.nodes, 'main_exp_repeater', 'sec_projects')).toBe(false);

    // Template internals inside a Repeater are strictly non-draggable to protect {{item.*}} data context
    const templateChildPolicy = getNodeDragPolicy(sampleDoc.nodes, 'tpl_exp_role');
    expect(templateChildPolicy.draggable).toBe(false);
    if (!templateChildPolicy.draggable) {
      expect(templateChildPolicy.code).toBe('inside_repeater');
      expect(templateChildPolicy.suggestParentId).toBe('sec_experience');
    }

    // Never allow dropping external blocks into a Repeater template container
    expect(canDropIntoContainer(sampleDoc.nodes, 'main_summary_text', 'tpl_exp_card')).toBe(false);
  });

  it('builds a token-efficient layout outline and scoped node context', () => {
    const fullSize = JSON.stringify(sampleDoc.nodes).length;
    const outline = buildLayoutOutline(sampleDoc);
    const outlineSize = JSON.stringify(outline).length;

    expect(outline.nodes.length).toBe(Object.keys(sampleDoc.nodes).length);
    // Outline must strip verbose frame/props and reduce payload by >60%
    expect(outlineSize).toBeLessThan(fullSize * 0.4);

    const scoped = collectScopedNodeDetails(sampleDoc.nodes, 'sec_projects');
    const scopedIds = scoped.map((n) => n.id);
    expect(scopedIds).toContain('sec_projects');
    expect(scopedIds).toContain('col_main');
    expect(scopedIds).toContain('main_proj_title');
    expect(scopedIds).not.toContain('c_email');
  });

  it('instantiates all layout column and CV section presets validly against CanvasNodeSchema', () => {
    for (const preset of BLOCK_PRESETS) {
      const { rootNodeId, nodes } = instantiateBlockPreset(preset.id, 'page_1', 'col_main', 480);
      expect(nodes.some((n) => n.id === rootNodeId)).toBe(true);
      for (const n of nodes) {
        expect(() => CanvasNodeSchema.parse(n)).not.toThrow();
      }
      if (preset.id === 'cols-35-65') {
        const root = nodes.find((n) => n.id === rootNodeId)!;
        expect(root.props.direction).toBe('row');
        expect(root.childrenIds).toHaveLength(2);
      }
    }
  });

  it('switches whole-page layout cleanly via apply_layout_blueprint while preserving dataStore', () => {
    const atsTemplate = BUILT_IN_TEMPLATES.find((t) => t.slug === 'ats-clean-executive')!;
    const atsDoc: CvDocumentState = {
      title: 'My ATS CV',
      slug: 'my-ats-cv',
      ...JSON.parse(JSON.stringify(atsTemplate.document)),
    };
    atsDoc.dataStore.basics.fullName = 'TRẦN THÁI BÌNH';

    const twoCol = applyPatchOperations(atsDoc, [
      { op: 'apply_layout_blueprint', blueprint: 'two-column-balanced' },
    ]);

    expect(twoCol.templateSlug).toBe('two-column-balanced');
    expect(twoCol.dataStore.basics.fullName).toBe('TRẦN THÁI BÌNH');
    expect(twoCol.pages[0].rootNodeIds).toEqual(['bal_header', 'bal_col_left', 'bal_col_right']);
    expect(validateLayoutSanity(twoCol).valid).toBe(true);
  });

  it('catches broken multi-column row conversions and duplicate node references via validateLayoutSanity', () => {
    const atsTemplate = BUILT_IN_TEMPLATES.find((t) => t.slug === 'ats-clean-executive')!;
    const broken = applyPatchOperations(
      {
        title: 'Broken',
        slug: 'broken',
        ...JSON.parse(JSON.stringify(atsTemplate.document)),
      },
      [
        {
          op: 'update_node',
          nodeId: 'ats_flow_root',
          patch: { props: { direction: 'row' } },
        },
      ],
    );

    const check = validateLayoutSanity(broken);
    expect(check.valid).toBe(false);
    expect(check.issues.some((i) => i.code === 'excessive_row_columns')).toBe(true);

    // reparent_node cleanly moves a section without creating duplicate references
    const reparented = applyPatchOperations(sampleDoc, [
      { op: 'reparent_node', nodeId: 'sec_education', targetParentId: 'col_sidebar', index: 2 },
    ]);
    expect(validateLayoutSanity(reparented).valid).toBe(true);
    expect(reparented.nodes['col_sidebar'].childrenIds).toContain('sec_education');
    expect(reparented.nodes['col_main'].childrenIds).not.toContain('sec_education');
  });

  it('detects empty canvas in buildLayoutOutline and rebuilds cleanly via apply_layout_blueprint & add_block_preset', () => {
    const emptyDoc: CvDocumentState = {
      ...JSON.parse(JSON.stringify(sampleDoc)),
      pages: [{ id: 'page_1', name: 'Trang 1', background: '#FFFFFF', rootNodeIds: [] }],
      nodes: {},
    };

    const emptyOutline = buildLayoutOutline(emptyDoc);
    expect(emptyOutline.isEmptyCanvas).toBe(true);
    expect(emptyOutline.nodeCount).toBe(0);

    const rebuilt = applyPatchOperations(emptyDoc, [
      { op: 'apply_layout_blueprint', blueprint: 'two-column-sidebar' },
      { op: 'update_data_store', path: 'basics.headline', value: 'Full-Stack Developer' },
      { op: 'update_data_store', path: '_sampleCollections', value: ['experiences', 'projects'] },
      { op: 'add_block_preset', presetId: 'sec-bullets', targetParentId: 'col_main' },
    ]);

    const rebuiltOutline = buildLayoutOutline(rebuilt);
    expect(rebuiltOutline.isEmptyCanvas).toBe(false);
    expect(rebuiltOutline.nodeCount).toBeGreaterThan(10);
    expect(rebuilt.dataStore.basics.headline).toBe('Full-Stack Developer');
    expect(rebuilt.dataStore._sampleCollections).toEqual(['experiences', 'projects']);
    expect(validateLayoutSanity(rebuilt).valid).toBe(true);
  });

  it('detects fabricated/sample AI fields deterministically against real Master Profile and clears on manual edit', () => {
    const realProfile = {
      basics: {
        fullName: 'Khách dùng thử',
        headline: '',
        summary: '',
        location: '',
        email: { value: 'guest@moducv.local', sensitive: true, maskMode: 'partial' },
        phone: { value: '', sensitive: true, maskMode: 'hide' },
        github: '',
        linkedin: '',
        website: '',
      },
      skills: ['TypeScript', 'React'],
      languages: [],
      experiences: [],
      projects: [
        {
          id: 'p_real',
          name: 'ModuCV',
          techStack: 'React, NestJS',
          period: '2026',
          bullets: ['Built headless canvas'],
        },
      ],
      educations: [],
    };

    const aiGenerated = {
      basics: {
        fullName: 'Khách dùng thử',
        headline: 'Full-Stack Developer',
        summary: 'Kỹ sư phần mềm giàu kinh nghiệm...',
        location: 'Cần Thơ, Việt Nam',
        email: { value: 'guest@moducv.local', sensitive: true, maskMode: 'partial' },
        phone: { value: '+84900000000', sensitive: true, maskMode: 'hide' },
        github: 'https://github.com/guest-it-erp',
        linkedin: '',
        website: '',
      },
      skills: ['TypeScript', 'React', 'Oracle PL/SQL', 'C#'],
      languages: ['Tiếng Việt', 'Tiếng Anh'],
      experiences: [{ id: 'e1', role: 'Dev', company: 'ABC', period: '2024', bullets: ['...'] }],
      projects: [realProfile.projects[0]],
      educations: [],
    };

    const audit = detectFabricatedCvFields(realProfile, aiGenerated, [
      'Ước lượng hiệu năng tăng 25% ở phần giới thiệu để bạn tham khảo.',
    ]);

    const paths = audit.fabricatedFields.map((f) => f.path);
    // Must flag fake phone, github, location, generated headline/summary, extra skills, sample experiences & languages
    expect(paths).toContain('basics.phone');
    expect(paths).toContain('basics.github');
    expect(paths).toContain('basics.location');
    expect(paths).toContain('basics.headline');
    expect(paths).toContain('basics.summary');
    expect(paths).toContain('skills');
    expect(paths).toContain('languages');
    expect(paths).toContain('experiences');
    // Must NOT flag truthful untouched email, guest fullName, or real project
    expect(paths).not.toContain('basics.email');
    expect(paths).not.toContain('basics.fullName');
    expect(paths).not.toContain('projects');
    expect(audit.sampleCollections).toEqual(['experiences']);
    // Must preserve additional LLM-declared note
    expect(audit.fabricatedFields.some((f) => f.note.includes('25%'))).toBe(true);

    // Editing basics.phone clears its fabricated warning automatically
    const afterEdit = removeFabricatedItemByPath(audit.fabricatedFields, 'basics.phone');
    expect(afterEdit.some((f) => f.path === 'basics.phone')).toBe(false);
    expect(afterEdit.some((f) => f.path === 'experiences')).toBe(true);
  });

  it('detects CV language, scopes node translation cleanly, and fingerprints translatable content', () => {
    expect(detectCvLanguage(sampleDoc)).toBe('vi');
    expect(translateStandardHeading('KINH NGHIỆM LÀM VIỆC', 'en')).toBe('WORK EXPERIENCE');
    expect(translateStandardHeading('WORK EXPERIENCE', 'vi')).toBe('KINH NGHIỆM LÀM VIỆC');

    // Container section collects both its static heading and its bound repeater dataSource
    const expScope = collectNodeTranslatableScope(sampleDoc, 'sec_experience');
    expect(expScope.staticNodes.some((n) => n.nodeId === 'main_exp_title')).toBe(true);
    expect(expScope.dataPaths).toContain('experiences');
    expect(isNodeTranslatable(sampleDoc, 'sec_experience')).toBe(true);

    // Pure decorative Divider or email contact item is NOT marked translatable
    expect(isNodeTranslatable(sampleDoc, 'c_email')).toBe(false);

    // Fingerprint detects content edits accurately
    const fp1 = computeTranslatableFingerprint(sampleDoc);
    const modified = applyPatchOperations(sampleDoc, [
      { op: 'update_data_store', path: 'basics.headline', value: 'Staff Engineer' },
    ]);
    expect(computeTranslatableFingerprint(modified)).not.toBe(fp1);
  });
});
