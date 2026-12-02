import { Condition, GameVariable, Project, StateEffect } from '../types/scenario';

export type RuntimeState = Record<string, string | number | boolean>;

export function buildInitialRuntimeState(variables: GameVariable[]): RuntimeState {
  const state: RuntimeState = {};
  for (const v of variables) {
    state[v.id] = v.initialValue;
  }
  return state;
}

export function coerceValue(raw: string, type: GameVariable['type']): string | number | boolean {
  if (type === 'boolean') {
    return raw.toLowerCase() === 'true' || raw === '1' || raw.toLowerCase() === 'да';
  }
  if (type === 'number') {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return raw;
}

export function evaluateCondition(
  condition: Condition,
  state: RuntimeState,
  variables: GameVariable[]
): boolean {
  const variable = variables.find((v) => v.id === condition.variableId);
  if (!variable) return true;
  const current = state[variable.id] ?? variable.initialValue;
  const target = coerceValue(condition.value, variable.type);

  switch (condition.operator) {
    case '==':
      return current === target;
    case '!=':
      return current !== target;
    case '>':
      return Number(current) > Number(target);
    case '>=':
      return Number(current) >= Number(target);
    case '<':
      return Number(current) < Number(target);
    case '<=':
      return Number(current) <= Number(target);
    default:
      return true;
  }
}

export function applyEffect(
  effect: StateEffect,
  state: RuntimeState,
  variables: GameVariable[]
): RuntimeState {
  const variable = variables.find((v) => v.id === effect.variableId);
  if (!variable) return state;

  const next = { ...state };
  const current = next[variable.id] ?? variable.initialValue;

  if (variable.type === 'number') {
    const delta = Number(effect.value) || 0;
    const base = Number(current) || 0;
    if (effect.operator === 'add') next[variable.id] = base + delta;
    else if (effect.operator === 'subtract') next[variable.id] = base - delta;
    else next[variable.id] = delta;
  } else if (variable.type === 'boolean') {
    next[variable.id] = coerceValue(effect.value, 'boolean');
  } else {
    next[variable.id] = effect.value;
  }

  return next;
}

export function formatConditionReadable(condition: Condition, variables: GameVariable[]): string {
  const v = variables.find((item) => item.id === condition.variableId);
  if (!v) return 'Неизвестная переменная';
  const valStr =
    v.type === 'boolean'
      ? coerceValue(condition.value, 'boolean')
        ? 'Да'
        : 'Нет'
      : condition.value;
  return `${v.label} ${condition.operator} ${valStr}`;
}

export function formatEffectReadable(effect: StateEffect, variables: GameVariable[]): string {
  const v = variables.find((item) => item.id === effect.variableId);
  if (!v) return 'Неизвестная переменная';
  if (v.type === 'boolean') {
    return `${v.label} = ${coerceValue(effect.value, 'boolean') ? 'Да' : 'Нет'}`;
  }
  if (effect.operator === 'add') return `${v.label} + ${effect.value}`;
  if (effect.operator === 'subtract') return `${v.label} − ${effect.value}`;
  return `${v.label} = ${effect.value}`;
}

function slugifyAscii(input: string, fallback: string): string {
  const map: Record<string, string> = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
    и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
    с: 's', т: 't', у: 'u', ф: 'f', х: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'sch',
    ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
  };
  const translit = input
    .toLowerCase()
    .split('')
    .map((ch) => (map[ch] !== undefined ? map[ch] : ch))
    .join('')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return translit || fallback;
}

function escapeQuoted(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n');
}

export function exportProjectBackupJSON(project: Project): string {
  return JSON.stringify(
    {
      format: 'scenarium-project-v1',
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
}

export function exportGameEngineJSON(project: Project): string {
  const startScene = project.scenes.find((s) => s.role === 'start') ?? project.scenes[0];
  const charMap = Object.fromEntries(project.characters.map((c) => [c.id, c]));
  const varMap = Object.fromEntries(project.variables.map((v) => [v.id, v]));

  const payload = {
    title: project.title,
    genre: project.genre,
    logline: project.logline,
    startSceneId: startScene?.id ?? null,
    variables: project.variables.map((v) => ({
      key: v.key,
      label: v.label,
      type: v.type,
      initialValue: v.initialValue,
    })),
    characters: project.characters.map((c) => ({
      id: c.id,
      name: c.name,
      role: c.role,
      color: c.color,
    })),
    scenes: project.scenes.map((s) => ({
      id: s.id,
      title: s.title,
      act: s.act,
      location: s.location,
      timeOfDay: s.timeOfDay,
      role: s.role,
      entries: s.blocks
        .filter((b) => b.type !== 'note')
        .map((b) => {
          if (b.type === 'dialogue') {
            return {
              type: 'dialogue',
              speakerId: b.characterId ?? null,
              speakerName: b.characterId ? charMap[b.characterId]?.name ?? null : null,
              tone: b.tone || null,
              text: b.text,
            };
          }
          if (b.type === 'effect' && b.effect) {
            return {
              type: 'effect',
              description: b.text,
              variableKey: varMap[b.effect.variableId]?.key ?? b.effect.variableId,
              operator: b.effect.operator,
              value: b.effect.value,
            };
          }
          if (b.type === 'image') {
            return {
              type: 'image',
              caption: b.text || null,
              hasImage: Boolean(b.imageDataUrl),
              widthPercent: b.imageWidth ?? 85,
            };
          }
          return {
            type: 'narration',
            text: b.text,
          };
        }),
      choices: s.choices.map((ch) => ({
        id: ch.id,
        text: ch.text,
        targetSceneId: ch.targetSceneId,
        isAutoContinue: Boolean(ch.isAutoContinue),
        lockedBehavior: ch.lockedBehavior,
        lockedHint: ch.lockedHint || null,
        conditions: ch.conditions.map((cond) => ({
          variableKey: varMap[cond.variableId]?.key ?? cond.variableId,
          operator: cond.operator,
          value: cond.value,
        })),
        effects: ch.effects.map((eff) => ({
          variableKey: varMap[eff.variableId]?.key ?? eff.variableId,
          operator: eff.operator,
          value: eff.value,
        })),
      })),
    })),
  };

  return JSON.stringify(payload, null, 2);
}

export function exportRenPyScript(project: Project): string {
  const lines: string[] = [];
  const varMap = Object.fromEntries(project.variables.map((v) => [v.id, v]));
  const charAliases = new Map<string, string>();
  const sceneLabels = new Map<string, string>();

  project.characters.forEach((c, idx) => {
    const base = slugifyAscii(c.name.split(' ')[0] || c.name, `char_${idx + 1}`);
    charAliases.set(c.id, `ch_${base}`);
  });

  const startScene = project.scenes.find((s) => s.role === 'start') ?? project.scenes[0];
  project.scenes.forEach((s, idx) => {
    if (startScene && s.id === startScene.id) {
      sceneLabels.set(s.id, 'start');
    } else {
      sceneLabels.set(s.id, `scene_${idx + 1}_${slugifyAscii(s.title, 'part')}`);
    }
  });

  lines.push(`# ${project.title}`);
  if (project.logline) lines.push(`# ${project.logline}`);
  lines.push('');

  if (project.characters.length > 0) {
    lines.push('# Персонажи');
    for (const c of project.characters) {
      const alias = charAliases.get(c.id)!;
      lines.push(`define ${alias} = Character("${escapeQuoted(c.name)}", color="${c.color}")`);
    }
    lines.push('');
  }

  if (project.variables.length > 0) {
    lines.push('# Переменные мира');
    for (const v of project.variables) {
      const pyVal =
        v.type === 'boolean'
          ? v.initialValue
            ? 'True'
            : 'False'
          : v.type === 'number'
            ? String(v.initialValue)
            : `"${escapeQuoted(String(v.initialValue))}"`;
      lines.push(`default ${slugifyAscii(v.key, 'var')} = ${pyVal}`);
    }
    lines.push('');
  }

  for (const scene of project.scenes) {
    const label = sceneLabels.get(scene.id) ?? 'scene_unknown';
    lines.push(`label ${label}:`);
    lines.push(`    # ${scene.act} — ${scene.title} (${scene.location}, ${scene.timeOfDay})`);

    for (const block of scene.blocks) {
      if (block.type === 'note') {
        lines.push(`    # Заметка: ${block.text.replace(/\n/g, ' ')}`);
      } else if (block.type === 'narration') {
        lines.push(`    "${escapeQuoted(block.text)}"`);
      } else if (block.type === 'dialogue') {
        const alias = block.characterId ? charAliases.get(block.characterId) : null;
        const tonePrefix = block.tone ? `(${block.tone}) ` : '';
        if (alias) {
          lines.push(`    ${alias} "${escapeQuoted(tonePrefix + block.text)}"`);
        } else {
          lines.push(`    "${escapeQuoted(tonePrefix + block.text)}"`);
        }
      } else if (block.type === 'effect' && block.effect) {
        const v = varMap[block.effect.variableId];
        if (v) {
          const vKey = slugifyAscii(v.key, 'var');
          if (v.type === 'boolean') {
            lines.push(`    $ ${vKey} = ${coerceValue(block.effect.value, 'boolean') ? 'True' : 'False'}`);
          } else if (v.type === 'number') {
            const op = block.effect.operator === 'add' ? '+=' : block.effect.operator === 'subtract' ? '-=' : '=';
            lines.push(`    $ ${vKey} ${op} ${Number(block.effect.value) || 0}`);
          } else {
            lines.push(`    $ ${vKey} = "${escapeQuoted(block.effect.value)}"`);
          }
        }
        if (block.text.trim()) {
          lines.push(`    "${escapeQuoted(block.text)}"`);
        }
      } else if (block.type === 'image') {
        const caption = block.text.trim() ? `: ${block.text.replace(/\n/g, ' ')}` : '';
        lines.push(`    # Иллюстрация${caption}`);
      }
    }

    if (scene.choices.length === 1 && scene.choices[0].isAutoContinue && scene.choices[0].targetSceneId) {
      const target = sceneLabels.get(scene.choices[0].targetSceneId);
      if (target) lines.push(`    jump ${target}`);
    } else if (scene.choices.length > 0) {
      lines.push('    menu:');
      for (const ch of scene.choices) {
        let condExpr = '';
        if (ch.conditions.length > 0) {
          const parts = ch.conditions
            .map((cond) => {
              const v = varMap[cond.variableId];
              if (!v) return null;
              const vKey = slugifyAscii(v.key, 'var');
              const rhs =
                v.type === 'boolean'
                  ? coerceValue(cond.value, 'boolean')
                    ? 'True'
                    : 'False'
                  : v.type === 'number'
                    ? String(Number(cond.value) || 0)
                    : `"${escapeQuoted(cond.value)}"`;
              return `${vKey} ${cond.operator} ${rhs}`;
            })
            .filter(Boolean);
          if (parts.length > 0) condExpr = ` if ${parts.join(' and ')}`;
        }
        lines.push(`        "${escapeQuoted(ch.text)}"${condExpr}:`);
        for (const eff of ch.effects) {
          const v = varMap[eff.variableId];
          if (!v) continue;
          const vKey = slugifyAscii(v.key, 'var');
          if (v.type === 'boolean') {
            lines.push(`            $ ${vKey} = ${coerceValue(eff.value, 'boolean') ? 'True' : 'False'}`);
          } else if (v.type === 'number') {
            const op = eff.operator === 'add' ? '+=' : eff.operator === 'subtract' ? '-=' : '=';
            lines.push(`            $ ${vKey} ${op} ${Number(eff.value) || 0}`);
          } else {
            lines.push(`            $ ${vKey} = "${escapeQuoted(eff.value)}"`);
          }
        }
        const target = ch.targetSceneId ? sceneLabels.get(ch.targetSceneId) : null;
        lines.push(target ? `            jump ${target}` : '            return');
      }
    } else {
      lines.push('    return');
    }

    lines.push('');
  }

  return lines.join('\n');
}

export function exportMarkdownManuscript(project: Project): string {
  const charMap = Object.fromEntries(project.characters.map((c) => [c.id, c]));
  const sceneMap = Object.fromEntries(project.scenes.map((s) => [s.id, s]));
  const lines: string[] = [];

  lines.push(`# ${project.title}`);
  lines.push('');
  lines.push(`**Жанр:** ${project.genre}`);
  if (project.logline) {
    lines.push('');
    lines.push(project.logline);
  }
  lines.push('');

  if (project.characters.length > 0) {
    lines.push('## Персонажи');
    lines.push('');
    for (const c of project.characters) {
      lines.push(`### ${c.name} — ${c.role}`);
      if (c.ageOrTitle) lines.push(`*${c.ageOrTitle}*`);
      if (c.motivation) lines.push(`- **Мотивация:** ${c.motivation}`);
      if (c.secret) lines.push(`- **Тайна:** ${c.secret}`);
      if (c.speechStyle) lines.push(`- **Манера речи:** ${c.speechStyle}`);
      if (c.bio) lines.push(`\n${c.bio}`);
      lines.push('');
    }
  }

  lines.push('## Сцены сценария');
  lines.push('');

  for (const scene of project.scenes) {
    const roleLabel =
      scene.role === 'start' ? ' (Старт)' : scene.role === 'ending' ? ' (Финал)' : '';
    lines.push(`### ${scene.title}${roleLabel}`);
    lines.push(`*${scene.act} · ${scene.location} · ${scene.timeOfDay}*`);
    if (scene.summary) {
      lines.push('');
      lines.push(`> ${scene.summary}`);
    }
    lines.push('');

    for (const block of scene.blocks) {
      if (block.type === 'narration') {
        lines.push(block.text);
        lines.push('');
      } else if (block.type === 'dialogue') {
        const speaker = block.characterId ? charMap[block.characterId]?.name ?? 'Персонаж' : 'Персонаж';
        const tone = block.tone ? ` *(${block.tone})*` : '';
        lines.push(`**${speaker}**${tone}: ${block.text}`);
        lines.push('');
      } else if (block.type === 'effect') {
        const effText = block.effect ? formatEffectReadable(block.effect, project.variables) : '';
        lines.push(`\`[Событие: ${effText}]\` ${block.text}`);
        lines.push('');
      } else if (block.type === 'note') {
        lines.push(`*Заметка автора: ${block.text}*`);
        lines.push('');
      } else if (block.type === 'image') {
        const caption = block.text.trim() || 'Изображение сцены';
        lines.push(`*[Иллюстрация: ${caption}]*`);
        lines.push('');
      }
    }

    if (scene.choices.length > 0) {
      lines.push('**Выборы игрока:**');
      for (const ch of scene.choices) {
        const target = ch.targetSceneId ? sceneMap[ch.targetSceneId]?.title ?? 'Не указано' : 'Не указано';
        const conds =
          ch.conditions.length > 0
            ? ` [Если: ${ch.conditions.map((c) => formatConditionReadable(c, project.variables)).join(', ')}]`
            : '';
        const effs =
          ch.effects.length > 0
            ? ` {Эффект: ${ch.effects.map((e) => formatEffectReadable(e, project.variables)).join(', ')}}`
            : '';
        lines.push(`- ${ch.text}${conds}${effs} → **${target}**`);
      }
      lines.push('');
    }
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}
