exports.up = (pgm) => {
  pgm.createExtension('citext', { ifNotExists: true });

  pgm.createTable('users', {
    id: 'id',
    username: { type: 'varchar(40)', notNull: true, unique: true },
    email: { type: 'citext', notNull: true, unique: true },
    password_hash: { type: 'text', notNull: true },
    role: { type: 'varchar(20)', notNull: true, default: 'listener', check: "role IN ('listener','composer','admin')" },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('artists', {
    id: 'id',
    name: { type: 'varchar(200)', notNull: true },
    source: { type: 'varchar(20)', notNull: true, default: 'audius' },
    external_id: { type: 'varchar(100)' }, 
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('artists', ['source', 'external_id'], { unique: true, where: 'external_id IS NOT NULL' });

  pgm.createTable('tracks', {
    id: 'id',
    source: { type: 'varchar(20)', notNull: true, default: 'audius' }, 
    external_id: { type: 'varchar(100)' },
    title: { type: 'varchar(300)', notNull: true },
    artist_id: { type: 'integer', notNull: true, references: 'artists', onDelete: 'RESTRICT' },
    uploaded_by: { type: 'integer', references: 'users', onDelete: 'SET NULL' },
    audio_url: { type: 'text', notNull: true },
    cover_url: { type: 'text' },
    genre: { type: 'varchar(80)' },
    duration_sec: { type: 'integer', notNull: true, default: 0, check: 'duration_sec >= 0' },
    is_valid: { type: 'boolean', notNull: true, default: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('tracks', ['source', 'external_id'], { unique: true, where: 'external_id IS NOT NULL' });
  pgm.createIndex('tracks', 'artist_id');
  pgm.createIndex('tracks', 'title');

  pgm.createTable('library_items', {
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    track_id: { type: 'integer', notNull: true, references: 'tracks', onDelete: 'CASCADE' },
    type: { type: 'varchar(20)', notNull: true, check: "type IN ('liked','saved','downloaded')" },
    added_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('library_items', 'library_items_pk', { primaryKey: ['user_id', 'track_id', 'type'] });

  pgm.createTable('posts', {
    id: 'id',
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    title: { type: 'varchar(200)', notNull: true },
    body: { type: 'text', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });

  pgm.createTable('comments', {
    id: 'id',
    post_id: { type: 'integer', notNull: true, references: 'posts', onDelete: 'CASCADE' },
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    body: { type: 'text', notNull: true },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.createIndex('comments', 'post_id');

  pgm.createTable('messages', {
    id: 'id',
    sender_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    receiver_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    body: { type: 'text', notNull: true },
    sent_at: { type: 'timestamptz', notNull: true, default: pgm.func('now()') },
  });
  pgm.addConstraint('messages', 'messages_no_self', { check: 'sender_id <> receiver_id' });
  pgm.createIndex('messages', ['sender_id', 'receiver_id']);

  pgm.createTable('preferences', {
    user_id: { type: 'integer', notNull: true, references: 'users', onDelete: 'CASCADE' },
    genre: { type: 'varchar(80)', notNull: true },
  });
  pgm.addConstraint('preferences', 'preferences_pk', { primaryKey: ['user_id', 'genre'] });
};

exports.down = (pgm) => {
  ['preferences', 'messages', 'comments', 'posts', 'library_items', 'tracks', 'artists', 'users'].forEach((t) =>
    pgm.dropTable(t, { ifExists: true, cascade: true })
  );
};
