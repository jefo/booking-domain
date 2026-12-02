-- booking: схема книги записей.
-- Накатывается явно. Автоматически при создании клиента НЕ применяется.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS appointments (
  id              text PRIMARY KEY,
  resource_id     text NOT NULL,
  client_id       text NOT NULL,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  status          text NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN ('confirmed', 'cancelled')),
  request_id      text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),

  -- Заявка уникальна в пределах ресурса.
  CONSTRAINT appointments_request_unique
    UNIQUE (resource_id, request_id),

  -- Главная гарантия: два подтверждённых интервала одного ресурса
  -- не могут пересекаться. Полуоткрытые интервалы, как и в домене.
  CONSTRAINT appointments_no_overlap
    EXCLUDE USING gist (
      resource_id WITH =,
      tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status = 'confirmed')
);

CREATE INDEX IF NOT EXISTS appointments_resource_starts_idx
  ON appointments (resource_id, starts_at)
  WHERE status = 'confirmed';

-- Известное ограничение: буферы (bufferBefore/bufferAfter) проверяются в
-- приложении, а constraint покрывает только «сырые» интервалы. Гонка на
-- границе буфера возможна; для строгой гарантии нужно хранить расширенный
-- интервал и ставить constraint на него.
