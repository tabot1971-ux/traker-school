/* Демо-данные трекера целей. Прототип, не production. */
(function () {
  'use strict';

  var users = [
    {
      id: 'u-director',
      name: 'Иванова Мария Петровна',
      short: 'Иванова М.П.',
      role: 'director',
      position: 'Директор школы',
      direction: 'Управление',
      email: 'director@school10.ru',
      initials: 'ИМ',
      color: '#1e4e79'
    },
    {
      id: 'u-admin',
      name: 'Козлов Артём Викторович',
      short: 'Козлов А.В.',
      role: 'admin',
      position: 'Системный администратор',
      direction: 'Цифровизация и ИКТ',
      email: 'admin@school10.ru',
      initials: 'КА',
      color: '#0f766e'
    },
    {
      id: 'u-deputy-uvr',
      name: 'Петрова Анна Сергеевна',
      short: 'Петрова А.С.',
      role: 'deputy',
      position: 'Заместитель директора по УВР',
      direction: 'Учебная работа',
      email: 'petrova@school10.ru',
      initials: 'ПА',
      color: '#2563eb'
    },
    {
      id: 'u-deputy-vr',
      name: 'Сидорова Ольга Львовна',
      short: 'Сидорова О.Л.',
      role: 'deputy',
      position: 'Заместитель директора по ВР',
      direction: 'Воспитательная работа',
      email: 'sidorova@school10.ru',
      initials: 'СО',
      color: '#b45309'
    },
    {
      id: 'u-deputy-ict',
      name: 'Иванов Пётр Ильич',
      short: 'Иванов П.И.',
      role: 'deputy',
      position: 'Заместитель директора по ИКТ',
      direction: 'Цифровизация и ИКТ',
      email: 'ivanov@school10.ru',
      initials: 'ИП',
      color: '#7c3aed'
    },
    {
      id: 'u-teacher-1',
      name: 'Смирнова Елена Александровна',
      short: 'Смирнова Е.А.',
      role: 'teacher',
      position: 'Учитель математики',
      direction: 'Учебная работа',
      email: 'smirnova@school10.ru',
      initials: 'СЕ',
      color: '#0e7490'
    },
    {
      id: 'u-teacher-2',
      name: 'Кузнецов Дмитрий Олегович',
      short: 'Кузнецов Д.О.',
      role: 'teacher',
      position: 'Учитель русского языка',
      direction: 'Учебная работа',
      email: 'kuznetsov@school10.ru',
      initials: 'КД',
      color: '#4f46e5'
    },
    {
      id: 'u-teacher-3',
      name: 'Морозова Наталья Игоревна',
      short: 'Морозова Н.И.',
      role: 'teacher',
      position: 'Учитель начальных классов',
      direction: 'Воспитательная работа',
      email: 'morozova@school10.ru',
      initials: 'МН',
      color: '#db2777'
    },
    {
      id: 'u-employee-1',
      name: 'Фёдоров Алексей Сергеевич',
      short: 'Фёдоров А.С.',
      role: 'employee',
      position: 'Заместитель по АХЧ',
      direction: 'Административно-хозяйственная часть',
      email: 'fedorov@school10.ru',
      initials: 'ФА',
      color: '#475569'
    },
    {
      id: 'u-employee-2',
      name: 'Лебедева Ирина Викторовна',
      short: 'Лебедева И.В.',
      role: 'employee',
      position: 'Ответственный за сайт',
      direction: 'Воспитательная работа',
      email: 'lebedeva@school10.ru',
      initials: 'ЛИ',
      color: '#047857'
    }
  ];

  var directions = [
    'Учебная работа',
    'Воспитательная работа',
    'Цифровизация и ИКТ',
    'Административно-хозяйственная часть',
    'Методическая работа',
    'Безопасность'
  ];

  function makeChecklist(taskId, titles, doneCount) {
    return titles.map(function (title, index) {
      return {
        id: taskId + '-c' + (index + 1),
        title: title,
        weight: index === 0 ? 2 : 1,
        done: index < (doneCount || 0)
      };
    });
  }

  function makeTask(config) {
    var checkCount = (config.checks || []).length;
    var status = config.status || 'not_started';
    var doneCount = status === 'done' || status === 'review' ? checkCount : (config.done || 0);
    return {
      id: config.id,
      title: config.title,
      description: config.description || '',
      assigneeId: config.assigneeId,
      reviewerId: config.reviewerId,
      startDate: config.startDate,
      dueDate: config.dueDate,
      priority: config.priority || 'normal',
      status: status,
      weight: config.weight || 1,
      checklist: makeChecklist(config.id, config.checks || [], doneCount),
      reviewStatus: status === 'done' ? 'approved' : status === 'review' ? 'pending' : 'none',
      reviewComment: '',
      reviewRequestedAt: status === 'review' ? '2027-03-18T16:30:00' : null,
      reviewedAt: status === 'done' ? '2027-03-18T17:10:00' : null,
      reviewedBy: status === 'done' ? config.reviewerId : null,
      completedAt: status === 'done' ? config.dueDate : null,
      comments: config.comments || [],
      attachments: config.attachments || []
    };
  }

  var goals = [
    {
      id: 'g1',
      title: 'Подготовка к ВПР-2027',
      description: 'Снизить долю учащихся группы риска и обеспечить стабильные результаты по русскому языку и математике.',
      direction: 'Учебная работа',
      ownerId: 'u-deputy-uvr',
      curatorId: 'u-deputy-uvr',
      period: '2026/2027',
      startDate: '2027-01-12',
      dueDate: '2027-04-30',
      priority: 'high',
      status: 'active',
      visibility: 'public',
      stages: [
        {
          id: 'g1s1',
          title: 'Диагностика и планирование',
          description: 'Собрать исходные данные и определить точки роста.',
          responsibleId: 'u-deputy-uvr',
          startDate: '2027-01-12',
          dueDate: '2027-01-31',
          weight: 1,
          status: 'done',
          tasks: [
            makeTask({
              id: 'g1s1t1',
              title: 'Собрать и проанализировать результаты диагностических работ',
              description: 'Свести результаты по русскому языку и математике, выделить типовые дефициты.',
              assigneeId: 'u-teacher-1',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-01-12',
              dueDate: '2027-01-20',
              status: 'done',
              checks: ['Выгрузить результаты по русскому языку', 'Выгрузить результаты по математике', 'Свести в единую таблицу', 'Выделить типовые дефициты'],
              attachments: [{ name: 'Диагностика_результаты.xlsx', size: '840 КБ' }]
            }),
            makeTask({
              id: 'g1s1t2',
              title: 'Сформировать список учащихся с учебными рисками',
              description: 'Согласовать список с классными руководителями и утвердить у директора.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-01-18',
              dueDate: '2027-01-25',
              status: 'done',
              checks: ['Согласовать с классными руководителями', 'Проверить данные по каждому классу', 'Утвердить список']
            }),
            makeTask({
              id: 'g1s1t3',
              title: 'Утвердить план подготовки к ВПР',
              description: 'Зафиксировать график работ, ответственных и формат контроля.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-01-20',
              dueDate: '2027-01-31',
              status: 'done',
              checks: ['Составить график тренировочных работ', 'Назначить ответственных', 'Ознакомить педагогов']
            })
          ]
        },
        {
          id: 'g1s2',
          title: 'Методическая подготовка педагогов',
          description: 'Единые подходы к разбору заданий и работе с дефицитами.',
          responsibleId: 'u-deputy-uvr',
          startDate: '2027-02-01',
          dueDate: '2027-02-28',
          weight: 2,
          status: 'in_progress',
          tasks: [
            makeTask({
              id: 'g1s2t1',
              title: 'Провести методический семинар по заданиям ВПР',
              description: 'Разобрать структуру заданий, критерии и типовые ошибки.',
              assigneeId: 'u-teacher-2',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-02-01',
              dueDate: '2027-02-10',
              status: 'done',
              checks: ['Подготовить программу семинара', 'Сделать презентацию', 'Собрать список участников', 'Оформить протокол']
            }),
            makeTask({
              id: 'g1s2t2',
              title: 'Собрать банк тренировочных заданий',
              description: 'Подобрать задания по дефицитам и проверить качество материалов.',
              assigneeId: 'u-teacher-1',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-02-10',
              dueDate: '2027-03-18',
              priority: 'high',
              status: 'review',
              checks: ['Собрать задания по русскому языку', 'Собрать задания по математике', 'Проверить качество и соответствие кодификатору'],
              comments: [
                { id: 'c1', userId: 'u-teacher-1', text: 'Банк заданий собран, добавила файл. Проверьте, пожалуйста, подборку по математике.', createdAt: '2027-03-18T15:20:00' }
              ],
              attachments: [{ name: 'Банк_заданий_ВПР.xlsx', size: '1,2 МБ' }]
            }),
            makeTask({
              id: 'g1s2t3',
              title: 'Провести открытые уроки и мастер-классы',
              description: 'Показать приёмы работы с заданиями повышенной сложности.',
              assigneeId: 'u-teacher-2',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-02-15',
              dueDate: '2027-02-28',
              status: 'in_progress',
              checks: ['Составить график открытых уроков', 'Подготовить конспекты', 'Провести уроки', 'Собрать обратную связь'],
              done: 2,
              comments: [
                { id: 'c2', userId: 'u-teacher-2', text: 'Два урока проведены, два перенесены на апрель из-за карантина в параллели.', createdAt: '2027-03-01T11:05:00' }
              ]
            })
          ]
        },
        {
          id: 'g1s3',
          title: 'Тренировочные и диагностические работы',
          description: 'Проверить динамику и скорректировать подготовку.',
          responsibleId: 'u-deputy-uvr',
          startDate: '2027-03-01',
          dueDate: '2027-04-15',
          weight: 3,
          status: 'in_progress',
          tasks: [
            makeTask({
              id: 'g1s3t1',
              title: 'Провести тренировочную работу №1',
              description: 'Провести работу по материалам, приближенным к ВПР.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-03-01',
              dueDate: '2027-03-15',
              status: 'done',
              checks: ['Составить график', 'Подготовить материалы', 'Провести работу', 'Собрать работы']
            }),
            makeTask({
              id: 'g1s3t2',
              title: 'Провести тренировочную работу №2',
              description: 'Повторная работа с учётом выявленных дефицитов.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-03-20',
              dueDate: '2027-04-10',
              status: 'in_progress',
              checks: ['Составить график', 'Подготовить материалы', 'Провести работу', 'Собрать работы'],
              done: 2,
              comments: [
                { id: 'c3', userId: 'u-deputy-uvr', text: 'Работы проведены, осталось внести результаты в сводную таблицу.', createdAt: '2027-04-09T17:40:00' }
              ]
            }),
            makeTask({
              id: 'g1s3t3',
              title: 'Провести индивидуальные консультации с учащимися группы риска',
              description: 'Точечная работа по дефицитам перед итоговой работой.',
              assigneeId: 'u-teacher-1',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-03-25',
              dueDate: '2027-04-15',
              status: 'not_started',
              checks: ['Утвердить список учащихся', 'Составить график консультаций', 'Отметить посещение']
            })
          ]
        },
        {
          id: 'g1s4',
          title: 'Анализ и корректировка',
          description: 'Подвести итоги и зафиксировать выводы на следующий год.',
          responsibleId: 'u-deputy-uvr',
          startDate: '2027-04-16',
          dueDate: '2027-04-30',
          weight: 1,
          status: 'not_started',
          tasks: [
            makeTask({
              id: 'g1s4t1',
              title: 'Подготовить сводный анализ результатов',
              description: 'Сравнить динамику по классам и предметам.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-04-16',
              dueDate: '2027-04-25',
              status: 'not_started',
              checks: ['Собрать результаты', 'Сравнить с диагностикой', 'Сформулировать выводы']
            }),
            makeTask({
              id: 'g1s4t2',
              title: 'Провести педагогический совет',
              description: 'Обсудить результаты и решения на следующий год.',
              assigneeId: 'u-director',
              reviewerId: 'u-deputy-uvr',
              startDate: '2027-04-22',
              dueDate: '2027-04-28',
              status: 'not_started',
              checks: ['Подготовить повестку', 'Подготовить проект решения', 'Оформить протокол']
            }),
            makeTask({
              id: 'g1s4t3',
              title: 'Составить план на 2027/2028',
              description: 'Зафиксировать проблемные зоны и задачи на следующий год.',
              assigneeId: 'u-deputy-uvr',
              reviewerId: 'u-director',
              startDate: '2027-04-25',
              dueDate: '2027-04-30',
              status: 'not_started',
              checks: ['Описать проблемы', 'Определить задачи и ответственных']
            })
          ]
        }
      ]
    },
    {
      id: 'g2',
      title: 'Школьный фестиваль «Семья и школа»',
      description: 'Провести общешкольный фестиваль с участием семей, собрать обратную связь и опубликовать итоги.',
      direction: 'Воспитательная работа',
      ownerId: 'u-deputy-vr',
      curatorId: 'u-deputy-vr',
      period: '2026/2027',
      startDate: '2027-02-01',
      dueDate: '2027-03-20',
      priority: 'normal',
      status: 'completed',
      visibility: 'public',
      completedAt: '2027-03-20',
      stages: [
        {
          id: 'g2s1',
          title: 'Концепция',
          description: 'Определить формат, дату и сценарий фестиваля.',
          responsibleId: 'u-deputy-vr',
          startDate: '2027-02-01',
          dueDate: '2027-02-10',
          weight: 1,
          status: 'done',
          tasks: [
            makeTask({ id: 'g2s1t1', title: 'Определить формат, дату и площадку', assigneeId: 'u-deputy-vr', reviewerId: 'u-director', startDate: '2027-02-01', dueDate: '2027-02-05', status: 'done', checks: ['Выбрать формат', 'Согласовать дату', 'Забронировать площадку'] }),
            makeTask({ id: 'g2s1t2', title: 'Собрать предложения классных коллективов', assigneeId: 'u-teacher-3', reviewerId: 'u-deputy-vr', startDate: '2027-02-02', dueDate: '2027-02-08', status: 'done', checks: ['Собрать идеи', 'Отобрать 5–7 предложений', 'Согласовать с классными руководителями'] }),
            makeTask({ id: 'g2s1t3', title: 'Утвердить план фестиваля', assigneeId: 'u-director', reviewerId: 'u-deputy-vr', startDate: '2027-02-08', dueDate: '2027-02-10', status: 'done', checks: ['Проверить план', 'Утвердить ответственных', 'Согласовать бюджет'] })
          ]
        },
        {
          id: 'g2s2',
          title: 'Подготовка',
          description: 'Сценарий, номера, оформление и информационное сопровождение.',
          responsibleId: 'u-deputy-vr',
          startDate: '2027-02-11',
          dueDate: '2027-03-10',
          weight: 2,
          status: 'done',
          tasks: [
            makeTask({ id: 'g2s2t1', title: 'Написать сценарий фестиваля', assigneeId: 'u-teacher-3', reviewerId: 'u-deputy-vr', startDate: '2027-02-11', dueDate: '2027-02-20', status: 'done', checks: ['Придумать сюжет', 'Расписать тайминг', 'Подготовить реплики ведущих', 'Проверить с заместителем'] }),
            makeTask({ id: 'g2s2t2', title: 'Подготовить творческие номера', assigneeId: 'u-teacher-3', reviewerId: 'u-deputy-vr', startDate: '2027-02-15', dueDate: '2027-03-05', status: 'done', checks: ['Собрать заявки', 'Провести репетиции', 'Подготовить костюмы'] }),
            makeTask({ id: 'g2s2t3', title: 'Подготовить оформление и оборудование', assigneeId: 'u-employee-1', reviewerId: 'u-deputy-vr', startDate: '2027-02-20', dueDate: '2027-03-08', status: 'done', checks: ['Подготовить оформление', 'Проверить звук', 'Проверить свет', 'Расставить мебель'] }),
            makeTask({ id: 'g2s2t4', title: 'Сделать приглашения и информационное сопровождение', assigneeId: 'u-employee-2', reviewerId: 'u-deputy-vr', startDate: '2027-02-20', dueDate: '2027-03-10', status: 'done', checks: ['Подготовить приглашения', 'Опубликовать анонс', 'Разослать родителям'] })
          ]
        },
        {
          id: 'g2s3',
          title: 'Проведение',
          description: 'Репетиция, проведение и безопасность.',
          responsibleId: 'u-deputy-vr',
          startDate: '2027-03-11',
          dueDate: '2027-03-15',
          weight: 2,
          status: 'done',
          tasks: [
            makeTask({ id: 'g2s3t1', title: 'Провести генеральную репетицию', assigneeId: 'u-teacher-3', reviewerId: 'u-deputy-vr', startDate: '2027-03-11', dueDate: '2027-03-11', status: 'done', checks: ['Провести прогон', 'Собрать замечания', 'Исправить недочёты'] }),
            makeTask({ id: 'g2s3t2', title: 'Провести фестиваль', assigneeId: 'u-deputy-vr', reviewerId: 'u-director', startDate: '2027-03-13', dueDate: '2027-03-13', status: 'done', checks: ['Проверить программу', 'Встретить участников', 'Провести мероприятие', 'Собрать отзывы'] }),
            makeTask({ id: 'g2s3t3', title: 'Обеспечить безопасность и порядок', assigneeId: 'u-employee-1', reviewerId: 'u-deputy-vr', startDate: '2027-03-13', dueDate: '2027-03-13', status: 'done', checks: ['Провести инструктаж', 'Организовать дежурство', 'Проверить эвакуационные выходы'] })
          ]
        },
        {
          id: 'g2s4',
          title: 'Итоги',
          description: 'Обратная связь, публикация и аналитическая записка.',
          responsibleId: 'u-deputy-vr',
          startDate: '2027-03-16',
          dueDate: '2027-03-20',
          weight: 1,
          status: 'done',
          tasks: [
            makeTask({ id: 'g2s4t1', title: 'Собрать обратную связь', assigneeId: 'u-deputy-vr', reviewerId: 'u-director', startDate: '2027-03-16', dueDate: '2027-03-18', status: 'done', checks: ['Подготовить анкету', 'Собрать 30+ ответов', 'Сделать сводку'] }),
            makeTask({ id: 'g2s4t2', title: 'Опубликовать фото и видео', assigneeId: 'u-employee-2', reviewerId: 'u-deputy-vr', startDate: '2027-03-16', dueDate: '2027-03-19', status: 'done', checks: ['Отобрать материалы', 'Опубликовать', 'Добавить ссылки'] }),
            makeTask({ id: 'g2s4t3', title: 'Подготовить аналитическую записку', assigneeId: 'u-deputy-vr', reviewerId: 'u-director', startDate: '2027-03-18', dueDate: '2027-03-20', status: 'done', checks: ['Описать итоги', 'Выделить проблемы', 'Сформулировать предложения'], comments: [{ id: 'c4', userId: 'u-deputy-vr', text: 'Фестиваль прошёл, итоги собраны. Записка приложена к цели.', createdAt: '2027-03-20T18:20:00' }], attachments: [{ name: 'Аналитическая_записка.pdf', size: '420 КБ' }] })
          ]
        }
      ]
    },
    {
      id: 'g3',
      title: 'Безопасная цифровая среда школы',
      description: 'Проверить доступы, обучить педагогов и внедрить базовые практики защиты школьных сервисов.',
      direction: 'Цифровизация и ИКТ',
      ownerId: 'u-deputy-ict',
      curatorId: 'u-deputy-ict',
      period: '2026/2027',
      startDate: '2027-01-15',
      dueDate: '2027-05-31',
      priority: 'high',
      status: 'active',
      visibility: 'public',
      stages: [
        {
          id: 'g3s1',
          title: 'Аудит',
          description: 'Инвентаризация устройств, доступов и рисков.',
          responsibleId: 'u-deputy-ict',
          startDate: '2027-01-15',
          dueDate: '2027-02-10',
          weight: 1,
          status: 'done',
          tasks: [
            makeTask({ id: 'g3s1t1', title: 'Провести инвентаризацию устройств и доступов', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-01-15', dueDate: '2027-01-25', status: 'done', checks: ['Компьютеры', 'Проекторы', 'Аккаунты', 'Права доступа'] }),
            makeTask({ id: 'g3s1t2', title: 'Проверить пароли и права доступа', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-01-26', dueDate: '2027-02-05', status: 'done', checks: ['Слабые пароли', 'Лишние права', 'Заблокированные аккаунты'] }),
            makeTask({ id: 'g3s1t3', title: 'Подготовить отчёт о рисках', assigneeId: 'u-deputy-ict', reviewerId: 'u-director', startDate: '2027-02-01', dueDate: '2027-02-10', status: 'done', checks: ['Описать риски', 'Оценить приоритеты', 'Предложить план'] })
          ]
        },
        {
          id: 'g3s2',
          title: 'Обучение',
          description: 'Инструктаж педагогов и тренинг по фишингу.',
          responsibleId: 'u-deputy-ict',
          startDate: '2027-02-11',
          dueDate: '2027-03-20',
          weight: 2,
          status: 'done',
          tasks: [
            makeTask({ id: 'g3s2t1', title: 'Провести инструктаж педагогов', assigneeId: 'u-deputy-ict', reviewerId: 'u-director', startDate: '2027-02-11', dueDate: '2027-02-25', status: 'done', checks: ['Подготовить программу', 'Провести встречу', 'Собрать вопросы'] }),
            makeTask({ id: 'g3s2t2', title: 'Подготовить памятку по безопасной работе', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-02-20', dueDate: '2027-03-05', status: 'done', checks: ['Пароли', 'Фишинг', 'Файлы и ссылки'] }),
            makeTask({ id: 'g3s2t3', title: 'Провести тренинг по распознаванию фишинга', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-03-01', dueDate: '2027-03-15', status: 'done', checks: ['Подготовить сценарий', 'Отправить тестовое письмо', 'Разобрать результаты'] })
          ]
        },
        {
          id: 'g3s3',
          title: 'Внедрение',
          description: 'Обновление ПО, резервное копирование, регламент и 2FA.',
          responsibleId: 'u-deputy-ict',
          startDate: '2027-03-21',
          dueDate: '2027-05-15',
          weight: 3,
          status: 'in_progress',
          tasks: [
            makeTask({ id: 'g3s3t1', title: 'Обновить программное обеспечение и антивирус', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-03-21', dueDate: '2027-04-10', status: 'done', checks: ['Составить список ПО', 'Обновить', 'Проверить работу', 'Зафиксировать версии'] }),
            makeTask({ id: 'g3s3t2', title: 'Настроить резервное копирование', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-03-25', dueDate: '2027-04-20', status: 'in_progress', checks: ['Настроить расписание', 'Проверить хранение', 'Протестировать восстановление', 'Описать регламент'], done: 2, attachments: [{ name: 'Схема_резервного_копирования.pdf', size: '310 КБ' }], comments: [{ id: 'c5', userId: 'u-admin', text: 'Расписание настроено, проверяю восстановление на тестовой папке.', createdAt: '2027-04-09T10:15:00' }] }),
            makeTask({ id: 'g3s3t3', title: 'Утвердить регламент доступа и паролей', assigneeId: 'u-deputy-ict', reviewerId: 'u-director', startDate: '2027-04-20', dueDate: '2027-04-30', status: 'not_started', checks: ['Подготовить проект', 'Согласовать', 'Издать приказ'] }),
            makeTask({ id: 'g3s3t4', title: 'Включить двухфакторную защиту административных аккаунтов', assigneeId: 'u-admin', reviewerId: 'u-deputy-ict', startDate: '2027-05-01', dueDate: '2027-05-15', status: 'not_started', checks: ['Составить список аккаунтов', 'Включить 2FA', 'Сохранить резервные коды'] })
          ]
        },
        {
          id: 'g3s4',
          title: 'Мониторинг',
          description: 'Проверка выполнения и итоговый отчёт.',
          responsibleId: 'u-deputy-ict',
          startDate: '2027-05-16',
          dueDate: '2027-05-31',
          weight: 1,
          status: 'not_started',
          tasks: [
            makeTask({ id: 'g3s4t1', title: 'Проверить выполнение мероприятий', assigneeId: 'u-deputy-ict', reviewerId: 'u-director', startDate: '2027-05-16', dueDate: '2027-05-25', status: 'not_started', checks: ['Сделать выборку', 'Проверить выполнение', 'Зафиксировать замечания'] }),
            makeTask({ id: 'g3s4t2', title: 'Подготовить итоговый отчёт', assigneeId: 'u-deputy-ict', reviewerId: 'u-director', startDate: '2027-05-20', dueDate: '2027-05-31', status: 'not_started', checks: ['Описать результаты', 'Оценить риски', 'Составить план на год'] })
          ]
        }
      ]
    }
  ];

  var notifications = [
    {
      id: 'n1',
      userId: 'u-deputy-uvr',
      type: 'review',
      title: 'Задача ждёт проверки',
      text: 'Собрать банк тренировочных заданий',
      goalId: 'g1',
      taskId: 'g1s2t2',
      read: false,
      createdAt: '2027-04-09T16:10:00'
    },
    {
      id: 'n2',
      userId: 'u-director',
      type: 'risk',
      title: 'Цель под риском',
      text: 'Подготовка к ВПР-2027: этап «Методическая подготовка» просрочен',
      goalId: 'g1',
      read: false,
      createdAt: '2027-04-10T08:00:00'
    },
    {
      id: 'n3',
      userId: 'u-director',
      type: 'done',
      title: 'Цель завершена',
      text: 'Школьный фестиваль «Семья и школа»',
      goalId: 'g2',
      read: true,
      createdAt: '2027-03-20T18:30:00'
    },
    {
      id: 'n4',
      userId: 'u-admin',
      type: 'system',
      title: 'SMTP работает штатно',
      text: 'Очередь писем пуста, ошибок доставки нет',
      read: false,
      createdAt: '2027-04-10T07:45:00'
    },
    {
      id: 'n5',
      userId: 'u-teacher-2',
      type: 'overdue',
      title: 'Просрочена задача',
      text: 'Провести открытые уроки и мастер-классы',
      goalId: 'g1',
      taskId: 'g1s2t3',
      read: false,
      createdAt: '2027-04-10T08:05:00'
    },
    {
      id: 'n6',
      userId: 'u-teacher-1',
      type: 'review',
      title: 'Задача на проверке',
      text: 'Собрать банк тренировочных заданий',
      goalId: 'g1',
      taskId: 'g1s2t2',
      read: false,
      createdAt: '2027-04-09T16:10:00'
    }
  ];

  window.DEMO_DATA = {
    version: 1,
    today: '2027-04-10',
    users: users,
    directions: directions,
    goals: goals,
    notifications: notifications,
    settings: {
      schoolName: 'МБОО СОШ №10, г. Лобня',
      deviation: 15,
      nearDays: 3,
      nearProgress: 80,
      smtp: 'Подключён'
    },
    session: {
      currentUserId: 'u-director'
    }
  };
})();
