import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import starlightLinksValidator from 'starlight-links-validator';

export default defineConfig({
  site: 'https://jefo.github.io',
  base: '/booking-domain',
  outDir: '../docs',
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'Booking SDK',
      description:
        'SDK записи на услуги: доступность, бронирование, отмена. Защита от двойного бронирования и гонок.',
      defaultLocale: 'root',
      locales: { root: { label: 'Русский', lang: 'ru' } },
      social: [
        {
          icon: 'github',
          label: 'GitHub',
          href: 'https://github.com/jefo/booking-domain',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/jefo/booking-domain/edit/main/docs-site/',
      },
      lastUpdated: true,
      customCss: ['./src/styles/theme.css'],
      tableOfContents: { minHeadingLevel: 2, maxHeadingLevel: 3 },
      sidebar: [
        {
          label: 'Начало',
          items: [{ label: 'Быстрый старт', slug: 'getting-started' }],
        },
        {
          label: 'Основы',
          items: [
            { label: 'Доступность', slug: 'concepts/availability' },
            { label: 'Бронирование', slug: 'concepts/booking' },
            { label: 'Время и зоны', slug: 'concepts/timezones' },
            { label: 'Книга записей', slug: 'concepts/appointment-book' },
          ],
        },
        {
          label: 'Руководства',
          items: [
            { label: 'Telegram-бот', slug: 'guides/telegram-bot' },
            { label: 'Postgres', slug: 'guides/postgres' },
            { label: 'Ошибки', slug: 'guides/errors' },
            { label: 'Тесты', slug: 'guides/testing' },
          ],
        },
        {
          label: 'API',
          items: [{ label: 'Справочник', slug: 'api/reference' }],
        },
        {
          label: 'О проекте',
          items: [
            { label: 'Архитектура', slug: 'architecture' },
            { label: 'Production', slug: 'production' },
            { label: 'Ограничения', slug: 'limits' },
            { label: 'FAQ', slug: 'faq' },
          ],
        },
      ],
    }),
    starlightLinksValidator(),
  ],
});
