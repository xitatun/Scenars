import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import { Project, Scene } from '../types/scenario';
import { formatConditionReadable, formatEffectReadable } from './exporters';
import { getImageMetrics } from './imageImport';

function normalizeHex(color: string | undefined, fallback = '1D4ED8'): string {
  if (!color) return fallback;
  const cleaned = color.replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return cleaned.toUpperCase();
  return fallback;
}

function getRoleLabel(role: Scene['role']): string {
  if (role === 'start') return 'Начальная сцена';
  if (role === 'ending') return 'Финальная концовка';
  return 'Сцена';
}

function splitParagraphLines(text: string): string[] {
  const normalized = text.replace(/\r\n/g, '\n');
  return normalized.split('\n');
}

/**
 * Generates a formatted Word (.docx) document for the full game scenario,
 * including characters with portraits, variables, scenes, dialogues, embedded images, and choices.
 */
export async function exportProjectToDocx(project: Project): Promise<Blob> {
  const {
    AlignmentType,
    BorderStyle,
    Document,
    HeadingLevel,
    ImageRun,
    Packer,
    Paragraph,
    ShadingType,
    TextRun,
  } = await import('docx');

  const charMap = Object.fromEntries(project.characters.map((c) => [c.id, c]));
  const sceneMap = Object.fromEntries(project.scenes.map((s) => [s.id, s]));

  const children: Array<InstanceType<typeof Paragraph>> = [];

  // Title Block
  children.push(
    new Paragraph({
      text: project.title || 'Игровой сценарий',
      heading: HeadingLevel.TITLE,
      spacing: { after: 140 },
    })
  );

  if (project.genre) {
    children.push(
      new Paragraph({
        spacing: { after: 120 },
        children: [
          new TextRun({ text: 'Жанр: ', bold: true, color: '475569', size: 22 }),
          new TextRun({ text: project.genre, color: '1E293B', size: 22 }),
        ],
      })
    );
  }

  if (project.logline) {
    children.push(
      new Paragraph({
        spacing: { after: 220 },
        children: [
          new TextRun({
            text: project.logline,
            italics: true,
            color: '334155',
            size: 22,
          }),
        ],
      })
    );
  }

  children.push(
    new Paragraph({
      spacing: { after: 300 },
      border: {
        bottom: {
          color: 'CBD5E1',
          space: 8,
          style: BorderStyle.SINGLE,
          size: 6,
        },
      },
      children: [
        new TextRun({
          text: `Сцен: ${project.scenes.length}   ·   Персонажей: ${project.characters.length}   ·   Переменных: ${project.variables.length}`,
          color: '64748B',
          size: 19,
        }),
      ],
    })
  );

  // Characters Section
  if (project.characters.length > 0) {
    children.push(
      new Paragraph({
        text: 'Персонажи',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 180, after: 160 },
      })
    );

    for (const c of project.characters) {
      children.push(
        new Paragraph({
          spacing: { before: 140, after: 60 },
          children: [
            new TextRun({
              text: c.name,
              bold: true,
              color: normalizeHex(c.color, '1D4ED8'),
              size: 26,
            }),
            ...(c.role
              ? [
                  new TextRun({
                    text: ` — ${c.role}`,
                    color: '475569',
                    size: 22,
                  }),
                ]
              : []),
          ],
        })
      );

      if (c.avatarDataUrl) {
        const metrics = await getImageMetrics(c.avatarDataUrl);
        if (metrics) {
          const maxAvatar = 88;
          const scale = Math.min(maxAvatar / metrics.width, maxAvatar / metrics.height, 1);
          children.push(
            new Paragraph({
              spacing: { before: 40, after: 100 },
              children: [
                new ImageRun({
                  type: metrics.format,
                  data: metrics.bytes,
                  transformation: {
                    width: Math.max(24, Math.round(metrics.width * scale)),
                    height: Math.max(24, Math.round(metrics.height * scale)),
                  },
                }),
              ],
            })
          );
        }
      }

      if (c.ageOrTitle) {
        children.push(
          new Paragraph({
            spacing: { after: 50 },
            children: [
              new TextRun({
                text: c.ageOrTitle,
                italics: true,
                color: '64748B',
                size: 20,
              }),
            ],
          })
        );
      }

      const charFields: Array<[string, string]> = [
        ['Мотивация', c.motivation],
        ['Тайна', c.secret],
        ['Манера речи', c.speechStyle],
      ];
      for (const [label, value] of charFields) {
        if (!value.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 45 },
            children: [
              new TextRun({ text: `${label}: `, bold: true, color: '334155', size: 21 }),
              new TextRun({ text: value, color: '0F172A', size: 21 }),
            ],
          })
        );
      }

      if (c.bio.trim()) {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 120 },
            children: [new TextRun({ text: c.bio, color: '1E293B', size: 21 })],
          })
        );
      }
    }
  }

  // World Variables Section
  if (project.variables.length > 0) {
    children.push(
      new Paragraph({
        text: 'Переменные мира',
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 240, after: 140 },
      })
    );

    for (const v of project.variables) {
      const initStr =
        v.type === 'boolean' ? (v.initialValue ? 'Да' : 'Нет') : String(v.initialValue);
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          children: [
            new TextRun({ text: `${v.label} `, bold: true, color: '0F172A', size: 21 }),
            new TextRun({ text: `(${v.key})`, color: '2563EB', size: 20 }),
            new TextRun({ text: ` = ${initStr}`, bold: true, color: '334155', size: 20 }),
            ...(v.description
              ? [
                  new TextRun({
                    text: ` — ${v.description}`,
                    color: '475569',
                    size: 20,
                  }),
                ]
              : []),
          ],
        })
      );
    }
  }

  // Scenes Section
  children.push(
    new Paragraph({
      text: 'Сцены сценария',
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 280, after: 160 },
      pageBreakBefore: true,
    })
  );

  for (let sceneIndex = 0; sceneIndex < project.scenes.length; sceneIndex++) {
    const scene = project.scenes[sceneIndex];

    children.push(
      new Paragraph({
        spacing: { before: sceneIndex === 0 ? 60 : 280, after: 40 },
        border:
          sceneIndex > 0
            ? {
                top: {
                  color: 'E2E8F0',
                  space: 10,
                  style: BorderStyle.SINGLE,
                  size: 6,
                },
              }
            : undefined,
        children: [
          new TextRun({
            text: `${scene.act || 'Сцена'}  ·  ${getRoleLabel(scene.role)}  ·  #${sceneIndex + 1}`,
            color: '2563EB',
            bold: true,
            size: 19,
          }),
        ],
      })
    );

    children.push(
      new Paragraph({
        text: scene.title || `Сцена ${sceneIndex + 1}`,
        heading: HeadingLevel.HEADING_2,
        spacing: { after: 60 },
      })
    );

    const slugParts = [scene.location, scene.timeOfDay].filter(Boolean);
    if (slugParts.length > 0) {
      children.push(
        new Paragraph({
          spacing: { after: 60 },
          children: [
            new TextRun({
              text: slugParts.join(' — '),
              bold: true,
              color: '475569',
              size: 20,
            }),
          ],
        })
      );
    }

    if (scene.summary.trim()) {
      children.push(
        new Paragraph({
          spacing: { after: 140 },
          children: [
            new TextRun({
              text: scene.summary,
              italics: true,
              color: '64748B',
              size: 20,
            }),
          ],
        })
      );
    }

    // Scene Blocks
    for (const block of scene.blocks) {
      if (block.type === 'narration') {
        const lines = splitParagraphLines(block.text);
        children.push(
          new Paragraph({
            spacing: { after: 130, line: 340 },
            children: lines.flatMap((line, idx) => [
              ...(idx > 0 ? [new TextRun({ break: 1 })] : []),
              new TextRun({ text: line, color: '0F172A', size: 23 }),
            ]),
          })
        );
      } else if (block.type === 'dialogue') {
        const speaker = block.characterId ? charMap[block.characterId] : undefined;
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: speaker?.name ?? 'Персонаж',
                bold: true,
                color: normalizeHex(speaker?.color, '1D4ED8'),
                size: 22,
              }),
              ...(block.tone
                ? [
                    new TextRun({
                      text: ` (${block.tone})`,
                      italics: true,
                      color: '64748B',
                      size: 20,
                    }),
                  ]
                : []),
            ],
          })
        );
        const lines = splitParagraphLines(block.text);
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 130, line: 340 },
            children: lines.flatMap((line, idx) => [
              ...(idx > 0 ? [new TextRun({ break: 1 })] : []),
              new TextRun({ text: line, color: '0F172A', size: 23 }),
            ]),
          })
        );
      } else if (block.type === 'effect') {
        const effStr = block.effect
          ? formatEffectReadable(block.effect, project.variables)
          : '';
        children.push(
          new Paragraph({
            spacing: { before: 80, after: 130 },
            shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
            indent: { left: 180, right: 180 },
            children: [
              new TextRun({
                text: effStr ? `[Событие: ${effStr}]` : '[Событие мира]',
                bold: true,
                color: '1D4ED8',
                size: 20,
              }),
              ...(block.text.trim()
                ? [
                    new TextRun({
                      text: `  ${block.text}`,
                      color: '1E293B',
                      size: 21,
                    }),
                  ]
                : []),
            ],
          })
        );
      } else if (block.type === 'note') {
        children.push(
          new Paragraph({
            spacing: { before: 60, after: 120 },
            shading: { type: ShadingType.CLEAR, fill: 'FFFBEB' },
            indent: { left: 180, right: 180 },
            children: [
              new TextRun({
                text: 'Примечание: ',
                bold: true,
                italics: true,
                color: '92400E',
                size: 20,
              }),
              new TextRun({
                text: block.text,
                italics: true,
                color: '78350F',
                size: 20,
              }),
            ],
          })
        );
      } else if (block.type === 'image' && block.imageDataUrl) {
        const metrics = await getImageMetrics(block.imageDataUrl);
        if (metrics) {
          const widthPercent = block.imageWidth ?? 85;
          const maxContentPx = Math.round((540 * Math.min(100, Math.max(30, widthPercent))) / 100);
          const scale = Math.min(maxContentPx / metrics.width, 460 / metrics.height, 1);
          const drawW = Math.max(60, Math.round(metrics.width * scale));
          const drawH = Math.max(40, Math.round(metrics.height * scale));

          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 140, after: block.text.trim() ? 60 : 160 },
              children: [
                new ImageRun({
                  type: metrics.format,
                  data: metrics.bytes,
                  transformation: { width: drawW, height: drawH },
                }),
              ],
            })
          );

          if (block.text.trim()) {
            children.push(
              new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 160 },
                children: [
                  new TextRun({
                    text: block.text,
                    italics: true,
                    color: '64748B',
                    size: 19,
                  }),
                ],
              })
            );
          }
        }
      }
    }

    // Scene Choices
    if (scene.choices.length > 0) {
      children.push(
        new Paragraph({
          spacing: { before: 140, after: 80 },
          children: [
            new TextRun({
              text: 'Выборы игрока и переходы:',
              bold: true,
              color: '334155',
              size: 21,
            }),
          ],
        })
      );

      scene.choices.forEach((ch, idx) => {
        const target = ch.targetSceneId
          ? sceneMap[ch.targetSceneId]?.title ?? 'Не указано'
          : 'Не указано';
        const conds =
          ch.conditions.length > 0
            ? ` [Если: ${ch.conditions
                .map((c) => formatConditionReadable(c, project.variables))
                .join(', ')}]`
            : '';
        const effs =
          ch.effects.length > 0
            ? ` {Эффект: ${ch.effects
                .map((e) => formatEffectReadable(e, project.variables))
                .join(', ')}}`
            : '';

        children.push(
          new Paragraph({
            indent: { left: 260 },
            spacing: { after: 70 },
            children: [
              new TextRun({ text: `${idx + 1}. `, bold: true, color: '64748B', size: 21 }),
              new TextRun({ text: ch.text || 'Без текста', bold: true, color: '0F172A', size: 21 }),
              ...(conds ? [new TextRun({ text: conds, color: 'B45309', size: 19 })] : []),
              ...(effs ? [new TextRun({ text: effs, color: '047857', size: 19 })] : []),
              new TextRun({ text: `  →  ${target}`, bold: true, color: '1D4ED8', size: 20 }),
            ],
          })
        );
      });
    }
  }

  const doc = new Document({
    creator: 'Сценариум',
    title: project.title,
    description: project.logline,
    styles: {
      default: {
        document: {
          run: {
            font: 'Georgia',
            size: 22,
            color: '0F172A',
          },
        },
        title: {
          run: {
            font: 'Georgia',
            size: 48,
            bold: true,
            color: '0F172A',
          },
        },
        heading1: {
          run: {
            font: 'Georgia',
            size: 32,
            bold: true,
            color: '1D4ED8',
          },
        },
        heading2: {
          run: {
            font: 'Georgia',
            size: 28,
            bold: true,
            color: '0F172A',
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 1134, // 20mm
              right: 1134,
              bottom: 1134,
              left: 1134,
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

let pdfMakeLoadedPromise: Promise<typeof import('pdfmake/build/pdfmake')> | null = null;

async function getPdfMake() {
  if (!pdfMakeLoadedPromise) {
    pdfMakeLoadedPromise = (async () => {
      const [pdfMakeMod, vfsFontsMod] = await Promise.all([
        import('pdfmake/build/pdfmake'),
        import('pdfmake/build/vfs_fonts'),
      ]);
      const pdfMakeInstance = (pdfMakeMod as unknown as { default?: typeof pdfMakeMod }).default ?? pdfMakeMod;
      const vfsData = (vfsFontsMod as unknown as { default?: Record<string, string> }).default ?? vfsFontsMod;
      if (typeof pdfMakeInstance.addVirtualFileSystem === 'function') {
        pdfMakeInstance.addVirtualFileSystem(vfsData as Record<string, string>);
      }
      return pdfMakeInstance;
    })();
  }
  return pdfMakeLoadedPromise;
}

/**
 * Generates a print-ready A4 PDF (.pdf) with full Russian Cyrillic support (Roboto VFS)
 * and embedded character portraits + scene illustrations.
 */
export async function exportProjectToPdf(project: Project): Promise<Blob> {
  const pdfMake = await getPdfMake();
  const charMap = Object.fromEntries(project.characters.map((c) => [c.id, c]));
  const sceneMap = Object.fromEntries(project.scenes.map((s) => [s.id, s]));

  const content: Content[] = [];

  // Title Header
  content.push({
    text: project.title || 'Игровой сценарий',
    style: 'docTitle',
  });

  if (project.genre) {
    content.push({
      text: [
        { text: 'Жанр: ', bold: true, color: '#475569' },
        { text: project.genre, color: '#1E293B' },
      ],
      fontSize: 11,
      margin: [0, 0, 0, 6],
    });
  }

  if (project.logline) {
    content.push({
      text: project.logline,
      italics: true,
      color: '#334155',
      fontSize: 11,
      lineHeight: 1.45,
      margin: [0, 0, 0, 12],
    });
  }

  content.push({
    text: `Сцен: ${project.scenes.length}   ·   Персонажей: ${project.characters.length}   ·   Переменных: ${project.variables.length}`,
    fontSize: 9.5,
    color: '#64748B',
    margin: [0, 0, 0, 14],
  });

  content.push({
    canvas: [{ type: 'line', x1: 0, y1: 0, x2: 495, y2: 0, lineWidth: 0.75, lineColor: '#CBD5E1' }],
    margin: [0, 0, 0, 18],
  });

  // Characters
  if (project.characters.length > 0) {
    content.push({
      text: 'Персонажи',
      style: 'sectionHeading',
    });

    for (const c of project.characters) {
      const detailStack: Content[] = [
        {
          text: [
            { text: c.name, bold: true, color: `#${normalizeHex(c.color, '1D4ED8')}`, fontSize: 12.5 },
            ...(c.role ? [{ text: ` — ${c.role}`, color: '#475569', fontSize: 10.5 }] : []),
          ],
          margin: [0, 0, 0, 3],
        },
      ];

      if (c.ageOrTitle) {
        detailStack.push({
          text: c.ageOrTitle,
          italics: true,
          fontSize: 9.5,
          color: '#64748B',
          margin: [0, 0, 0, 4],
        });
      }

      const fields: Array<[string, string]> = [
        ['Мотивация', c.motivation],
        ['Тайна', c.secret],
        ['Манера речи', c.speechStyle],
      ];
      for (const [label, val] of fields) {
        if (!val.trim()) continue;
        detailStack.push({
          text: [
            { text: `${label}: `, bold: true, color: '#334155' },
            { text: val, color: '#0F172A' },
          ],
          fontSize: 10,
          lineHeight: 1.35,
          margin: [0, 0, 0, 2],
        });
      }
      if (c.bio.trim()) {
        detailStack.push({
          text: c.bio,
          fontSize: 10,
          color: '#1E293B',
          lineHeight: 1.4,
          margin: [0, 3, 0, 0],
        });
      }

      if (c.avatarDataUrl) {
        const metrics = await getImageMetrics(c.avatarDataUrl);
        if (metrics) {
          content.push({
            columns: [
              {
                image: metrics.safeDataUrl,
                fit: [56, 56],
                width: 64,
              },
              {
                stack: detailStack,
                width: '*',
              },
            ],
            columnGap: 10,
            margin: [0, 4, 0, 12],
          });
          continue;
        }
      }

      content.push({
        stack: detailStack,
        margin: [0, 4, 0, 12],
      });
    }
  }

  // Variables
  if (project.variables.length > 0) {
    content.push({
      text: 'Переменные мира',
      style: 'sectionHeading',
      margin: [0, 10, 0, 8],
    });

    for (const v of project.variables) {
      const initStr =
        v.type === 'boolean' ? (v.initialValue ? 'Да' : 'Нет') : String(v.initialValue);
      content.push({
        text: [
          { text: `${v.label} `, bold: true, color: '#0F172A' },
          { text: `(${v.key})`, color: '#2563EB' },
          { text: ` = ${initStr}`, bold: true, color: '#334155' },
          ...(v.description ? [{ text: ` — ${v.description}`, color: '#475569' }] : []),
        ],
        fontSize: 10,
        lineHeight: 1.4,
        margin: [0, 0, 0, 5],
      });
    }
  }

  // Scenes
  content.push({
    text: 'Сцены сценария',
    style: 'sectionHeading',
    pageBreak: 'before',
  });

  for (let sceneIndex = 0; sceneIndex < project.scenes.length; sceneIndex++) {
    const scene = project.scenes[sceneIndex];

    if (sceneIndex > 0) {
      content.push({
        canvas: [
          { type: 'line', x1: 0, y1: 0, x2: 495, y2: 0, lineWidth: 0.6, lineColor: '#E2E8F0' },
        ],
        margin: [0, 14, 0, 12],
      });
    }

    content.push({
      text: `${scene.act || 'Сцена'}  ·  ${getRoleLabel(scene.role)}  ·  #${sceneIndex + 1}`,
      fontSize: 9,
      bold: true,
      color: '#2563EB',
      margin: [0, 0, 0, 3],
    });

    content.push({
      text: scene.title || `Сцена ${sceneIndex + 1}`,
      style: 'sceneHeading',
    });

    const slugParts = [scene.location, scene.timeOfDay].filter(Boolean);
    if (slugParts.length > 0) {
      content.push({
        text: slugParts.join(' — '),
        fontSize: 10,
        bold: true,
        color: '#475569',
        margin: [0, 0, 0, 4],
      });
    }

    if (scene.summary.trim()) {
      content.push({
        text: scene.summary,
        italics: true,
        fontSize: 10,
        color: '#64748B',
        margin: [0, 0, 0, 10],
      });
    }

    for (const block of scene.blocks) {
      if (block.type === 'narration') {
        content.push({
          text: block.text,
          fontSize: 11,
          lineHeight: 1.5,
          color: '#0F172A',
          margin: [0, 0, 0, 8],
        });
      } else if (block.type === 'dialogue') {
        const speaker = block.characterId ? charMap[block.characterId] : undefined;
        content.push({
          stack: [
            {
              text: [
                {
                  text: speaker?.name ?? 'Персонаж',
                  bold: true,
                  color: `#${normalizeHex(speaker?.color, '1D4ED8')}`,
                  fontSize: 10.5,
                },
                ...(block.tone
                  ? [{ text: ` (${block.tone})`, italics: true, color: '#64748B', fontSize: 9.5 }]
                  : []),
              ],
              margin: [0, 2, 0, 2],
            },
            {
              text: block.text,
              fontSize: 11,
              lineHeight: 1.5,
              color: '#0F172A',
              margin: [14, 0, 0, 0],
            },
          ],
          margin: [0, 0, 0, 8],
        });
      } else if (block.type === 'effect') {
        const effStr = block.effect
          ? formatEffectReadable(block.effect, project.variables)
          : '';
        content.push({
          table: {
            widths: ['*'],
            body: [
              [
                {
                  text: [
                    {
                      text: effStr ? `[Событие: ${effStr}]` : '[Событие мира]',
                      bold: true,
                      color: '#1D4ED8',
                    },
                    ...(block.text.trim() ? [{ text: `  ${block.text}`, color: '#1E293B' }] : []),
                  ],
                  fontSize: 10,
                  fillColor: '#EFF6FF',
                  margin: [6, 5, 6, 5],
                },
              ],
            ],
          },
          layout: 'noBorders',
          margin: [0, 2, 0, 8],
        });
      } else if (block.type === 'note') {
        content.push({
          table: {
            widths: ['*'],
            body: [
              [
                {
                  text: [
                    { text: 'Примечание: ', bold: true, italics: true, color: '#92400E' },
                    { text: block.text, italics: true, color: '#78350F' },
                  ],
                  fontSize: 10,
                  fillColor: '#FFFBEB',
                  margin: [6, 5, 6, 5],
                },
              ],
            ],
          },
          layout: 'noBorders',
          margin: [0, 2, 0, 8],
        });
      } else if (block.type === 'image' && block.imageDataUrl) {
        const metrics = await getImageMetrics(block.imageDataUrl);
        if (metrics) {
          const widthPercent = block.imageWidth ?? 85;
          const targetPt = Math.round((495 * Math.min(100, Math.max(30, widthPercent))) / 100);
          content.push({
            image: metrics.safeDataUrl,
            fit: [targetPt, 360],
            alignment: 'center',
            margin: [0, 6, 0, block.text.trim() ? 4 : 10],
          });
          if (block.text.trim()) {
            content.push({
              text: block.text,
              italics: true,
              fontSize: 9.5,
              color: '#64748B',
              alignment: 'center',
              margin: [0, 0, 0, 10],
            });
          }
        }
      }
    }

    if (scene.choices.length > 0) {
      content.push({
        text: 'Выборы игрока и переходы:',
        fontSize: 10,
        bold: true,
        color: '#334155',
        margin: [0, 6, 0, 4],
      });

      scene.choices.forEach((ch, idx) => {
        const target = ch.targetSceneId
          ? sceneMap[ch.targetSceneId]?.title ?? 'Не указано'
          : 'Не указано';
        const conds =
          ch.conditions.length > 0
            ? ` [Если: ${ch.conditions
                .map((c) => formatConditionReadable(c, project.variables))
                .join(', ')}]`
            : '';
        const effs =
          ch.effects.length > 0
            ? ` {Эффект: ${ch.effects
                .map((e) => formatEffectReadable(e, project.variables))
                .join(', ')}}`
            : '';

        content.push({
          text: [
            { text: `${idx + 1}. `, bold: true, color: '#64748B' },
            { text: ch.text || 'Без текста', bold: true, color: '#0F172A' },
            ...(conds ? [{ text: conds, color: '#B45309', fontSize: 9.5 }] : []),
            ...(effs ? [{ text: effs, color: '#047857', fontSize: 9.5 }] : []),
            { text: `  →  ${target}`, bold: true, color: '#1D4ED8' },
          ],
          fontSize: 10,
          lineHeight: 1.4,
          margin: [10, 0, 0, 4],
        });
      });
    }
  }

  const docDefinition: TDocumentDefinitions = {
    info: {
      title: project.title,
      subject: project.genre,
      creator: 'Сценариум',
    },
    pageSize: 'A4',
    pageMargins: [50, 52, 50, 52],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 11,
      color: '#0F172A',
    },
    styles: {
      docTitle: {
        fontSize: 22,
        bold: true,
        color: '#0F172A',
        margin: [0, 0, 0, 6],
      },
      sectionHeading: {
        fontSize: 15,
        bold: true,
        color: '#1D4ED8',
        margin: [0, 4, 0, 10],
      },
      sceneHeading: {
        fontSize: 14,
        bold: true,
        color: '#0F172A',
        margin: [0, 0, 0, 4],
      },
    },
    footer: (currentPage, pageCount) => ({
      columns: [
        {
          text: project.title,
          fontSize: 8.5,
          color: '#94A3B8',
          margin: [50, 14, 0, 0],
        },
        {
          text: `Стр. ${currentPage} из ${pageCount}`,
          fontSize: 8.5,
          color: '#94A3B8',
          alignment: 'right',
          margin: [0, 14, 50, 0],
        },
      ],
    }),
    content,
  };

  return pdfMake.createPdf(docDefinition).getBlob();
}
