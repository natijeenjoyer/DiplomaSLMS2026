import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // ── Admin user ────────────────────────────────────────────────────────────
  const adminPassword = await bcrypt.hash('Admin1234!', 12);
  await prisma.user.upsert({
    where: { email: 'admin@slms.local' },
    update: {},
    create: {
      email: 'admin@slms.local',
      passwordHash: adminPassword,
      fullName: 'System Administrator',
      role: Role.ADMIN,
      language: 'en',
    },
  });

  // ── Categories ────────────────────────────────────────────────────────────
  const categories = [
    { nameKk: 'Көркем әдебиет',  nameRu: 'Художественная литература', nameEn: 'Fiction' },
    { nameKk: 'Жаратылыстану',   nameRu: 'Естественные науки',        nameEn: 'Science' },
    { nameKk: 'Тарих',           nameRu: 'История',                   nameEn: 'History' },
    { nameKk: 'Технологиялар',   nameRu: 'Технологии',                nameEn: 'Technology' },
    { nameKk: 'Диссертациялар',  nameRu: 'Диссертации',               nameEn: 'Thesis' },
  ];

  const createdCategories: Record<string, string> = {};
  for (const cat of categories) {
    const record = await prisma.category.upsert({
      where: { nameEn: cat.nameEn },
      update: cat,
      create: cat,
    });
    createdCategories[cat.nameEn] = record.id;
  }

  // ── Books ─────────────────────────────────────────────────────────────────
  const books = [
    // Kazakh-language books (7)
    {
      isbn: '9786010445306',
      title: 'Абай жолы',
      authors: ['Мұхтар Әуезов'],
      publisher: 'Жазушы',
      year: 1942,
      language: 'kk',
      categoryId: createdCategories['Fiction'],
      tags: ['classic', 'kazakh literature'],
      description: 'Қазақтың ұлы жазушысы Мұхтар Әуезовтің эпопеясы.',
      totalCopies: 5,
      availableCopies: 4,
      location: 'A1-01',
    },
    {
      isbn: '9786010467002',
      title: 'Қан мен тер',
      authors: ['Әбдіжәміл Нұрпейісов'],
      publisher: 'Жазушы',
      year: 1961,
      language: 'kk',
      categoryId: createdCategories['Fiction'],
      tags: ['classic', 'kazakh literature'],
      description: 'Балықшылар туралы трилогия.',
      totalCopies: 3,
      availableCopies: 3,
      location: 'A1-02',
    },
    {
      isbn: '9786010489103',
      title: 'Қазақстан тарихы',
      authors: ['Манаш Қозыбаев'],
      publisher: 'Білім',
      year: 2000,
      language: 'kk',
      categoryId: createdCategories['History'],
      tags: ['history', 'kazakhstan'],
      description: 'Қазақстанның толық тарихы.',
      totalCopies: 4,
      availableCopies: 2,
      location: 'C2-05',
    },
    {
      isbn: '9786010501201',
      title: 'Информатика негіздері',
      authors: ['Серік Байжанов'],
      publisher: 'Фолиант',
      year: 2018,
      language: 'kk',
      categoryId: createdCategories['Technology'],
      tags: ['computer science', 'textbook'],
      description: 'Жоғары оқу орындарына арналған оқулық.',
      totalCopies: 10,
      availableCopies: 8,
      location: 'D3-01',
    },
    {
      isbn: '9786010512308',
      title: 'Бөлтірік бөрі',
      authors: ['Бексұлтан Нұржекеев'],
      publisher: 'Жазушы',
      year: 1975,
      language: 'kk',
      categoryId: createdCategories['Fiction'],
      tags: ['novel', 'kazakh literature'],
      description: 'Замандас туралы роман.',
      totalCopies: 2,
      availableCopies: 2,
      location: 'A1-03',
    },
    {
      isbn: '9786010523405',
      title: 'Жаратылыстану ғылымдары',
      authors: ['Айгүл Сейткали'],
      publisher: 'Мектеп',
      year: 2020,
      language: 'kk',
      categoryId: createdCategories['Science'],
      tags: ['natural science', 'textbook'],
      description: 'Жаратылыстану пәнінен жоғары мектеп оқулығы.',
      totalCopies: 6,
      availableCopies: 6,
      location: 'B2-10',
    },
    {
      isbn: '9786010534502',
      title: 'Жасанды интеллект және болашақ',
      authors: ['Нұрлан Смағұлов'],
      publisher: 'Фолиант',
      year: 2023,
      language: 'kk',
      categoryId: createdCategories['Technology'],
      tags: ['AI', 'future', 'technology'],
      description: 'Жасанды интеллекттің болашаққа ықпалы.',
      totalCopies: 3,
      availableCopies: 3,
      location: 'D3-02',
    },
    // Russian-language books (7)
    {
      isbn: '9785170914821',
      title: 'Мастер и Маргарита',
      authors: ['Михаил Булгаков'],
      publisher: 'АСТ',
      year: 1967,
      language: 'ru',
      categoryId: createdCategories['Fiction'],
      tags: ['classic', 'russian literature'],
      description: 'Культовый роман о добре и зле.',
      totalCopies: 4,
      availableCopies: 1,
      location: 'A2-01',
    },
    {
      isbn: '9785389077447',
      title: 'Преступление и наказание',
      authors: ['Фёдор Достоевский'],
      publisher: 'Азбука',
      year: 1866,
      language: 'ru',
      categoryId: createdCategories['Fiction'],
      tags: ['classic', 'russian literature'],
      description: 'Психологический роман о моральных дилеммах.',
      totalCopies: 3,
      availableCopies: 3,
      location: 'A2-02',
    },
    {
      isbn: '9785170998906',
      title: 'История Казахстана с древних времён',
      authors: ['Кляшторный С.Г.', 'Султанов Т.И.'],
      publisher: 'АСТ',
      year: 2009,
      language: 'ru',
      categoryId: createdCategories['History'],
      tags: ['history', 'kazakhstan'],
      description: 'Академическое исследование истории Казахстана.',
      totalCopies: 5,
      availableCopies: 4,
      location: 'C2-06',
    },
    {
      isbn: '9785446105084',
      title: 'Чистый код',
      authors: ['Роберт Мартин'],
      publisher: 'Питер',
      year: 2019,
      language: 'ru',
      categoryId: createdCategories['Technology'],
      tags: ['programming', 'software engineering'],
      description: 'Руководство по написанию чистого и поддерживаемого кода.',
      totalCopies: 5,
      availableCopies: 3,
      location: 'D3-03',
    },
    {
      isbn: '9785040929535',
      title: 'Краткая история времени',
      authors: ['Стивен Хокинг'],
      publisher: 'АСТ',
      year: 2019,
      language: 'ru',
      categoryId: createdCategories['Science'],
      tags: ['physics', 'cosmology', 'popular science'],
      description: 'Популярное введение в современную физику.',
      totalCopies: 4,
      availableCopies: 4,
      location: 'B2-11',
    },
    {
      isbn: '9785170896882',
      title: 'Войны будущего: искусственный интеллект',
      authors: ['Пол Шарр'],
      publisher: 'АСТ',
      year: 2021,
      language: 'ru',
      categoryId: createdCategories['Technology'],
      tags: ['AI', 'military', 'technology'],
      description: 'Автономное оружие и будущее войны.',
      totalCopies: 2,
      availableCopies: 2,
      location: 'D3-04',
    },
    {
      isbn: '9785040943982',
      title: '1984',
      authors: ['Джордж Оруэлл'],
      publisher: 'АСТ',
      year: 2020,
      language: 'ru',
      categoryId: createdCategories['Fiction'],
      tags: ['dystopia', 'classic'],
      description: 'Антиутопический роман о тоталитаризме.',
      totalCopies: 3,
      availableCopies: 2,
      location: 'A2-03',
    },
    // English-language books (6)
    {
      isbn: '9780743273565',
      title: 'The Great Gatsby',
      authors: ['F. Scott Fitzgerald'],
      publisher: 'Scribner',
      year: 1925,
      language: 'en',
      categoryId: createdCategories['Fiction'],
      tags: ['classic', 'american literature'],
      description: 'A portrait of the Jazz Age in all of its decadence and excess.',
      totalCopies: 3,
      availableCopies: 3,
      location: 'A3-01',
    },
    {
      isbn: '9780132350884',
      title: 'Clean Code',
      authors: ['Robert C. Martin'],
      publisher: 'Prentice Hall',
      year: 2008,
      language: 'en',
      categoryId: createdCategories['Technology'],
      tags: ['programming', 'software engineering'],
      description: 'A handbook of agile software craftsmanship.',
      totalCopies: 5,
      availableCopies: 5,
      location: 'D3-05',
    },
    {
      isbn: '9780393356250',
      title: 'Sapiens: A Brief History of Humankind',
      authors: ['Yuval Noah Harari'],
      publisher: 'W. W. Norton',
      year: 2015,
      language: 'en',
      categoryId: createdCategories['History'],
      tags: ['history', 'anthropology', 'popular science'],
      description: 'How Homo sapiens came to dominate the Earth.',
      totalCopies: 4,
      availableCopies: 2,
      location: 'C2-07',
    },
    {
      isbn: '9781491950357',
      title: 'Designing Data-Intensive Applications',
      authors: ['Martin Kleppmann'],
      publisher: "O'Reilly Media",
      year: 2017,
      language: 'en',
      categoryId: createdCategories['Technology'],
      tags: ['databases', 'distributed systems'],
      description: 'The big ideas behind reliable, scalable, and maintainable systems.',
      totalCopies: 3,
      availableCopies: 1,
      location: 'D3-06',
    },
    {
      isbn: '9780385737951',
      title: 'The Hunger Games',
      authors: ['Suzanne Collins'],
      publisher: 'Scholastic',
      year: 2008,
      language: 'en',
      categoryId: createdCategories['Fiction'],
      tags: ['dystopia', 'young adult'],
      description: 'A dystopian story of survival and resistance.',
      totalCopies: 4,
      availableCopies: 4,
      location: 'A3-02',
    },
    {
      isbn: '9780385472579',
      title: 'A Brief History of Time',
      authors: ['Stephen Hawking'],
      publisher: 'Bantam Books',
      year: 1988,
      language: 'en',
      categoryId: createdCategories['Science'],
      tags: ['physics', 'cosmology', 'popular science'],
      description: 'From the Big Bang to Black Holes.',
      totalCopies: 3,
      availableCopies: 3,
      location: 'B2-12',
    },
  ];

  for (const book of books) {
    await prisma.book.upsert({
      where: { isbn: book.isbn },
      update: {},
      create: book,
    });
  }

  // ── Default settings ──────────────────────────────────────────────────────
  const defaults = [
    { key: 'loan_period_days',          value: 14 },
    { key: 'max_books_per_user',        value: 5 },
    { key: 'fine_rate_per_day_kzt',     value: 50 },
    { key: 'fine_currency',             value: 'KZT' },
    { key: 'max_renewals',              value: 1 },
    { key: 'reservation_ready_ttl_hours', value: 48 },
    { key: 'lockout_attempts',          value: 5 },
    { key: 'lockout_minutes',           value: 15 },
    { key: 'chat_rate_limit_hour',      value: 30 },
    { key: 'enabled_languages',         value: ['kk', 'ru', 'en'] },
  ];

  // Delete old key names that were renamed (idempotent — no-op if already gone)
  await prisma.setting.deleteMany({
    where: { key: { in: ['max_active_loans', 'fine_rate_per_day'] } },
  });

  for (const s of defaults) {
    await prisma.setting.upsert({
      where:  { key: s.key },
      update: {},
      create: { key: s.key, value: s.value },
    });
  }

  console.warn('Seed complete: 1 admin, 5 categories, 20 books, 10 settings.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
