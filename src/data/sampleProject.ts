import { DiagnosticIssue, Project } from '../types/scenario';

export const CHARACTER_SWATCHES = [
  { label: 'Кобальт', value: '#2563EB' },
  { label: 'Изумруд', value: '#059669' },
  { label: 'Охра', value: '#B45309' },
  { label: 'Бордо', value: '#BE123C' },
  { label: 'Слива', value: '#6D28D9' },
  { label: 'Грифель', value: '#475569' },
  { label: 'Морская волна', value: '#0F766E' },
  { label: 'Индиго', value: '#4338CA' },
];

export function createId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createSampleProject(): Project {
  const now = Date.now();

  const charElena = 'char_elena';
  const charMatvey = 'char_matvey';
  const charRadio = 'char_radio';

  const varTrust = 'var_trust';
  const varKey = 'var_key';
  const varLantern = 'var_lantern';

  const scenePier = 'scene_pier';
  const sceneGate = 'scene_gate';
  const sceneKitchen = 'scene_kitchen';
  const sceneBasement = 'scene_basement';
  const sceneTower = 'scene_tower';
  const sceneEndTruth = 'scene_end_truth';
  const sceneEndSilence = 'scene_end_silence';

  return {
    id: 'proj_lighthouse_demo',
    title: 'Маяк на мысе Стеклянный',
    genre: 'Детективный квест',
    logline:
      'Осенью 1978 года гидрограф Елена прибывает на удалённый северный маяк, чтобы выяснить, почему три ночи подряд гаснет сигнальный огонь.',
    createdAt: now - 1000 * 60 * 60 * 5,
    updatedAt: now,
    characters: [
      {
        id: charElena,
        name: 'Елена Соколова',
        role: 'Главная героиня · Гидрограф',
        color: '#2563EB',
        ageOrTitle: '31 год, инспектор морской службы',
        motivation: 'Восстановить работу маяка до прихода осеннего шторма и найти пропавший судовой журнал.',
        secret: 'Пять лет назад на этом же рифе пропало судно её старшего брата.',
        speechStyle: 'Собранная, задаёт точные вопросы, редко повышает голос.',
        bio: 'Привыкла доверять приборам и записям больше, чем слухам портовых городков. Всегда носит с собой медный компас и блокнот.',
      },
      {
        id: charMatvey,
        name: 'Матвей Корнилов',
        role: 'Смотритель маяка',
        color: '#B45309',
        ageOrTitle: '58 лет, бывший механик',
        motivation: 'Скрыть ночной визит неизвестного катера и не допустить закрытия станции.',
        secret: 'Он сам гасил линзу по условному сигналу, чтобы спасти контрабандиста-племянника.',
        speechStyle: 'Короткие рублёные фразы, часто переводит разговор на погоду и быт.',
        bio: 'Двадцать лет провёл на Стеклянном мысу в одиночестве. Знает каждый скрип винтовой лестницы и боится большой земли.',
      },
      {
        id: charRadio,
        name: 'Диспетчер «Север-4»',
        role: 'Голос по рации',
        color: '#475569',
        ageOrTitle: 'Портовая радиостанция',
        motivation: 'Получить отчёт о состоянии маяка до полуночи, пока фронт не заглушил эфир.',
        secret: 'На самом деле в порту уже знают о пропавшем катере, но ждут подтверждения.',
        speechStyle: 'Деловой радиообмен, помехи, обрывистые предупреждения.',
        bio: 'Единственная связь с материком. Чем сильнее ветер, тем хуже слышно.',
      },
    ],
    variables: [
      {
        id: varTrust,
        key: 'trust_matvey',
        label: 'Доверие смотрителя',
        type: 'number',
        initialValue: 0,
        description: 'Насколько Матвей готов говорить откровенно. При значении 2 и выше он признаётся сам.',
      },
      {
        id: varKey,
        key: 'has_cellar_key',
        label: 'Ключ от техподвала',
        type: 'boolean',
        initialValue: false,
        description: 'Найден ли латунный ключ от нижнего генераторного отсека.',
      },
      {
        id: varLantern,
        key: 'lantern_lit',
        label: 'Огонь маяка зажжён',
        type: 'boolean',
        initialValue: false,
        description: 'Удалось ли запустить главную линзу Френеля до шторма.',
      },
    ],
    scenes: [
      {
        id: scenePier,
        title: 'Причал в тумане',
        act: 'Акт I · Прибытие',
        location: 'Каменный причал мыса',
        timeOfDay: 'Сумерки, 18:40',
        role: 'start',
        summary: 'Елена сходит с катера. Рация предупреждает о шторме, а на утёсе видна тёмная башня маяка.',
        position: { x: 80, y: 200 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_pier_1',
            type: 'narration',
            text: 'Катер отваливает от скользких свай и почти сразу растворяется в молочном тумане. Над утёсом возвышается белая башня маяка — в этот час её фонарь уже должен вращаться, но стекло наверху черно.',
          },
          {
            id: 'b_pier_2',
            type: 'dialogue',
            characterId: charRadio,
            tone: 'сквозь треск помех',
            text: 'Елена, приём. Циклон идёт быстрее расчёта. Если до полуночи линза не заработает, сухогруз «Онега» пойдёт вслепую.',
          },
          {
            id: 'b_pier_3',
            type: 'dialogue',
            characterId: charElena,
            tone: 'спокойно',
            text: 'Вас поняла. Поднимаюсь к башне. Выйду на связь через час.',
          },
          {
            id: 'b_pier_4',
            type: 'note',
            text: 'Звук: глухой удар волн о камни, далёкий крик чайки, короткий щелчок рации.',
          },
        ],
        choices: [
          {
            id: 'c_pier_1',
            text: 'Подняться прямо к главным воротам маяка',
            targetSceneId: sceneGate,
            conditions: [],
            effects: [],
            lockedBehavior: 'hide',
          },
          {
            id: 'c_pier_2',
            text: 'Сначала осмотреть старый лодочный сарай у причала',
            targetSceneId: sceneGate,
            conditions: [],
            effects: [
              {
                id: 'eff_pier_key',
                variableId: varKey,
                operator: 'set',
                value: 'true',
              },
            ],
            lockedBehavior: 'hide',
          },
        ],
      },
      {
        id: sceneGate,
        title: 'Порог смотрителя',
        act: 'Акт I · Прибытие',
        location: 'Двор перед башней',
        timeOfDay: 'Вечер, 19:05',
        role: 'scene',
        summary: 'Первая встреча с Матвеем. Игрок выбирает тон разговора: мягкий или официальный.',
        position: { x: 420, y: 200 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_gate_1',
            type: 'narration',
            text: 'На крыльце стоит коренастый мужчина в просоленном бушлате. В руке он держит погашенную керосиновую лампу и настороженно смотрит на казённый портфель Елены.',
          },
          {
            id: 'b_gate_2',
            type: 'dialogue',
            characterId: charMatvey,
            tone: 'сухо',
            text: 'Инспекция? Вы опоздали на полгода. Проводка сгнила ещё весной, я три рапорта в порт отправил.',
          },
          {
            id: 'b_gate_3',
            type: 'dialogue',
            characterId: charElena,
            tone: 'внимательно осматривая башню',
            text: 'В журнале порта нет ни одного рапорта. Зато есть три ночи полной темноты при ясном небе.',
          },
        ],
        choices: [
          {
            id: 'c_gate_1',
            text: '«Давайте зайдём в тепло и спокойно посмотрим схемы»',
            targetSceneId: sceneKitchen,
            conditions: [],
            effects: [
              {
                id: 'eff_gate_trust1',
                variableId: varTrust,
                operator: 'add',
                value: '1',
              },
            ],
            lockedBehavior: 'hide',
          },
          {
            id: 'c_gate_2',
            text: 'Потребовать немедленно открыть генераторный подвал',
            targetSceneId: sceneBasement,
            conditions: [],
            effects: [
              {
                id: 'eff_gate_trust_minus',
                variableId: varTrust,
                operator: 'subtract',
                value: '1',
              },
            ],
            lockedBehavior: 'hide',
          },
          {
            id: 'c_gate_3',
            text: 'Незаметно пройти к подвалу и открыть его найденным ключом',
            targetSceneId: sceneBasement,
            conditions: [
              {
                id: 'cond_gate_key',
                variableId: varKey,
                operator: '==',
                value: 'true',
              },
            ],
            effects: [],
            lockedBehavior: 'disable',
            lockedHint: 'Нужен ключ от техподвала',
          },
        ],
      },
      {
        id: sceneKitchen,
        title: 'Чай и старые карты',
        act: 'Акт II · Расследование',
        location: 'Жилая комната маяка',
        timeOfDay: 'Вечер, 19:45',
        role: 'scene',
        summary: 'За столом Матвей постепенно смягчается. Можно заслужить его доверие и узнать правду без взлома.',
        position: { x: 760, y: 90 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_kit_1',
            type: 'narration',
            text: 'В тесной комнате пахнет чабрецом и машинным маслом. На стене висит старая карта Стеклянного рифа с пометками красным карандашом.',
          },
          {
            id: 'b_kit_2',
            type: 'dialogue',
            characterId: charMatvey,
            tone: 'устало',
            text: 'Думаете, мне легко на тёмный фонарь смотреть? Двадцать лет я его не гасил. Ни разу.',
          },
          {
            id: 'b_kit_3',
            type: 'dialogue',
            characterId: charElena,
            tone: 'мягко',
            text: 'Тогда скажите, ради кого вы это сделали. В отчёте можно написать про обрыв кабеля — если мы зажжём огонь прямо сейчас.',
          },
        ],
        choices: [
          {
            id: 'c_kit_1',
            text: 'Пообещать не упоминать имя, если он отдаст предохранители',
            targetSceneId: sceneTower,
            conditions: [],
            effects: [
              {
                id: 'eff_kit_trust',
                variableId: varTrust,
                operator: 'add',
                value: '1',
              },
            ],
            lockedBehavior: 'hide',
          },
          {
            id: 'c_kit_2',
            text: 'Спуститься проверить подвал самостоятельно',
            targetSceneId: sceneBasement,
            conditions: [],
            effects: [],
            lockedBehavior: 'hide',
          },
        ],
      },
      {
        id: sceneBasement,
        title: 'Генераторный отсек',
        act: 'Акт II · Расследование',
        location: 'Подвал под башней',
        timeOfDay: 'Вечер, 20:15',
        role: 'scene',
        summary: 'Елена находит спрятанный радиопередатчик и выкрученные предохранители главной линзы.',
        position: { x: 760, y: 310 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_base_1',
            type: 'narration',
            text: 'Дизель абсолютно исправен и ещё тёплый. На верстаке аккуратно сложены три керамических предохранителя — их никто не сжигал, их выкрутили вручную.',
          },
          {
            id: 'b_base_2',
            type: 'narration',
            text: 'Рядом лежит скомканная записка: «Не свети с одиннадцати до часу. Вернусь в четверг. — К.»',
          },
          {
            id: 'b_base_3',
            type: 'effect',
            text: 'Елена забирает предохранители и поднимается на вершину башни.',
            effect: {
              id: 'eff_base_lantern',
              variableId: varLantern,
              operator: 'set',
              value: 'true',
            },
          },
        ],
        choices: [
          {
            id: 'c_base_1',
            text: 'Подняться к линзе Френеля и восстановить питание',
            targetSceneId: sceneTower,
            isAutoContinue: false,
            conditions: [],
            effects: [],
            lockedBehavior: 'hide',
          },
        ],
      },
      {
        id: sceneTower,
        title: 'Фонарная комната',
        act: 'Акт III · Развязка',
        location: 'Вершина башни маяка',
        timeOfDay: 'Ночь, 23:10',
        role: 'scene',
        summary: 'Шторм бьёт в стёкла. Елена и Матвей стоят у огромной хрустальной линзы перед решающим выбором.',
        position: { x: 1110, y: 200 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_tow_1',
            type: 'narration',
            text: 'Ветер гудит в медном куполе. Далеко в море мигает одинокий бортовой огонь — «Онега» уже входит в пролив между рифами.',
          },
          {
            id: 'b_tow_2',
            type: 'dialogue',
            characterId: charMatvey,
            tone: 'тихо',
            text: 'Включай, Елена. Я всё равно знал, что рано или поздно свет придётся вернуть.',
          },
          {
            id: 'b_tow_3',
            type: 'effect',
            text: 'Главная линза Френеля оживает и разрезает штормовую ночь белым лучом.',
            effect: {
              id: 'eff_tow_lit',
              variableId: varLantern,
              operator: 'set',
              value: 'true',
            },
          },
        ],
        choices: [
          {
            id: 'c_tow_1',
            text: 'Выслушать полное признание Матвея и закрыть дело как аварию',
            targetSceneId: sceneEndSilence,
            conditions: [
              {
                id: 'cond_tow_trust',
                variableId: varTrust,
                operator: '>=',
                value: '2',
              },
            ],
            effects: [],
            lockedBehavior: 'disable',
            lockedHint: 'Требуется Доверие смотрителя ≥ 2',
          },
          {
            id: 'c_tow_2',
            text: 'Передать по рации в порт всю правду о саботаже',
            targetSceneId: sceneEndTruth,
            conditions: [],
            effects: [],
            lockedBehavior: 'hide',
          },
        ],
      },
      {
        id: sceneEndSilence,
        title: 'Финал: Свет без приговора',
        act: 'Акт III · Развязка',
        location: 'Вершина башни маяка',
        timeOfDay: 'Рассвет, 05:20',
        role: 'ending',
        summary: 'Сухогруз благополучно проходит риф. Матвей остаётся на посту, а Елена сохраняет его тайну.',
        position: { x: 1460, y: 95 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_end1_1',
            type: 'narration',
            text: 'К утру шторм стихает. «Онега» даёт два длинных благодарных гудка, уходя на чистую воду. В графе «Причина сбоя» Елена ровным почерком пишет: «Коррозия контактов распределительного щита».',
          },
          {
            id: 'b_end1_2',
            type: 'dialogue',
            characterId: charMatvey,
            tone: 'с благодарностью',
            text: 'Спасибо, дочка. Больше он не погаснет. Слово даю.',
          },
        ],
        choices: [],
      },
      {
        id: sceneEndTruth,
        title: 'Финал: Протокол истины',
        act: 'Акт III · Развязка',
        location: 'Причал мыса',
        timeOfDay: 'Утро, 07:10',
        role: 'ending',
        summary: 'Береговая охрана прибывает на рассвете. Закон восторжествовал, но башня остаётся без своего старого хранителя.',
        position: { x: 1460, y: 315 },
        updatedAt: now,
        blocks: [
          {
            id: 'b_end2_1',
            type: 'narration',
            text: 'Утром к причалу швартуется патрульный катер. Матвей без сопротивления передаёт Елене связку медных ключей от башни.',
          },
          {
            id: 'b_end2_2',
            type: 'dialogue',
            characterId: charElena,
            tone: 'глядя на маяк',
            text: 'Море не прощает чужих сделок. Кто-то должен следить, чтобы свет горел всегда.',
          },
        ],
        choices: [],
      },
    ],
  };
}

export function createBlankProject(title: string, genre = 'Интерактивная история'): Project {
  const now = Date.now();
  const startSceneId = createId('scene');
  const heroId = createId('char');
  return {
    id: createId('proj'),
    title: title.trim() || 'Новый игровой сценарий',
    genre,
    logline: 'Краткое описание завязки и мира вашей игры.',
    createdAt: now,
    updatedAt: now,
    characters: [
      {
        id: heroId,
        name: 'Главный герой',
        role: 'Протагонист',
        color: '#2563EB',
        ageOrTitle: '',
        motivation: '',
        secret: '',
        speechStyle: '',
        bio: '',
      },
    ],
    variables: [],
    scenes: [
      {
        id: startSceneId,
        title: 'Начало истории',
        act: 'Акт I',
        location: 'Стартовая локация',
        timeOfDay: 'Утро',
        role: 'start',
        summary: 'Сцена открытия игры.',
        position: { x: 120, y: 180 },
        updatedAt: now,
        blocks: [
          {
            id: createId('blk'),
            type: 'narration',
            text: 'Опишите место действия и атмосферу первой сцены.',
          },
        ],
        choices: [],
      },
    ],
  };
}

export function analyzeProject(project: Project): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const sceneIds = new Set(project.scenes.map((s) => s.id));
  const startScenes = project.scenes.filter((s) => s.role === 'start');

  if (startScenes.length === 0) {
    issues.push({
      id: 'no_start',
      severity: 'error',
      message: 'Не назначена стартовая сцена. Отметьте одну сцену как «Начальная».',
    });
  } else if (startScenes.length > 1) {
    issues.push({
      id: 'multi_start',
      severity: 'warning',
      message: `Назначено несколько стартовых сцен (${startScenes.length}). Плейтест начнётся с первой.`,
    });
  }

  // Reachability BFS
  const reachable = new Set<string>();
  const queue: string[] = startScenes[0] ? [startScenes[0].id] : [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (reachable.has(curr)) continue;
    reachable.add(curr);
    const sc = project.scenes.find((s) => s.id === curr);
    if (!sc) continue;
    for (const ch of sc.choices) {
      if (ch.targetSceneId && sceneIds.has(ch.targetSceneId) && !reachable.has(ch.targetSceneId)) {
        queue.push(ch.targetSceneId);
      }
    }
  }

  for (const scene of project.scenes) {
    if (startScenes[0] && !reachable.has(scene.id)) {
      issues.push({
        id: `unreachable_${scene.id}`,
        severity: 'warning',
        sceneId: scene.id,
        message: `Сцена «${scene.title}» недостижима из начала сюжета.`,
      });
    }

    if (scene.role !== 'ending' && scene.choices.length === 0) {
      issues.push({
        id: `deadend_${scene.id}`,
        severity: 'warning',
        sceneId: scene.id,
        message: `В сцене «${scene.title}» нет переходов — тупик (или отметьте её как «Концовка»).`,
      });
    }

    for (const ch of scene.choices) {
      if (!ch.targetSceneId || !sceneIds.has(ch.targetSceneId)) {
        issues.push({
          id: `broken_${ch.id}`,
          severity: 'error',
          sceneId: scene.id,
          message: `Выбор «${ch.text || 'Без текста'}» в сцене «${scene.title}» не привязан к целевой сцене.`,
        });
      }
    }
  }

  return issues;
}

export function countProjectWords(project: Project): number {
  let total = 0;
  for (const sc of project.scenes) {
    for (const b of sc.blocks) {
      if (b.type === 'effect' || b.type === 'image') continue;
      const words = b.text.trim().split(/\s+/).filter(Boolean);
      total += words.length;
    }
    for (const ch of sc.choices) {
      const words = ch.text.trim().split(/\s+/).filter(Boolean);
      total += words.length;
    }
  }
  return total;
}
